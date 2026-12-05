import {analyzeAudioBufferTimeSlices, hzToNoteInfo} from './acoustics';

export interface TimedLyricLine {
  id: string;
  text: string;
  startSec: number;
  endSec: number;
}

export interface SongNoteBar {
  id: string;
  startSec: number;
  durationSec: number;
  midi: number;
  noteLabel: string;
  lyric: string;
  chordMidi?: number[];
}

export interface KaraokeSongSpec {
  id: string;
  title: string;
  artist: string;
  subtitle: string;
  bpm: number;
  durationSec: number;
  difficulty: 'Normal' | 'Hard' | 'Whistle';
  accentHex: string;
  isUploaded?: boolean;
  hasOriginalAudio?: boolean;
  hasInstrumentalAudio?: boolean;
  audioKey?: string;
  notes: SongNoteBar[];
  lyricsLines?: TimedLyricLine[];
}

export type PitchJudgement = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS' | 'IDLE';

export interface PitchMatchEvaluation {
  judgement: PitchJudgement;
  centsDiff: number;
  scoreDelta: number;
  accuracyPct: number;
}

export function midiToHz(midi: number, a4Ref = 440): number {
  return a4Ref * Math.pow(2, (midi - 69) / 12);
}

export function midiToLabel(midi: number): string {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const rounded = Math.round(midi);
  const note = names[((rounded % 12) + 12) % 12];
  const octave = Math.floor(rounded / 12) - 1;
  return `${note}${octave}`;
}

function buildTrackNotes(
  raw: {dur: number; midi: number; lyric: string; chord?: number[]}[]
): {notes: SongNoteBar[]; totalSec: number} {
  let cursor = 0.6;
  const notes: SongNoteBar[] = raw.map((item, idx) => {
    const bar: SongNoteBar = {
      id: `n_${idx}`,
      startSec: Math.round(cursor * 100) / 100,
      durationSec: item.dur,
      midi: item.midi,
      noteLabel: midiToLabel(item.midi),
      lyric: item.lyric,
      chordMidi: item.chord,
    };
    cursor += item.dur + 0.08;
    return bar;
  });
  return {notes, totalSec: Math.ceil(cursor + 1.0)};
}

const TRACK_1 = buildTrackNotes([
  {dur: 0.9, midi: 60, lyric: 'Ar-', chord: [48, 52, 55]},
  {dur: 0.7, midi: 64, lyric: 'cane'},
  {dur: 0.8, midi: 67, lyric: 'gate', chord: [55, 59, 62]},
  {dur: 1.0, midi: 72, lyric: 'o-pens'},
  {dur: 0.8, midi: 71, lyric: 'bright', chord: [53, 57, 60]},
  {dur: 0.8, midi: 69, lyric: 'star-'},
  {dur: 1.1, midi: 67, lyric: 'light', chord: [48, 52, 55]},
  {dur: 0.7, midi: 65, lyric: 'run'},
  {dur: 0.8, midi: 64, lyric: 'through', chord: [50, 53, 57]},
  {dur: 0.9, midi: 67, lyric: 'sky'},
  {dur: 1.3, midi: 72, lyric: 'crown!', chord: [48, 52, 55]},
  {dur: 0.8, midi: 74, lyric: 'Rise', chord: [55, 59, 62]},
  {dur: 0.9, midi: 76, lyric: 'high'},
  {dur: 1.4, midi: 72, lyric: 'free!', chord: [48, 52, 55]},
]);

const TRACK_2 = buildTrackNotes([
  {dur: 0.8, midi: 69, lyric: 'Cryo', chord: [57, 60, 64]},
  {dur: 0.8, midi: 72, lyric: 'wind'},
  {dur: 0.9, midi: 76, lyric: 'sing', chord: [53, 57, 60]},
  {dur: 1.1, midi: 81, lyric: 'clear'},
  {dur: 0.7, midi: 79, lyric: 'over', chord: [55, 59, 62]},
  {dur: 0.8, midi: 76, lyric: 'ruins'},
  {dur: 1.2, midi: 74, lyric: 'glow', chord: [50, 53, 57]},
  {dur: 0.8, midi: 76, lyric: 'blade'},
  {dur: 0.9, midi: 81, lyric: 'and'},
  {dur: 1.4, midi: 84, lyric: 'chime!', chord: [60, 64, 67]},
]);

const TRACK_3 = buildTrackNotes([
  {dur: 0.8, midi: 76, lyric: 'So-', chord: [60, 64, 67]},
  {dur: 0.8, midi: 79, lyric: 'pra-'},
  {dur: 1.0, midi: 84, lyric: 'no', chord: [65, 69, 72]},
  {dur: 1.1, midi: 88, lyric: 'sky'},
  {dur: 0.9, midi: 91, lyric: 'whis-', chord: [67, 71, 74]},
  {dur: 1.4, midi: 96, lyric: 'tle (C7!)', chord: [60, 64, 67]},
  {dur: 0.9, midi: 91, lyric: 'shines'},
  {dur: 1.2, midi: 84, lyric: 'pure!', chord: [60, 64, 67]},
]);

