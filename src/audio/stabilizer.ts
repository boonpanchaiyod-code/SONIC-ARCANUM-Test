import {hzToNoteInfo} from './acoustics';
import {
  HarmonicLayerPeak,
  MAX_FREQUENCY_HZ,
  MultiSpeedReadout,
  SustainedLockEntry,
  SustainedLockState,
  SustainedLockStatus,
} from './types';

export interface StabilizerOptions {
  medianWindowSize?: number;
  smoothingMs?: number;
  deadbandCents?: number;
  silenceHoldMs?: number;
}

/**
 * Median + Adaptive EMA + Micro-Cents Deadband pitch stabilizer.
 * Eliminates phone microphone jitter, octave spikes, and shimmer while remaining
 * responsive to deliberate note changes.
 */
export class PitchStabilizer {
  private buffer: number[] = [];
  private smoothedHz: number | null = null;
  private lastValidMs = 0;

  push(rawHz: number | null, nowMs: number, options?: StabilizerOptions): number | null {
    const windowSize = options?.medianWindowSize ?? 7;
    const smoothingMs = Math.max(40, Math.min(400, options?.smoothingMs ?? 140));
    const deadbandCents = options?.deadbandCents ?? 6;
    const silenceHoldMs = options?.silenceHoldMs ?? 240;

    if (rawHz === null || !Number.isFinite(rawHz) || rawHz < 12) {
      if (this.smoothedHz !== null && nowMs - this.lastValidMs <= silenceHoldMs) {
        return this.smoothedHz;
      }
      this.buffer = [];
      this.smoothedHz = null;
      return null;
    }

    this.lastValidMs = nowMs;
    this.buffer.push(rawHz);
    if (this.buffer.length > windowSize) {
      this.buffer.shift();
    }

    const sorted = [...this.buffer].sort((a, b) => a - b);
    const medianHz = sorted[Math.floor(sorted.length / 2)];

    if (this.smoothedHz === null) {
      this.smoothedHz = medianHz;
      return this.smoothedHz;
    }

    const relDiff = Math.abs(medianHz - this.smoothedHz) / Math.max(1e-6, this.smoothedHz);
    // Large intentional jump (> 32% ~ more than a fourth): snap quickly once median agrees
    if (relDiff > 0.32) {
      this.smoothedHz = medianHz;
      return this.smoothedHz;
    }

    // Deadband suppresses tiny 1-6 cent mic shimmer when pitch is essentially steady
    const centsDiff = Math.abs(1200 * Math.log2(medianHz / this.smoothedHz));
    if (centsDiff < deadbandCents) {
      return this.smoothedHz;
    }

    // Adaptive EMA alpha: larger smoothingMs => smoother / slower update
    const alpha = Math.max(0.08, Math.min(0.65, 36 / smoothingMs));
    this.smoothedHz = Math.round((this.smoothedHz * (1 - alpha) + medianHz * alpha) * 100) / 100;
    return this.smoothedHz;
  }

  getCurrent(): number | null {
    return this.smoothedHz;
  }

  reset(): void {
    this.buffer = [];
    this.smoothedHz = null;
    this.lastValidMs = 0;
  }
}

export interface SustainedLockerOptions {
  sustainedOnlyMode: boolean;
  sustainThresholdMs: number;
  a4Ref: number;
  graceGapMs?: number;
  toleranceSemitones?: number;
  whistlePurity?: number;
  rejectedTransientReason?: string | null;
}

/**
 * Sustained-Only Auto-Hold & Lock Engine:
 * - Ignores short unstable noises (< sustainThresholdMs)
 * - Captures and locks only tones held steadily within toleranceSemitones
 * - Auto-holds the locked frequency/note cleanly on screen even after sound stops
 */
export class SustainedNoteLocker {
  private candidateMidi: number | null = null;
  private candidateStartMs = 0;
  private lastSampleMs = 0;
  private candidateSamples: number[] = [];
  private rejectedUntilMs = 0;
  private rejectedReason: string | null = null;

  private lockedHz: number | null = null;
  private lockedDurationMs = 0;
  private isCurrentlySustainingLock = false;
  private history: SustainedLockEntry[] = [];
  private seq = 0;

