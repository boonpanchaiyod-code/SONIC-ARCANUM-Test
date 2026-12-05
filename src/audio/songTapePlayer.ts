import {KaraokeSongSpec, midiToHz} from './songTapeCatalog';

export type MasterPresetId = 'original' | 'creator_warm' | 'starmaker_stage' | 'clarity_bright';

export type TrackAudioChannel = 'original' | 'instrumental';

export interface UploadedTrackBufferPair {
  original?: AudioBuffer;
  instrumental?: AudioBuffer;
}

export interface MasterChainSettings {
  preset: MasterPresetId;
  tempo: number;
  transpose: number;
  vocalGuideOn: boolean;
  karaokeVocalCut: boolean;
  trackChannel: TrackAudioChannel;
  masterVolume: number;
}

export const DEFAULT_MASTER_SETTINGS: MasterChainSettings = {
  preset: 'creator_warm',
  tempo: 1.0,
  transpose: 0,
  vocalGuideOn: true,
  karaokeVocalCut: false,
  trackChannel: 'original',
  masterVolume: 0.9,
};

function encodeWav16(audioBuffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, audioBuffer.numberOfChannels);
  const sampleRate = audioBuffer.sampleRate;
  const length = audioBuffer.length;
  const dataSize = length * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([buffer], {type: 'audio/wav'});
}

function connectMasterProcessingGraph(
  ctx: BaseAudioContext,
  src: AudioNode,
  channels: number,
  settings: MasterChainSettings,
  forceVocalCut = false
): AudioNode {
  let head: AudioNode = src;

  // Optional Karaoke L-R vocal reduction for stereo tracks
  if ((settings.karaokeVocalCut || forceVocalCut) && channels >= 2) {
    const splitter = ctx.createChannelSplitter(2);
    const merger = ctx.createChannelMerger(2);
    const invertGain = ctx.createGain();
    invertGain.gain.value = -0.92;
    const mixGain = ctx.createGain();
    mixGain.gain.value = 0.78;

    head.connect(splitter);
    splitter.connect(mixGain, 0);
    splitter.connect(invertGain, 1);
    invertGain.connect(mixGain);

    mixGain.connect(merger, 0, 0);
    mixGain.connect(merger, 0, 1);
    head = merger;
  }

  // Mastering EQ + Limiter Chain
  if (settings.preset !== 'original') {
    const lowShelf = ctx.createBiquadFilter();
    lowShelf.type = 'lowshelf';
    lowShelf.frequency.value = 95;
    lowShelf.gain.value = settings.preset === 'creator_warm' ? 3.2 : 1.6;

    const presence = ctx.createBiquadFilter();
    presence.type = 'peaking';
    presence.frequency.value = settings.preset === 'clarity_bright' ? 4800 : 3400;
    presence.Q.value = 1.1;
    presence.gain.value =
      settings.preset === 'clarity_bright'
        ? 4.2
        : settings.preset === 'starmaker_stage'
        ? 3.0
        : 2.0;

    const airShelf = ctx.createBiquadFilter();
    airShelf.type = 'highshelf';
    airShelf.frequency.value = 10500;
    airShelf.gain.value = settings.preset === 'starmaker_stage' ? 2.6 : 1.4;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -4.5;
    limiter.knee.value = 6;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.14;

    head.connect(lowShelf);
    lowShelf.connect(presence);
    presence.connect(airShelf);
    airShelf.connect(limiter);
    head = limiter;
  }

  const outGain = ctx.createGain();
  outGain.gain.value = settings.masterVolume;
  head.connect(outGain);
  return outGain;
}

/**
 * Self-contained Web Audio API karaoke + Creator Master player:
 * 1) Plays synthesized polyphonic melodies + chords for built-in songs (or pure backing chords in instrumental mode).
 * 2) Plays uploaded Original and/or Instrumental AudioBuffer tracks with real-time Mastering EQ + Limiter + optional Karaoke Vocal Cut.
 * 3) Renders OfflineAudioContext mastered WAV exports.
 */
