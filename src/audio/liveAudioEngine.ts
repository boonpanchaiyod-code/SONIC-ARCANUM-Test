import {
  checkTransientCrestAndSubBass,
  classifyVocalRegister,
  computeFrameMetrics,
  hzToNoteInfo,
  mapDbvtsForm,
} from './acoustics';
import {
  extractSpectralHarmonicLayers,
  MultiSpeedTracker,
  PitchStabilizer,
  SustainedNoteLocker,
} from './stabilizer';
import {
  AcousticFrame,
  AudioInputOption,
  HarmonicLayerPeak,
  MAX_FREQUENCY_HZ,
  MicrophoneDSPConfig,
  MultiSpeedReadout,
  SustainedLockState,
} from './types';

export type SignalSourceMode =
  | 'idle'
  | 'microphone'
  | 'whistle_sweep'
  | 'ultrasonic_94k'
  | 'reference_tone';

export interface LiveTelemetrySnapshot {
  sourceMode: SignalSourceMode;
  sampleRate: number;
  nyquistHz: number;
  spectrumDb: Float32Array;
  waveform: Float32Array;
  frame: AcousticFrame;
  rawInstantHz: number | null;
  sustainedLock: SustainedLockState;
  multiSpeed: MultiSpeedReadout;
  harmonicLayers: HarmonicLayerPeak[];
  activeMicLabel: string;
  effectiveGainDb: number;
  ambientFloorDb: number;
}

function classifyMicProfile(label: string): {profileHint: string; isBluetooth: boolean} {
  const lower = label.toLowerCase();
  const isBluetooth = /bluetooth|hands-free|airpods|buds|headset bt|bthfp/i.test(lower);
  if (isBluetooth) {
    return {profileHint: 'Bluetooth (Low-BW)', isBluetooth: true};
  }
  if (/usb|type-c|dac|hi-res|condenser|interface|focusrite|rode|shure|scarlett/i.test(lower)) {
    return {profileHint: 'USB / Hi-Res DAC', isBluetooth: false};
  }
  if (/headset|wired|3\.5|trrs|external|jack/i.test(lower)) {
    return {profileHint: '3.5mm Wired TRRS', isBluetooth: false};
  }
  return {profileHint: 'Built-in / Phone Mic', isBluetooth: false};
}

export class LiveAudioEngine {
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private highPassNode: BiquadFilterNode | null = null;
  private humNotchNode: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private limiterNode: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;

  private simOsc: OscillatorNode | null = null;
  private simGain: GainNode | null = null;

  private timeDomainBuf: Float32Array<ArrayBuffer> = new Float32Array(4096);
  private freqDbBuf: Float32Array<ArrayBuffer> = new Float32Array(8192);
  private synthSpectrum = new Float32Array(256);
  private synthWaveform = new Float32Array(512);

  private stabilizer = new PitchStabilizer();
  private sustainedLocker = new SustainedNoteLocker();
  private multiSpeed = new MultiSpeedTracker();
  private continuityFrames = 0;
  private lastContinuityHz: number | null = null;

  private sourceMode: SignalSourceMode = 'idle';
  private sampleRate = 48000;
  private startTimeMs = performance.now();
  private targetToneHz = 2093.0; // C7 default whistle reference
  private playAudioOut = false;
  private activeMicLabel = 'ไมโครโฟนเริ่มต้น';
  private effectiveGainDb = 0;
  private ambientFloorDb = -64;

  getSourceMode(): SignalSourceMode {
    return this.sourceMode;
  }

  getMediaStream(): MediaStream | null {
    return this.stream;
  }

  getSampleRateInfo(): {sampleRate: number; nyquistHz: number} {
    return {sampleRate: this.sampleRate, nyquistHz: this.sampleRate / 2};
  }

  clearSustainedHold(): void {
    this.sustainedLocker.clearHold();
    this.stabilizer.reset();
    this.multiSpeed.reset();
  }

  clearAllSustainedHistory(): void {
    this.sustainedLocker.clearAll();
    this.stabilizer.reset();
    this.multiSpeed.reset();
  }