  update(
    stabilizedHz: number | null,
    nowMs: number,
    options: SustainedLockerOptions
  ): SustainedLockState {
    const thresholdMs = Math.max(150, options.sustainThresholdMs);
    const graceGapMs = options.graceGapMs ?? 130;
    const toleranceSemitones = options.toleranceSemitones ?? 1;
    const purity = options.whistlePurity ?? 0;

    if (options.rejectedTransientReason) {
      this.rejectedReason = options.rejectedTransientReason;
      this.rejectedUntilMs = nowMs + 900;
    }

    // Handle silence or transient drop
    if (stabilizedHz === null || !Number.isFinite(stabilizedHz)) {
      if (this.candidateMidi !== null && nowMs - this.lastSampleMs <= graceGapMs) {
        // Keep candidate alive through brief phone mic micro-dropouts
      } else {
        if (
          this.candidateMidi !== null &&
          this.candidateStartMs > 0 &&
          this.lastSampleMs - this.candidateStartMs < thresholdMs &&
          !options.rejectedTransientReason
        ) {
          this.rejectedReason = `เสียงสั้นกว่า ${thresholdMs} ms — ระบบไม่จับค่า`;
          this.rejectedUntilMs = nowMs + 900;
        }
        this.candidateMidi = null;
        this.candidateStartMs = 0;
        this.candidateSamples = [];
        this.isCurrentlySustainingLock = false;
      }

      const activeReject =
        nowMs < this.rejectedUntilMs ? this.rejectedReason : null;
      const status: SustainedLockStatus =
        this.lockedHz !== null
          ? 'holding_locked'
          : activeReject
          ? 'rejected_transient'
          : 'idle';

      return {
        modeActive: options.sustainedOnlyMode,
        status,
        progressPct: 0,
        candidateLabel: '—',
        candidateHz: null,
        lockedHz: this.lockedHz,
        lockedNoteInfo: hzToNoteInfo(this.lockedHz, options.a4Ref),
        lockedDurationMs: this.lockedDurationMs,
        rejectedReason: activeReject,
        history: [...this.history],
      };
    }

    const noteInfo = hzToNoteInfo(stabilizedHz, options.a4Ref);
    if (noteInfo.midi === null) {
      return this.snapshot(options.sustainedOnlyMode, options.a4Ref, nowMs);
    }

    this.lastSampleMs = nowMs;

    const matchesCandidate =
      this.candidateMidi !== null &&
      Math.abs(noteInfo.midi - this.candidateMidi) <= toleranceSemitones;

    if (matchesCandidate) {
      this.candidateSamples.push(stabilizedHz);
      if (this.candidateSamples.length > 120) {
        this.candidateSamples.shift();
      }
      const elapsed = Math.max(0, nowMs - this.candidateStartMs);
      const progressPct = Math.min(100, Math.round((elapsed / thresholdMs) * 100));

      if (elapsed >= thresholdMs) {
        // Compute trimmed mean of candidate samples for rock-solid locked frequency
        const sorted = [...this.candidateSamples].sort((a, b) => a - b);
        const trim = Math.floor(sorted.length * 0.15);
        const core = sorted.slice(trim, sorted.length - trim || sorted.length);
        const avgHz =
          Math.round(
            (core.reduce((acc, v) => acc + v, 0) / Math.max(1, core.length)) * 100
          ) / 100;

        const lockedInfo = hzToNoteInfo(avgHz, options.a4Ref);
        this.lockedHz = avgHz;
        this.lockedDurationMs = Math.round(elapsed);
        this.isCurrentlySustainingLock = true;
        this.rejectedReason = null;

        const latest = this.history[0];
        if (
          latest &&
          lockedInfo.midi !== null &&
          Math.abs(latest.midi - lockedInfo.midi) <= toleranceSemitones &&
          nowMs - latest.lockedAtMs < 1800
        ) {
          latest.hz = avgHz;
          latest.noteLabel = lockedInfo.label;
          latest.durationMs = this.lockedDurationMs;
          latest.lockedAtMs = nowMs;
          latest.whistlePurity = Math.max(latest.whistlePurity, purity);
        } else if (lockedInfo.midi !== null) {
          this.seq += 1;
          this.history.unshift({
            id: `lock-${this.seq}`,
            midi: lockedInfo.midi,
            noteLabel: lockedInfo.label,
            hz: avgHz,
            durationMs: this.lockedDurationMs,
            lockedAtMs: nowMs,
            whistlePurity: purity,
          });
          if (this.history.length > 10) {
            this.history.pop();
          }
        }

        return {
          modeActive: options.sustainedOnlyMode,
          status: 'locked_active',
          progressPct: 100,
          candidateLabel: lockedInfo.label,
          candidateHz: avgHz,
          lockedHz: this.lockedHz,
          lockedNoteInfo: lockedInfo,
          lockedDurationMs: this.lockedDurationMs,
          rejectedReason: null,
          history: [...this.history],
        };
      }

      return {
        modeActive: options.sustainedOnlyMode,
        status: 'acquiring',
        progressPct,
        candidateLabel: noteInfo.label,
        candidateHz: stabilizedHz,
        lockedHz: this.lockedHz,
        lockedNoteInfo: hzToNoteInfo(this.lockedHz, options.a4Ref),
        lockedDurationMs: this.lockedDurationMs,
        rejectedReason: nowMs < this.rejectedUntilMs ? this.rejectedReason : null,
        history: [...this.history],
      };
    }

    // New pitch candidate started
    this.candidateMidi = noteInfo.midi;
    this.candidateStartMs = nowMs;
    this.candidateSamples = [stabilizedHz];
    this.isCurrentlySustainingLock = false;

    return {
      modeActive: options.sustainedOnlyMode,
      status: 'acquiring',
      progressPct: 0,
      candidateLabel: noteInfo.label,
      candidateHz: stabilizedHz,
      lockedHz: this.lockedHz,
      lockedNoteInfo: hzToNoteInfo(this.lockedHz, options.a4Ref),
      lockedDurationMs: this.lockedDurationMs,
      rejectedReason: nowMs < this.rejectedUntilMs ? this.rejectedReason : null,
      history: [...this.history],
    };
  }

