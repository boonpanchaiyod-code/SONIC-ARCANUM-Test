import {hzToNoteInfo} from '../audio/acoustics';
import {KaraokeSongSpec} from '../audio/songTapeCatalog';

export type VocalHeroScreenId =
  | 'MAIN_HOME'
  | 'UPLOAD_MUSIC'
  | 'KARAOKE_PLAYER'
  | 'VOICE_ANALYSIS'
  | 'VOCAL_TRAINING'
  | 'CHARACTER_MAGIC'
  | 'LIBRARY_SETTINGS';

export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB exact limit

export interface FileValidationInput {
  name: string;
  type: string;
  sizeBytes: number;
}

export interface FileValidationResult {
  valid: boolean;
  format: 'MP3' | 'WAV' | 'UNSUPPORTED';
  sizeMb: number;
  errorMessage: string | null;
}

export interface ImportedTrackRecord {
  song: KaraokeSongSpec;
  fileName: string;
  format: 'MP3' | 'WAV';
  sizeBytes: number;
  sizeMb: number;
  addedAtMs: number;
  hasUserLyrics: boolean;
}

export type TrainingDrillType = 'PITCH_ACCURACY' | 'SUSTAINED_NOTE' | 'VOCAL_RANGE';

export interface VocalTrainingRecord {
  id: string;
  drillType: TrainingDrillType;
  targetLabel: string;
  scorePct: number;
  measuredRangeLabel: string;
  completedAtMs: number;
}

export interface VocalHeroesPrivacySettings {
  savePracticeHistory: boolean;
  localProcessingOnly: boolean;
  allowReactiveMagicEffects: boolean;
}

export interface VocalHeroesPersistedState {
  recentlyPlayedIds: string[];
  importedMeta: ImportedTrackRecord[];
  trainingHistory: VocalTrainingRecord[];
  privacy: VocalHeroesPrivacySettings;
  activeHeroId: string;
  bestAccuracyPct: number;
  totalPracticeMinutes: number;
}

const VH_STORAGE_KEY = 'vocal_heroes_module_state_v1';

export const DEFAULT_VH_STATE: VocalHeroesPersistedState = {
  recentlyPlayedIds: ['song_sanctum_anthem'],
  importedMeta: [],
  trainingHistory: [
    {
      id: 'vh_seed_1',
      drillType: 'PITCH_ACCURACY',
      targetLabel: 'C4 – G4 – C5',
      scorePct: 88,
      measuredRangeLabel: 'A3 – D5',
      completedAtMs: 1733300000000,
    },
  ],
  privacy: {
    savePracticeHistory: true,
    localProcessingOnly: true,
    allowReactiveMagicEffects: true,
  },
  activeHeroId: 'lyris',
  bestAccuracyPct: 88,
  totalPracticeMinutes: 12,
};

export function validateAudioUploadFile(file: FileValidationInput): FileValidationResult {
  const lowerName = file.name.trim().toLowerCase();
  const lowerType = file.type.trim().toLowerCase();
  const sizeMb = Math.round((file.sizeBytes / (1024 * 1024)) * 100) / 100;

  const isMp3 =
    lowerName.endsWith('.mp3') ||
    lowerType === 'audio/mpeg' ||
    lowerType === 'audio/mp3';
  const isWav =
    lowerName.endsWith('.wav') ||
    lowerType === 'audio/wav' ||
    lowerType === 'audio/wave' ||
    lowerType === 'audio/x-wav';

  if (!isMp3 && !isWav) {
    return {
      valid: false,
      format: 'UNSUPPORTED',
      sizeMb,
      errorMessage: 'รองรับเฉพาะไฟล์เสียง MP3 และ WAV เท่านั้น (Unsupported format)',
    };
  }

  if (file.sizeBytes <= 0) {
    return {
      valid: false,
      format: isMp3 ? 'MP3' : 'WAV',
      sizeMb: 0,
      errorMessage: 'ไฟล์เสียงมีขนาด 0 Bytes ไม่สามารถนำเข้าได้',
    };
  }

  if (file.sizeBytes > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      format: isMp3 ? 'MP3' : 'WAV',
      sizeMb,
      errorMessage: `ไฟล์มีขนาด ${sizeMb.toFixed(1)} MB เกินขีดจำกัดสูงสุด 100 MB`,
    };
  }

  return {
    valid: true,
    format: isMp3 ? 'MP3' : 'WAV',
    sizeMb,
    errorMessage: null,
  };
}