  resetStabilizer(): void {
    this.stabilizer.reset();
    this.multiSpeed.reset();
    this.continuityFrames = 0;
    this.lastContinuityHz = null;
  }

  async enumerateAudioInputs(): Promise<AudioInputOption[]> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.enumerateDevices
    ) {
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return devices
        .filter((d) => d.kind === 'audioinput')
        .map((d, idx) => {
          const label = d.label || `ไมโครโฟน #${idx + 1}`;
          const {profileHint, isBluetooth} = classifyMicProfile(label);
          return {
            deviceId: d.deviceId,
            label,
            profileHint,
            isBluetooth,
          };
        });
    } catch {
      return [];
    }
  }

  setTargetToneHz(hz: number, playAudio = false): void {
    this.targetToneHz = Math.max(16, Math.min(MAX_FREQUENCY_HZ, hz));
    this.playAudioOut = playAudio;
    if (this.simOsc && this.ctx && this.sourceMode === 'reference_tone') {
      const audibleHz = Math.min(this.targetToneHz, this.sampleRate * 0.45);
      this.simOsc.frequency.setTargetAtTime(audibleHz, this.ctx.currentTime, 0.02);
      if (this.simGain) {
        this.simGain.gain.setTargetAtTime(
          playAudio && this.targetToneHz <= 16000 ? 0.08 : 0,
          this.ctx.currentTime,
          0.03
        );
      }
    }
  }

  private async ensureAudioContext(): Promise<AudioContext> {
    if (this.ctx && this.ctx.state !== 'closed') {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return this.ctx;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
    for (const rate of [192000, 96000, undefined]) {
      try {
        const ctx = rate ? new AudioCtx({sampleRate: rate}) : new AudioCtx();
        this.ctx = ctx;
        this.sampleRate = ctx.sampleRate;
        return ctx;
      } catch {
        // try lower rate
      }
    }
    const fallback = new AudioCtx();
    this.ctx = fallback;
    this.sampleRate = fallback.sampleRate;
    return fallback;
  }

  async startMicrophone(
    dsp: MicrophoneDSPConfig,
    fftSmoothing = 0.45
  ): Promise<{sampleRate: number; nyquistHz: number}> {
    this.stop();
    this.resetStabilizer();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('เบราว์เซอร์ไม่รองรับการเข้าถึงไมโครโฟน (WebRTC getUserMedia)');
    }

    const audioConstraints: MediaTrackConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
      sampleRate: {ideal: 192000},
    };
    if (dsp.selectedDeviceId) {
      audioConstraints.deviceId = {exact: dsp.selectedDeviceId};
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: audioConstraints,
    });

    const trackLabel = stream.getAudioTracks()[0]?.label;
    if (trackLabel) {
      this.activeMicLabel = trackLabel;
    }

    const ctx = await this.ensureAudioContext();
    this.stream = stream;
    this.sampleRate = ctx.sampleRate;

    const source = ctx.createMediaStreamSource(stream);
    const highPass = ctx.createBiquadFilter();
    highPass.type = 'highpass';
    highPass.frequency.value = Math.max(10, dsp.highPassHz);
    highPass.Q.value = 0.707;

    const humNotch = ctx.createBiquadFilter();
    humNotch.type = dsp.notchHumFilter ? 'notch' : 'allpass';
    humNotch.frequency.value = 50;
    humNotch.Q.value = 4.5;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.5, Math.min(3.0, dsp.preampGain));

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = dsp.antiClipLimiter ? -2.0 : 0;
    limiter.knee.value = 3.0;
    limiter.ratio.value = dsp.antiClipLimiter ? 20 : 1;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.08;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 16384;
    analyser.smoothingTimeConstant = fftSmoothing;
    analyser.minDecibels = -100;
    analyser.maxDecibels = -2;

    source.connect(highPass);
    highPass.connect(humNotch);
    humNotch.connect(gain);
    gain.connect(limiter);
    limiter.connect(analyser);

    this.sourceNode = source;
    this.highPassNode = highPass;
    this.humNotchNode = humNotch;
    this.gainNode = gain;
    this.limiterNode = limiter;
    this.analyser = analyser;

    this.timeDomainBuf = new Float32Array(4096) as Float32Array<ArrayBuffer>;
    this.freqDbBuf = new Float32Array(analyser.frequencyBinCount) as Float32Array<ArrayBuffer>;
    this.sourceMode = 'microphone';
    this.startTimeMs = performance.now();
    this.effectiveGainDb = Math.round(20 * Math.log10(Math.max(0.5, dsp.preampGain)) * 10) / 10;

    return this.getSampleRateInfo();
  }

  async startTestSignal(
    mode: 'whistle_sweep' | 'ultrasonic_94k' | 'reference_tone',
    targetHz?: number,
    playAudio = false
  ): Promise<void> {
    this.stop();
    this.resetStabilizer();
    if (targetHz !== undefined) {
      this.targetToneHz = Math.max(16, Math.min(MAX_FREQUENCY_HZ, targetHz));
    }
    this.playAudioOut = playAudio;
    this.sourceMode = mode;
    this.startTimeMs = performance.now();

    if (playAudio && typeof window !== 'undefined' && window.AudioContext) {
      try {
        const ctx = await this.ensureAudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const audibleHz = Math.min(this.targetToneHz, ctx.sampleRate * 0.42);
        osc.frequency.value = audibleHz;
        gain.gain.value = this.targetToneHz <= 14000 ? 0.06 : 0;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        this.simOsc = osc;
        this.simGain = gain;
      } catch {
        // Ignore audio context restriction if headless or blocked
      }
    }
  }

  applyDspSettings(dsp: MicrophoneDSPConfig, fftSmoothing: number): void {
    if (!this.ctx) return;
    if (this.highPassNode) {
      this.highPassNode.frequency.setTargetAtTime(
        Math.max(10, dsp.highPassHz),
        this.ctx.currentTime,
        0.02
      );
    }
    if (this.humNotchNode) {
      this.humNotchNode.type = dsp.notchHumFilter ? 'notch' : 'allpass';
    }
    if (this.gainNode && !dsp.autoGain) {
      const targetLin = Math.max(0.5, Math.min(3.0, dsp.preampGain));
      this.gainNode.gain.setTargetAtTime(targetLin, this.ctx.currentTime, 0.03);
      this.effectiveGainDb = Math.round(20 * Math.log10(targetLin) * 10) / 10;
    }
    if (this.limiterNode) {
      this.limiterNode.threshold.setTargetAtTime(
        dsp.antiClipLimiter ? -2.0 : 0,
        this.ctx.currentTime,
        0.02
      );
      this.limiterNode.ratio.setTargetAtTime(
        dsp.antiClipLimiter ? 20 : 1,
        this.ctx.currentTime,
        0.02
      );
    }
    if (this.analyser) {
      this.analyser.smoothingTimeConstant = Math.min(0.88, Math.max(0.1, fftSmoothing));
    }
  }

  stop(): void {
    if (this.simOsc) {
      try {
        this.simOsc.stop();
        this.simOsc.disconnect();
      } catch {
        // ignore
      }
      this.simOsc = null;
    }
    if (this.simGain) {
      this.simGain.disconnect();
      this.simGain = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.highPassNode) {
      this.highPassNode.disconnect();
      this.highPassNode = null;
    }
    if (this.humNotchNode) {
      this.humNotchNode.disconnect();
      this.humNotchNode = null;
    }
    if (this.gainNode) {
      this.gainNode.disconnect();
      this.gainNode = null;
    }
    if (this.limiterNode) {
      this.limiterNode.disconnect();
      this.limiterNode = null;
    }
    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.sourceMode = 'idle';
  }

  private finalizeFrameWithStabilizer(
    baseFrame: AcousticFrame,
    rawCandidateHz: number | null,
    dsp: MicrophoneDSPConfig,
    nowMs: number,
    rejectedTransientReason: string | null,
    spectrumDb: Float32Array,
    nyquistHz: number,
    isLogSpectrum: boolean
  ): {
    frame: AcousticFrame;
    rawInstantHz: number | null;
    sustainedLock: SustainedLockState;
    multiSpeed: MultiSpeedReadout;
    harmonicLayers: HarmonicLayerPeak[];
  } {
    const stabilizedHz = this.stabilizer.push(rawCandidateHz, nowMs, {
      medianWindowSize: 7,
      smoothingMs: dsp.smoothingMs,
      deadbandCents: 6,
      silenceHoldMs: 220,
    });

    const multiSpeed = this.multiSpeed.push(rawCandidateHz, nowMs, dsp.a4Ref);
    const harmonicLayers = extractSpectralHarmonicLayers(
      spectrumDb,
      nyquistHz,
      dsp.noiseGateEnabled ? Math.min(-68, dsp.noiseGateDb - 14) : -78,
      dsp.a4Ref,
      4,
      isLogSpectrum
    );

    const sustainedLock = this.sustainedLocker.update(stabilizedHz, nowMs, {
      sustainedOnlyMode: dsp.sustainedOnlyMode,
      sustainThresholdMs: dsp.sustainThresholdMs,
      a4Ref: dsp.a4Ref,
      whistlePurity: baseFrame.whistlePurity,
      rejectedTransientReason,
    });

    // When Sustained-Only Auto-Hold is enabled, primary display uses the auto-held locked value
    // and suppresses brief non-sustained fluctuations.
    const displayHz = dsp.sustainedOnlyMode ? sustainedLock.lockedHz : stabilizedHz;
    const noteInfo = hzToNoteInfo(displayHz, dsp.a4Ref);
    const harmonicsHz = displayHz
      ? [1, 2, 3, 4]
          .map((m) => Math.round(displayHz * m * 10) / 10)
          .filter((h) => h <= MAX_FREQUENCY_HZ)
      : [];

    const effectiveDb =
      displayHz !== null && baseFrame.db < -70 && dsp.sustainedOnlyMode
        ? -24
        : baseFrame.db;

    let safetyFlag = baseFrame.safetyFlag;
    if (displayHz !== null && displayHz >= 1046.5 && safetyFlag !== 'CLIP_WARNING') {
      safetyFlag = 'WHISTLE_PEAK';
    } else if (displayHz !== null && safetyFlag === 'NOISE_FLOOR') {
      safetyFlag = 'OPTIMAL';
    }

    return {
      frame: {
        ...baseFrame,
        f0Hz: displayHz,
        noteInfo,
        harmonicsHz,
        register: classifyVocalRegister(displayHz),
        dbvtsForm: mapDbvtsForm(displayHz, effectiveDb, baseFrame.whistlePurity),
        safetyFlag,
      },
      rawInstantHz: rawCandidateHz,
      sustainedLock,
      multiSpeed,
      harmonicLayers,
    };
  }

  sampleTelemetry(dsp: MicrophoneDSPConfig): LiveTelemetrySnapshot {
    const nowMs = performance.now();
    const elapsedSec = (nowMs - this.startTimeMs) / 1000;

    if (this.sourceMode === 'microphone' && this.analyser && this.ctx) {
      this.analyser.getFloatTimeDomainData(this.timeDomainBuf);
      this.analyser.getFloatFrequencyData(this.freqDbBuf);

      const minDetectHz = dsp.preset === 'octave0_sub' || dsp.preset === 'full_spectrum_94k' ? 16 : 45;
      const frame = computeFrameMetrics(
        this.timeDomainBuf,
        this.sampleRate,
        elapsedSec,
        dsp.a4Ref,
        dsp.noiseGateEnabled ? dsp.noiseGateDb : -90,
        dsp.yinEnabled,
        minDetectHz
      );

      // Find FFT spectral peak (covers up to Nyquist)
      const nyquist = this.sampleRate / 2;
      const binHz = nyquist / this.freqDbBuf.length;
      let maxBinIdx = 1;
      let maxBinDb = -140;
      const minBin = Math.max(1, Math.floor(15 / binHz));
      const maxBin = Math.min(this.freqDbBuf.length - 1, Math.floor(MAX_FREQUENCY_HZ / binHz));

      let sumEnergyLow = 0;
      let sumEnergySubBass = 0;
      let sumEnergyUltrasonic = 0;
      let totalBinsDbSum = 0;
      let countBins = 0;

      for (let i = minBin; i <= maxBin; i++) {
        const dbVal = this.freqDbBuf[i];
        if (dbVal > maxBinDb) {
          maxBinDb = dbVal;
          maxBinIdx = i;
        }
        const lin = Math.pow(10, Math.max(-120, dbVal) / 10);
        const freq = i * binHz;
        if (freq < 130) sumEnergySubBass += lin;
        if (freq > 20000) sumEnergyUltrasonic += lin;
        else sumEnergyLow += lin;
        totalBinsDbSum += dbVal;
        countBins++;
      }

      const avgFloor = countBins > 0 ? totalBinsDbSum / countBins : -72;
      this.ambientFloorDb = Math.round((this.ambientFloorDb * 0.9 + avgFloor * 0.1) * 10) / 10;

      const peakSpectralHz = Math.round(maxBinIdx * binHz * 10) / 10;
      const ultrasonicRatio =
        sumEnergyLow + sumEnergyUltrasonic > 0
          ? Math.round((sumEnergyUltrasonic / (sumEnergyLow + sumEnergyUltrasonic)) * 1000) / 1000
          : 0;
      const subBassRatio =
        sumEnergyLow > 0 ? sumEnergySubBass / sumEnergyLow : 0;

      // Auto-Gain 2026: combine base Pre-Amp Gain with bounded AGC regulation
      if (dsp.autoGain && this.gainNode && frame.db > -65) {
        const errDb = dsp.targetDb - frame.db;
        const deltaDb = Math.max(-0.45, Math.min(0.45, errDb * 0.07));
        const baseGainDb = 20 * Math.log10(Math.max(0.5, dsp.preampGain));
        this.effectiveGainDb = Math.max(-10, Math.min(18, this.effectiveGainDb + deltaDb));
        const clampedDb = Math.max(baseGainDb - 8, Math.min(baseGainDb + 12, this.effectiveGainDb));
        const linearGain = Math.pow(10, clampedDb / 20);
        this.gainNode.gain.setTargetAtTime(linearGain, this.ctx.currentTime, 0.05);
      }

      let rawCandidateHz =
        frame.f0Hz ??
        (maxBinDb > (dsp.noiseGateEnabled ? dsp.noiseGateDb : -75) ? peakSpectralHz : null);

      // Phone Mic Transient & Continuity Guard
      let rejectedReason: string | null = null;
      if (rawCandidateHz !== null) {
        const isSmooth =
          this.lastContinuityHz !== null &&
          Math.abs(rawCandidateHz - this.lastContinuityHz) / Math.max(rawCandidateHz, this.lastContinuityHz) < 0.25;
        this.continuityFrames = isSmooth ? this.continuityFrames + 1 : 1;
        this.lastContinuityHz = rawCandidateHz;

        if (dsp.transientGuard) {
          const check = checkTransientCrestAndSubBass(
            this.timeDomainBuf,
            this.continuityFrames,
            dsp.preset === 'octave0_sub' ? undefined : subBassRatio
          );
          if (!check.accepted) {
            rawCandidateHz = null;
            rejectedReason = check.reason;
            this.continuityFrames = 0;
          }
        }
      } else {
        this.continuityFrames = 0;
        this.lastContinuityHz = null;
      }

      const baseFrame: AcousticFrame = {
        ...frame,
        peakSpectralHz,
        ultrasonicRatio,
      };
      const finalized = this.finalizeFrameWithStabilizer(
        baseFrame,
        rawCandidateHz,
        dsp,
        nowMs,
        rejectedReason,
        this.freqDbBuf,
        nyquist,
        false
      );

      return {
        sourceMode: this.sourceMode,
        sampleRate: this.sampleRate,
        nyquistHz: nyquist,
        spectrumDb: this.freqDbBuf,
        waveform: this.timeDomainBuf,
        frame: finalized.frame,
        rawInstantHz: finalized.rawInstantHz,
        sustainedLock: finalized.sustainedLock,
        multiSpeed: finalized.multiSpeed,
        harmonicLayers: finalized.harmonicLayers,
        activeMicLabel: this.activeMicLabel,
        effectiveGainDb: Math.round(this.effectiveGainDb * 10) / 10,
        ambientFloorDb: this.ambientFloorDb,
      };
    }

    if (
      this.sourceMode === 'whistle_sweep' ||
      this.sourceMode === 'ultrasonic_94k' ||
      this.sourceMode === 'reference_tone'
    ) {
      let simHz = this.targetToneHz;
      let db = -16.5;
      let whistlePurity = 94;

      if (this.sourceMode === 'whistle_sweep') {
        const cycle = (elapsedSec % 8) / 8;
        const tri = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2;
        simHz = 523.25 * Math.pow(16, tri);
        db = -14.2 + Math.sin(elapsedSec * 2.5) * 2.2;
        whistlePurity = Math.round(84 + 12 * tri);
      } else if (this.sourceMode === 'ultrasonic_94k') {
        const cycle = (elapsedSec % 10) / 10;
        const tri = cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2;
        simHz = 16.3516 * Math.pow(94000 / 16.3516, tri);
        db = -18.0 + Math.cos(elapsedSec * 3.0) * 1.8;
        whistlePurity = simHz >= 1046 ? 96 : 42;
      } else {
        simHz = this.targetToneHz;
        db = -15.0;
        whistlePurity = simHz >= 1046 ? 98 : 48;
      }

      if (this.simOsc && this.ctx && this.sourceMode !== 'reference_tone') {
        const audible = Math.min(simHz, this.sampleRate * 0.42);
        this.simOsc.frequency.setTargetAtTime(audible, this.ctx.currentTime, 0.02);
        if (this.simGain) {
          this.simGain.gain.setTargetAtTime(
            this.playAudioOut && simHz <= 14000 ? 0.05 : 0,
            this.ctx.currentTime,
            0.02
          );
        }
      }

      simHz = Math.round(simHz * 100) / 100;

      // Populate synthetic log-spaced spectrum (256 bins from 16 Hz to 94,000 Hz)
      const minLog = Math.log10(16);
      const maxLog = Math.log10(MAX_FREQUENCY_HZ);
      for (let i = 0; i < this.synthSpectrum.length; i++) {
        const fBin = Math.pow(
          10,
          minLog + (i / (this.synthSpectrum.length - 1)) * (maxLog - minLog)
        );
        const distMain = Math.abs(Math.log2(fBin / simHz));
        const mainLobe = -82 + 68 * Math.exp(-Math.pow(distMain / 0.045, 2));
        const harm2 =
          -82 + 42 * Math.exp(-Math.pow(Math.abs(Math.log2(fBin / (simHz * 2))) / 0.04, 2));
        const harm3 =
          -82 + 28 * Math.exp(-Math.pow(Math.abs(Math.log2(fBin / (simHz * 3))) / 0.04, 2));
        const noise = -84 + Math.sin(i * 1.7 + elapsedSec * 9) * 2.5;
        this.synthSpectrum[i] = Math.max(noise, mainLobe, harm2, harm3);
      }

      // Populate synthetic waveform
      const cyclesVisible = Math.max(2, Math.min(18, Math.log2(simHz / 16) * 1.4));
      for (let i = 0; i < this.synthWaveform.length; i++) {
        const p = (i / this.synthWaveform.length) * Math.PI * 2 * cyclesVisible + elapsedSec * 14;
        this.synthWaveform[i] =
          0.35 * Math.sin(p) + 0.07 * Math.sin(p * 2) + 0.03 * Math.sin(p * 3);
      }

      const rawBaseFrame: AcousticFrame = {
        timeSec: Math.round(elapsedSec * 100) / 100,
        rms: Math.round(Math.pow(10, db / 20) * 10000) / 10000,
        db: Math.round(db * 10) / 10,
        peakDb: Math.round((db + 3.01) * 10) / 10,
        f0Hz: simHz,
        peakSpectralHz: simHz,
        confidence: 0.96,
        noteInfo: hzToNoteInfo(simHz, dsp.a4Ref),
        whistlePurity,
        highRatio: simHz >= 1046 ? 0.88 : 0.25,
        ultrasonicRatio: simHz > 20000 ? 0.78 : 0.04,
        harmonicsHz: [1, 2, 3, 4]
          .map((m) => Math.round(simHz * m * 10) / 10)
          .filter((h) => h <= MAX_FREQUENCY_HZ),
        register: classifyVocalRegister(simHz),
        dbvtsForm: mapDbvtsForm(simHz, db, whistlePurity),
        safetyFlag: simHz >= 1046 ? 'WHISTLE_PEAK' : 'OPTIMAL',
      };

      const finalized = this.finalizeFrameWithStabilizer(
        rawBaseFrame,
        simHz,
        dsp,
        nowMs,
        null,
        this.synthSpectrum,
        96000,
        true
      );

      return {
        sourceMode: this.sourceMode,
        sampleRate: 192000,
        nyquistHz: 96000,
        spectrumDb: this.synthSpectrum,
        waveform: this.synthWaveform,
        frame: finalized.frame,
        rawInstantHz: finalized.rawInstantHz,
        sustainedLock: finalized.sustainedLock,
        multiSpeed: finalized.multiSpeed,
        harmonicLayers: finalized.harmonicLayers,
        activeMicLabel: 'Studio Synthetic Generator',
        effectiveGainDb: dsp.autoGain ? 2.4 : 0,
        ambientFloorDb: -76.5,
      };
    }

    // Idle mode: still preserve Auto-Held Sustained Lock if one was captured!
    const sustainedLock = this.sustainedLocker.snapshot(dsp.sustainedOnlyMode, dsp.a4Ref, nowMs);
    const heldHz = dsp.sustainedOnlyMode ? sustainedLock.lockedHz : null;
    const heldNoteInfo = hzToNoteInfo(heldHz, dsp.a4Ref);

    return {
      sourceMode: 'idle',
      sampleRate: this.sampleRate,
      nyquistHz: this.sampleRate / 2,
      spectrumDb: new Float32Array(256).fill(-90),
      waveform: new Float32Array(512).fill(0),
      frame: {
        timeSec: 0,
        rms: 0,
        db: -96,
        peakDb: -96,
        f0Hz: heldHz,
        peakSpectralHz: null,
        confidence: heldHz ? 0.95 : 0,
        noteInfo: heldNoteInfo,
        whistlePurity: heldHz && heldHz >= 1046 ? 90 : 0,
        highRatio: 0,
        ultrasonicRatio: heldHz && heldHz > 20000 ? 0.65 : 0,
        harmonicsHz: heldHz
          ? [1, 2, 3, 4]
              .map((m) => Math.round(heldHz * m * 10) / 10)
              .filter((h) => h <= MAX_FREQUENCY_HZ)
          : [],
        register: classifyVocalRegister(heldHz),
        dbvtsForm: mapDbvtsForm(heldHz, heldHz ? -22 : -96, heldHz && heldHz >= 1046 ? 90 : 0),
        safetyFlag: heldHz
          ? heldHz >= 1046.5
            ? 'WHISTLE_PEAK'
            : 'OPTIMAL'
          : 'NOISE_FLOOR',
      },
      rawInstantHz: null,
      sustainedLock,
      multiSpeed: this.multiSpeed.push(null, nowMs, dsp.a4Ref),
      harmonicLayers: [],
      activeMicLabel: this.activeMicLabel,
      effectiveGainDb: 0,
      ambientFloorDb: -72,
    };
  }
}