  snapshot(sustainedOnlyMode: boolean, a4Ref: number, nowMs = 0): SustainedLockState {
    const activeReject =
      nowMs > 0 && nowMs < this.rejectedUntilMs ? this.rejectedReason : null;
    const status: SustainedLockStatus = this.isCurrentlySustainingLock
      ? 'locked_active'
      : this.lockedHz !== null
      ? 'holding_locked'
      : activeReject
      ? 'rejected_transient'
      : 'idle';

    return {
      modeActive: sustainedOnlyMode,
      status,
      progressPct: this.isCurrentlySustainingLock ? 100 : 0,
      candidateLabel: '—',
      candidateHz: null,
      lockedHz: this.lockedHz,
      lockedNoteInfo: hzToNoteInfo(this.lockedHz, a4Ref),
      lockedDurationMs: this.lockedDurationMs,
      rejectedReason: activeReject,
      history: [...this.history],
    };
  }

  clearHold(): void {
    this.lockedHz = null;
    this.lockedDurationMs = 0;
    this.isCurrentlySustainingLock = false;
    this.candidateMidi = null;
    this.candidateStartMs = 0;
    this.candidateSamples = [];
    this.rejectedReason = null;
    this.rejectedUntilMs = 0;
  }

  clearAll(): void {
    this.clearHold();
    this.history = [];
  }
}

interface TimedSample {
  hz: number;
  atMs: number;
}

function medianOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(sorted[Math.floor(sorted.length / 2)] * 100) / 100;
}

/**
 * 3-Speed Time-Windowed Frequency Capture:
 * - Fast (~16 ms): instant pitch spike capture
 * - Mid (~120 ms): balanced vocal tracking median
 * - Slow (~350 ms): heavy ultra-steady readout median
 */
export class MultiSpeedTracker {
  private samples: TimedSample[] = [];
  private slowEmaHz: number | null = null;
  private lastValidMs = 0;