export interface TrainingPitchEval {
  inTune: boolean;
  centsDiff: number;
  accuracyPct: number;
}

export function evaluateTrainingPitch(
  targetMidi: number,
  measuredHz: number | null,
  toleranceCents = 40,
  a4Ref = 440
): TrainingPitchEval {
  if (!measuredHz || measuredHz <= 0) {
    return {inTune: false, centsDiff: 0, accuracyPct: 0};
  }
  const exactMidi = 69 + 12 * Math.log2(measuredHz / a4Ref);
  const centsDiff = Math.round((exactMidi - targetMidi) * 100);
  const absCents = Math.abs(centsDiff);
  const inTune = absCents <= toleranceCents;
  const accuracyPct = Math.max(0, Math.min(100, Math.round(100 - (absCents / 200) * 100)));
  return {inTune, centsDiff, accuracyPct};
}

export interface VocalRangeTracker {
  minHz: number | null;
  maxHz: number | null;
  minLabel: string;
  maxLabel: string;
}

export function updateVocalRangeTracker(
  tracker: VocalRangeTracker,
  measuredHz: number | null,
  a4Ref = 440
): VocalRangeTracker {
  if (!measuredHz || measuredHz < 55 || measuredHz > 4200) {
    return tracker;
  }
  const info = hzToNoteInfo(measuredHz, a4Ref);
  if (info.label === '—') return tracker;

  let nextMinHz = tracker.minHz;
  let nextMinLabel = tracker.minLabel;
  let nextMaxHz = tracker.maxHz;
  let nextMaxLabel = tracker.maxLabel;

  if (nextMinHz === null || measuredHz < nextMinHz) {
    nextMinHz = measuredHz;
    nextMinLabel = info.label;
  }
  if (nextMaxHz === null || measuredHz > nextMaxHz) {
    nextMaxHz = measuredHz;
    nextMaxLabel = info.label;
  }

  return {
    minHz: nextMinHz,
    maxHz: nextMaxHz,
    minLabel: nextMinLabel,
    maxLabel: nextMaxLabel,
  };
}

export function loadVocalHeroesState(): VocalHeroesPersistedState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {...DEFAULT_VH_STATE};
  }
  try {
    const raw = window.localStorage.getItem(VH_STORAGE_KEY);
    if (!raw) return {...DEFAULT_VH_STATE};
    const parsed = JSON.parse(raw) as Partial<VocalHeroesPersistedState>;
    return {
      ...DEFAULT_VH_STATE,
      ...parsed,
      recentlyPlayedIds: Array.isArray(parsed.recentlyPlayedIds)
        ? parsed.recentlyPlayedIds
        : DEFAULT_VH_STATE.recentlyPlayedIds,
      importedMeta: Array.isArray(parsed.importedMeta) ? parsed.importedMeta : [],
      trainingHistory: Array.isArray(parsed.trainingHistory)
        ? parsed.trainingHistory
        : DEFAULT_VH_STATE.trainingHistory,
      privacy: parsed.privacy ? {...DEFAULT_VH_STATE.privacy, ...parsed.privacy} : DEFAULT_VH_STATE.privacy,
    };
  } catch {
    return {...DEFAULT_VH_STATE};
  }
}

export function saveVocalHeroesState(state: VocalHeroesPersistedState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(VH_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearVocalHeroesPrivacyData(
  state: VocalHeroesPersistedState
): VocalHeroesPersistedState {
  return {
    ...state,
    recentlyPlayedIds: [],
    trainingHistory: [],
    bestAccuracyPct: 0,
    totalPracticeMinutes: 0,
  };
}