export class SongTapeAudioPlayer {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private startOffsetSec = 0;
  private startedAtCtxTime = 0;
  private settings: MasterChainSettings = {...DEFAULT_MASTER_SETTINGS};

  private song: KaraokeSongSpec | null = null;
  private bufferPair: UploadedTrackBufferPair = {};
  private activeSource: AudioBufferSourceNode | null = null;
  private schedulerTimer: number | null = null;
  private triggeredNoteIds = new Set<string>();

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const Ctx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  async decodeAudioFile(file: File): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    const arrayBuf = await file.arrayBuffer();
    return ctx.decodeAudioData(arrayBuf);
  }

  setUploadedBuffer(buffer: AudioBuffer | null): void {
    this.stop();
    this.bufferPair = buffer ? {original: buffer} : {};
  }

  setTrackBuffers(pair: UploadedTrackBufferPair): void {
    this.bufferPair = pair;
  }

  getUploadedBuffer(): AudioBuffer | null {
    return this.resolvePlaybackBuffer().buffer;
  }

  private resolvePlaybackBuffer(): {buffer: AudioBuffer | null; autoVocalCut: boolean} {
    if (this.settings.trackChannel === 'instrumental') {
      if (this.bufferPair.instrumental) {
        return {buffer: this.bufferPair.instrumental, autoVocalCut: false};
      }
      if (this.bufferPair.original) {
        // Fallback: derive instrumental using stereo L-R cancellation when only original was uploaded
        return {buffer: this.bufferPair.original, autoVocalCut: true};
      }
      return {buffer: null, autoVocalCut: false};
    }
    if (this.bufferPair.original) {
      return {buffer: this.bufferPair.original, autoVocalCut: false};
    }
    if (this.bufferPair.instrumental) {
      return {buffer: this.bufferPair.instrumental, autoVocalCut: false};
    }
    return {buffer: null, autoVocalCut: false};
  }

  setOptions(opts: Partial<MasterChainSettings>): void {
    const needsRestart =
      (opts.karaokeVocalCut !== undefined &&
        opts.karaokeVocalCut !== this.settings.karaokeVocalCut) ||
      (opts.trackChannel !== undefined && opts.trackChannel !== this.settings.trackChannel) ||
      (opts.preset !== undefined && opts.preset !== this.settings.preset) ||
      (opts.tempo !== undefined && opts.tempo !== this.settings.tempo);

    this.settings = {
      ...this.settings,
      ...opts,
      tempo: Math.max(0.6, Math.min(1.5, opts.tempo ?? this.settings.tempo)),
      transpose: Math.max(-6, Math.min(6, opts.transpose ?? this.settings.transpose)),
    };

    const resolved = this.resolvePlaybackBuffer();
    if (needsRestart && this.isPlaying && resolved.buffer && this.song?.isUploaded) {
      const cur = this.getCurrentTimeSec();
      this.pause();
      this.play(this.song, cur, this.bufferPair);
    }
  }

  getCurrentTimeSec(): number {
    if (!this.song) return 0;
    if (!this.isPlaying || !this.ctx) return this.startOffsetSec;
    const elapsed = (this.ctx.currentTime - this.startedAtCtxTime) * this.settings.tempo;
    return Math.min(this.song.durationSec, this.startOffsetSec + elapsed);
  }

  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  play(
    song: KaraokeSongSpec,
    offsetSec = 0,
    buffersOverride?: UploadedTrackBufferPair
  ): void {
    this.stopSourceNodes();
    if (buffersOverride !== undefined) {
      this.bufferPair = buffersOverride;
    }
    const ctx = this.ensureContext();
    this.song = song;
    this.startOffsetSec = Math.max(0, Math.min(song.durationSec, offsetSec));
    this.startedAtCtxTime = ctx.currentTime;
    this.isPlaying = true;
    this.triggeredNoteIds.clear();

    for (const n of song.notes) {
      if (n.startSec < this.startOffsetSec - 0.05) {
        this.triggeredNoteIds.add(n.id);
      }
    }

    const {buffer, autoVocalCut} = this.resolvePlaybackBuffer();
    if (song.isUploaded && buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = this.settings.tempo;
      src.detune.value = this.settings.transpose * 100;

      const output = connectMasterProcessingGraph(
        ctx,
        src,
        buffer.numberOfChannels,
        this.settings,
        autoVocalCut
      );
      output.connect(ctx.destination);

      src.start(0, Math.min(this.startOffsetSec, Math.max(0, buffer.duration - 0.05)));
      src.onended = () => {
        if (this.isPlaying && this.getCurrentTimeSec() >= song.durationSec - 0.15) {
          this.pause();
        }
      };
      this.activeSource = src;
    }

    this.schedulerTimer = window.setInterval(() => {
      this.scheduleBuiltInTick();
    }, 35);
  }

  pause(): void {
    if (!this.isPlaying) return;
    this.startOffsetSec = this.getCurrentTimeSec();
    this.isPlaying = false;
    this.stopSourceNodes();
  }

  stop(): void {
    this.isPlaying = false;
    this.startOffsetSec = 0;
    this.triggeredNoteIds.clear();
    this.stopSourceNodes();
  }

  async exportMasteredWav(buffersOverride?: UploadedTrackBufferPair): Promise<Blob | null> {
    if (buffersOverride) {
      this.bufferPair = buffersOverride;
    }
    const {buffer: buf, autoVocalCut} = this.resolvePlaybackBuffer();
    if (!buf) return null;
    const renderLen = Math.max(1, Math.ceil(buf.length / this.settings.tempo));
    const offline = new OfflineAudioContext(
      Math.min(2, buf.numberOfChannels),
      renderLen,
      buf.sampleRate
    );
    const src = offline.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = this.settings.tempo;
    src.detune.value = this.settings.transpose * 100;
    const out = connectMasterProcessingGraph(
      offline,
      src,
      buf.numberOfChannels,
      this.settings,
      autoVocalCut
    );
    out.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    return encodeWav16(rendered);
  }

  private stopSourceNodes(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.activeSource) {
      try {
        this.activeSource.stop();
      } catch {
        // Ignore
      }
      this.activeSource.disconnect();
      this.activeSource = null;
    }
  }

  private scheduleBuiltInTick(): void {
    if (!this.isPlaying || !this.song || !this.ctx || this.song.isUploaded) return;
    const curSec = this.getCurrentTimeSec();

    for (const note of this.song.notes) {
      if (this.triggeredNoteIds.has(note.id)) continue;
      if (note.startSec <= curSec + 0.06 && note.startSec >= curSec - 0.12) {
        this.triggeredNoteIds.add(note.id);
        this.triggerSynthVoice(note.midi, note.durationSec / this.settings.tempo, note.chordMidi);
      }
    }

    if (curSec >= this.song.durationSec) {
      this.pause();
    }
  }

  private triggerSynthVoice(midi: number, durSec: number, chordMidi?: number[]): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const playLead = this.settings.vocalGuideOn && this.settings.trackChannel !== 'instrumental';

    if (playLead) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = midi >= 84 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(midiToHz(midi + this.settings.transpose), now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11 * this.settings.masterVolume, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(
        0.07 * this.settings.masterVolume,
        now + Math.max(0.08, durSec * 0.65)
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.12, durSec));

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + Math.max(0.15, durSec + 0.04));
    }

    if (chordMidi && chordMidi.length > 0) {
      chordMidi.forEach((cm) => {
        if (!this.ctx) return;
        const pad = this.ctx.createOscillator();
        const padGain = this.ctx.createGain();
        pad.type = 'sine';
        pad.frequency.setValueAtTime(midiToHz(cm + this.settings.transpose), now);
        padGain.gain.setValueAtTime(0.0001, now);
        padGain.gain.exponentialRampToValueAtTime(0.04 * this.settings.masterVolume, now + 0.08);
        padGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
        pad.connect(padGain);
        padGain.connect(this.ctx.destination);
        pad.start(now);
        pad.stop(now + 1.55);
      });
    }
  }
}