export const BUILTIN_KARAOKE_SONGS: KaraokeSongSpec[] = [
  {
    id: 'song_sanctum_anthem',
    title: 'Arcane Sanctum Anthem',
    artist: 'AURELIA × Ignis',
    subtitle: 'Melodic Mid-High Guide (C4–E5)',
    bpm: 116,
    durationSec: TRACK_1.totalSec,
    difficulty: 'Normal',
    accentHex: '#22D3EE',
    hasOriginalAudio: true,
    hasInstrumentalAudio: true,
    notes: TRACK_1.notes,
    lyricsLines: [
      {id: 'l1_1', text: 'Arcane gate opens bright', startSec: 0.5, endSec: 4.5},
      {id: 'l1_2', text: 'Starlight run through sky crown!', startSec: 4.5, endSec: 10.6},
      {id: 'l1_3', text: 'Rise high free across Sanctum!', startSec: 10.6, endSec: TRACK_1.totalSec},
    ],
  },
  {
    id: 'song_sky_bridge',
    title: 'Starlight Sky Bridge',
    artist: 'Lyris Bloom',
    subtitle: 'Singing Head-Voice & Mix (A4–C6)',
    bpm: 124,
    durationSec: TRACK_2.totalSec,
    difficulty: 'Hard',
    accentHex: '#F472B6',
    hasOriginalAudio: true,
    hasInstrumentalAudio: true,
    notes: TRACK_2.notes,
    lyricsLines: [
      {id: 'l2_1', text: 'Cryo wind sing clear over ruins', startSec: 0.5, endSec: 5.5},
      {id: 'l2_2', text: 'Glow blade and celestial chime!', startSec: 5.5, endSec: TRACK_2.totalSec},
    ],
  },
  {
    id: 'song_soprano_whistle',
    title: 'Celestial Whistle Ascension',
    artist: 'Realm 04: Voice Dimension',
    subtitle: 'Extreme Soprano & C7 Whistle Tape (E5–C7)',
    bpm: 112,
    durationSec: TRACK_3.totalSec,
    difficulty: 'Whistle',
    accentHex: '#FBBF24',
    hasOriginalAudio: true,
    hasInstrumentalAudio: true,
    notes: TRACK_3.notes,
    lyricsLines: [
      {id: 'l3_1', text: 'Soprano sky whistle (C7!)', startSec: 0.5, endSec: 6.2},
      {id: 'l3_2', text: 'High resonance shines pure!', startSec: 6.2, endSec: TRACK_3.totalSec},
    ],
  },
];

/**
 * Evaluates live pitch (in Hz) against an active target note bar on the Pitch Tape.
 */
export function evaluatePitchMatch(
  targetMidi: number,
  detectedHz: number | null,
  transposeSemitones = 0,
  a4Ref = 440
): PitchMatchEvaluation {
  if (!detectedHz || detectedHz <= 0) {
    return {judgement: 'IDLE', centsDiff: 0, scoreDelta: 0, accuracyPct: 0};
  }
  const shiftedTarget = targetMidi + transposeSemitones;
  const info = hzToNoteInfo(detectedHz, a4Ref);
  if (info.midi === null) {
    return {judgement: 'IDLE', centsDiff: 0, scoreDelta: 0, accuracyPct: 0};
  }
  const detectedExactMidi = 69 + 12 * Math.log2(detectedHz / a4Ref);
  // Octave-folded allowance? Keep exact pitch within +/- 1.5 octaves, penalize wrong octaves cleanly
  const rawCents = Math.round((detectedExactMidi - shiftedTarget) * 100);
  const absCents = Math.abs(rawCents);

  if (absCents <= 38) {
    return {judgement: 'PERFECT', centsDiff: rawCents, scoreDelta: 100, accuracyPct: 100};
  }
  if (absCents <= 85) {
    return {judgement: 'GREAT', centsDiff: rawCents, scoreDelta: 72, accuracyPct: 82};
  }
  if (absCents <= 165) {
    return {judgement: 'GOOD', centsDiff: rawCents, scoreDelta: 40, accuracyPct: 55};
  }
  return {judgement: 'MISS', centsDiff: rawCents, scoreDelta: 0, accuracyPct: 15};
}

/**
 * Extracts a scrolling Note Tape directly from an uploaded PCM AudioBuffer / Float32Array.
 */
export function extractNoteTapeFromSamples(
  samples: Float32Array,
  sampleRate: number,
  title: string,
  a4Ref = 440
): KaraokeSongSpec {
  const summary = analyzeAudioBufferTimeSlices(samples, sampleRate, {
    sourceName: title,
    windowSec: 0.25,
    maxWindows: 320,
    a4Ref,
    noiseGateDb: -52,
  });

  const merged: SongNoteBar[] = [];
  for (const frame of summary.frames) {
    if (frame.f0Hz === null || frame.noteInfo.midi === null || frame.confidence < 0.28) {
      continue;
    }
    const midi = Math.max(45, Math.min(98, frame.noteInfo.midi));
    const prev = merged[merged.length - 1];
    if (
      prev &&
      Math.abs(prev.midi - midi) <= 1 &&
      frame.timeSec <= prev.startSec + prev.durationSec + 0.32
    ) {
      prev.durationSec = Math.round((frame.timeSec + 0.25 - prev.startSec) * 100) / 100;
    } else {
      merged.push({
        id: `up_${merged.length}`,
        startSec: Math.round(frame.timeSec * 100) / 100,
        durationSec: 0.26,
        midi,
        noteLabel: midiToLabel(midi),
        lyric: midiToLabel(midi),
      });
    }
  }

  return {
    id: `uploaded_${Date.now()}`,
    title: title.replace(/\.[^.]+$/, ''),
    artist: 'Uploaded Karaoke Track',
    subtitle: `${merged.length} Note Tape Bars Extracted · ${Math.round(summary.durationSec)}s`,
    bpm: 120,
    durationSec: Math.max(4, Math.ceil(summary.durationSec)),
    difficulty: 'Hard',
    accentHex: '#A855F7',
    isUploaded: true,
    notes: merged,
  };
}