  push(instantHz: number | null, nowMs: number, a4Ref = 440): MultiSpeedReadout {
    const holdGraceMs = 240;

    if (instantHz !== null && Number.isFinite(instantHz) && instantHz >= 12) {
      this.lastValidMs = nowMs;
      this.samples.push({hz: instantHz, atMs: nowMs});
    } else if (nowMs - this.lastValidMs > holdGraceMs) {
      this.samples = [];
      this.slowEmaHz = null;
      return {
        fastHz: null,
        fastLabel: '—',
        midHz: null,
        midLabel: '—',
        slowHz: null,
        slowLabel: '—',
      };
    }

    // Prune samples older than 420 ms
    const cutoffSlow = nowMs - 360;
    this.samples = this.samples.filter((s) => s.atMs >= cutoffSlow);

    const fastHz =
      instantHz !== null && Number.isFinite(instantHz) && instantHz >= 12
        ? Math.round(instantHz * 100) / 100
        : this.samples.length > 0
        ? Math.round(this.samples[this.samples.length - 1].hz * 100) / 100
        : null;

    const midWindow = this.samples
      .filter((s) => s.atMs >= nowMs - 125)
      .map((s) => s.hz);
    const midHz = medianOf(midWindow) ?? fastHz;

    const slowWindow = this.samples.map((s) => s.hz);
    const slowMed = medianOf(slowWindow);
    if (slowMed !== null) {
      if (this.slowEmaHz === null) {
        this.slowEmaHz = slowMed;
      } else {
        const relDiff = Math.abs(slowMed - this.slowEmaHz) / Math.max(1e-6, this.slowEmaHz);
        const alpha = relDiff > 0.35 ? 0.55 : 0.22;
        this.slowEmaHz =
          Math.round((this.slowEmaHz * (1 - alpha) + slowMed * alpha) * 100) / 100;
      }
    }

    return {
      fastHz,
      fastLabel: hzToNoteInfo(fastHz, a4Ref).label,
      midHz,
      midLabel: hzToNoteInfo(midHz, a4Ref).label,
      slowHz: this.slowEmaHz,
      slowLabel: hzToNoteInfo(this.slowEmaHz, a4Ref).label,
    };
  }

  reset(): void {
    this.samples = [];
    this.slowEmaHz = null;
    this.lastValidMs = 0;
  }
}

/**
 * Extracts up to `maxLayers` distinct spectral harmonic peaks across 16 Hz – 94,000 Hz.
 * Supports both linear FFT bins (live mic) and 256-bin log-spaced spectrum (synthetic modes).
 */
export function extractSpectralHarmonicLayers(
  spectrumDb: Float32Array,
  nyquistHz: number,
  gateDb = -74,
  a4Ref = 440,
  maxLayers = 4,
  isLogSpaced = false
): HarmonicLayerPeak[] {
  const len = spectrumDb.length;
  if (len < 8) return [];

  const minLog = Math.log10(16);
  const maxLog = Math.log10(MAX_FREQUENCY_HZ);
  const binToHz = (idx: number): number => {
    if (isLogSpaced || len <= 256) {
      return Math.pow(10, minLog + (idx / Math.max(1, len - 1)) * (maxLog - minLog));
    }
    return (idx / Math.max(1, len - 1)) * nyquistHz;
  };

  const candidates: {hz: number; db: number}[] = [];
  for (let i = 1; i < len - 1; i++) {
    const db = spectrumDb[i];
    if (!Number.isFinite(db) || db < gateDb) continue;
    if (db >= spectrumDb[i - 1] && db >= spectrumDb[i + 1]) {
      const hz = binToHz(i);
      if (hz >= 16 && hz <= MAX_FREQUENCY_HZ) {
        candidates.push({hz, db});
      }
    }
  }

  candidates.sort((a, b) => b.db - a.db);

  const selected: {hz: number; db: number}[] = [];
  for (const cand of candidates) {
    // Keep distinct peaks separated by at least ~8% in frequency (~1.3 semitones)
    const tooClose = selected.some(
      (s) => Math.abs(s.hz - cand.hz) / Math.max(1, Math.min(s.hz, cand.hz)) < 0.08
    );
    if (!tooClose) {
      selected.push(cand);
      if (selected.length >= maxLayers) break;
    }
  }

  if (selected.length === 0) return [];
  const topDb = selected[0].db;

  return selected.map((item, idx) => {
    const roundedHz = Math.round(item.hz * 10) / 10;
    const relPct = Math.max(12, Math.min(100, Math.round(100 - (topDb - item.db) * 2.2)));
    return {
      rank: idx + 1,
      hz: roundedHz,
      noteLabel: hzToNoteInfo(roundedHz, a4Ref).label,
      db: Math.round(item.db * 10) / 10,
      relPct,
    };
  });
}
