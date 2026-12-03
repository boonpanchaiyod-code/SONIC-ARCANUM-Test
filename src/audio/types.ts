export const NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

export type NoteName = (typeof NOTE_NAMES)[number];

export const MAX_FREQUENCY_HZ = 94_000;
export const MIN_OCTAVE = 0;
export const MAX_OCTAVE = 12;

export interface NoteInfo {
  hz: number;
  note: NoteName | '—';
  octave: number | null;
  label: string;
  midi: number | null;
  cents: number;
  targetHz: number | null;
  withinCap: boolean;
}

export interface ChromaticCell {
  note: NoteName;
  octave: number;
  label: string;
  hz: number;
  midi: number;
  withinCap: boolean;
  isWhistleZone: boolean;
  isUltrasonicZone: boolean;
}

export interface VocalRegisterInfo {
  id:
    | 'silence'
    | 'sub_bass'
    | 'chest'
    | 'mix'
    | 'head'
    | 'whistle'
    | 'extreme_whistle'
    | 'ultrasonic';
  titleTh: string;
  titleEn: string;
  bandRange: string;
}

export interface DbvtsFormSpec {
  code: string;
  name: string;
  minHz: number;
  maxHz: number;
  targetDb: number;
}

export interface AcousticFrame {
  timeSec: number;
  rms: number;
  db: number;
  peakDb: number;
  f0Hz: number | null;
  peakSpectralHz: number | null;
  confidence: number;
  noteInfo: NoteInfo;
  whistlePurity: number; // 0 - 100 %
  highRatio: number; // 0 - 1
  ultrasonicRatio: number; // 0 - 1 (>20kHz energy ratio when sampleRate > 40kHz)
  harmonicsHz: number[];
  register: VocalRegisterInfo;
  dbvtsForm: DbvtsFormSpec;
  safetyFlag: 'OPTIMAL' | 'WHISTLE_PEAK' | 'CLIP_WARNING' | 'NOISE_FLOOR';
}

export type MicPresetId =
  | 'auto_2026'
  | 'whistle_isolation'
  | 'full_spectrum_94k'
  | 'octave0_sub';

export interface AudioInputOption {
  deviceId: string;
  label: string;
  profileHint: string;
  isBluetooth: boolean;
}

export interface MicrophoneDSPConfig {
  preset: MicPresetId;
  selectedDeviceId: string;
  autoGain: boolean;
  preampGain: number; // 0.5x - 3.0x
  targetDb: number;
  noiseGateEnabled: boolean;
  noiseGateDb: number;
  highPassHz: number;
  notchHumFilter: boolean; // 50/60 Hz hum rejection for phone/wired mics
  antiClipLimiter: boolean;
  harmonicLock: boolean;
  yinEnabled: boolean;
  transientGuard: boolean; // Crest factor + continuity rejection for snaps/knocks
  smoothingMs: number; // 40 - 400 ms median+EMA damping
  sustainedOnlyMode: boolean; // Capture only sustained tones & auto-hold
  sustainThresholdMs: number; // 300 - 800 ms required sustain time
  a4Ref: number;
}

export interface SustainedLockEntry {
  id: string;
  midi: number;
  noteLabel: string;
  hz: number;
  durationMs: number;
  lockedAtMs: number;
  whistlePurity: number;
}

export type SustainedLockStatus =
  | 'idle'
  | 'acquiring'
  | 'locked_active'
  | 'holding_locked'
  | 'rejected_transient';

export interface SustainedLockState {
  modeActive: boolean;
  status: SustainedLockStatus;
  progressPct: number;
  candidateLabel: string;
  candidateHz: number | null;
  lockedHz: number | null;
  lockedNoteInfo: NoteInfo;
  lockedDurationMs: number;
  rejectedReason: string | null;
  history: SustainedLockEntry[];
}

export interface CalibrationWeights {
  noiseThresholdOffsetDb: number;
  fftSmoothing: number; // 0.15 - 0.85
  pitchConfidenceFloor: number; // 0.25 - 0.80
  whistleSensitivity: number; // 0.30 - 0.95
}

export interface CalibrationCycle {
  cycle: number;
  timestamp: number;
  snrDb: number;
  stabilityScore: number;
  rolledBack: boolean;
  reason: string;
  weightsSnapshot: CalibrationWeights;
}

export interface LookaheadPrediction {
  horizonSteps: number;
  projectedScore: number;
  pitchDriftCentsPerSec: number;
  whistleBreakRisk: 'LOW' | 'MODERATE' | 'HIGH';
  advisory: string;
}

export interface TimeSliceSummary {
  sourceName: string;
  durationSec: number;
  sampleRate: number;
  channels: number;
  windowsTested: number;
  voicedFrames: number;
  avgDb: number;
  peakDb: number;
  minF0Hz: number | null;
  maxF0Hz: number | null;
  avgF0Hz: number | null;
  maxWhistlePurity: number;
  dominantForm: DbvtsFormSpec;
  safetyWarnings: string[];
  frames: AcousticFrame[];
}

export interface MultiSpeedReadout {
  fastHz: number | null;
  fastLabel: string;
  midHz: number | null;
  midLabel: string;
  slowHz: number | null;
  slowLabel: string;
}

export interface HarmonicLayerPeak {
  rank: number;
  hz: number;
  noteLabel: string;
  db: number;
  relPct: number;
}

export interface RecordedClipItem {
  id: string;
  title: string;
  createdAtLabel: string;
  durationSec: number;
  peakHz: number | null;
  peakNoteLabel: string;
  mimeType: string;
  url: string;
  sizeBytes: number;
}
