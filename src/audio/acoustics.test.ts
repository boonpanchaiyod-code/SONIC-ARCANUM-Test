import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeAudioBufferTimeSlices,
  buildChromaticMatrix,
  classifyVocalRegister,
  estimatePitchAutocorr,
  generateSyntheticTestBuffer,
  hzToNoteInfo,
  mapDbvtsForm,
  noteOctaveToHz,
  parseWavBuffer,
} from './acoustics';
import {
  AutoCalibrationEngine,
  predictLookaheadStability,
} from './calibrationEngine';

function createSineSamples(freqHz: number, sampleRate: number, length: number, amp = 0.4): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = Math.sin((2 * Math.PI * freqHz * i) / sampleRate) * amp;
  }
  return out;
}

test('hzToNoteInfo maps Octave 0 through 94,000 Hz accurately for all notes C to B', () => {
  const c0 = hzToNoteInfo(16.3516, 440);
  assert.equal(c0.note, 'C');
  assert.equal(c0.octave, 0);
  assert.equal(Math.abs(c0.cents) <= 1, true);
  assert.equal(c0.withinCap, true);

  const a4 = hzToNoteInfo(440, 440);
  assert.equal(a4.label, 'A4');
  assert.equal(a4.cents, 0);

  const c7 = hzToNoteInfo(2093.005, 440);
  assert.equal(c7.label, 'C7');
  assert.equal(Math.abs(c7.cents) <= 1, true);

  const f12 = hzToNoteInfo(89402.27, 440);
  assert.equal(f12.note, 'F');
  assert.equal(f12.octave, 12);
  assert.equal(f12.withinCap, true);

  const aboveCap = hzToNoteInfo(95000, 440);
  assert.equal(aboveCap.withinCap, false);
});

test('buildChromaticMatrix covers 13 octaves (0..12) and all 12 notes C..B', () => {
  const matrix = buildChromaticMatrix(440, 94000);
  assert.equal(matrix.length, 13);
  assert.equal(matrix[0].length, 12);
  assert.equal(matrix[0][0].label, 'C0');
  assert.equal(matrix[0][11].label, 'B0');
  assert.equal(matrix[12][0].label, 'C12');
  assert.equal(matrix[12][5].withinCap, true); // F12 ~ 89,402 Hz <= 94,000 Hz
  assert.equal(matrix[12][6].withinCap, false); // F#12 ~ 94,718 Hz > 94,000 Hz
  assert.ok(Math.abs(noteOctaveToHz('A', 4, 440) - 440) < 0.001);
});

test('estimatePitchAutocorr recovers Octave 1, Mid, and Whistle C7 frequencies accurately', () => {
  const sr = 48000;
  const c2 = createSineSamples(65.41, sr, 4096);
  const resC2 = estimatePitchAutocorr(c2, sr, 16, 12000);
  assert.ok(resC2.f0Hz !== null);
  assert.ok(Math.abs((resC2.f0Hz ?? 0) - 65.41) < 1.0);

  const c6 = createSineSamples(1046.5, sr, 4096);
  const resC6 = estimatePitchAutocorr(c6, sr, 16, 12000);
  assert.ok(resC6.f0Hz !== null);
  assert.ok(Math.abs((resC6.f0Hz ?? 0) - 1046.5) < 5.0);

  const c7 = createSineSamples(2093.0, sr, 4096);
  const resC7 = estimatePitchAutocorr(c7, sr, 16, 12000);
  assert.ok(resC7.f0Hz !== null);
  assert.ok(Math.abs((resC7.f0Hz ?? 0) - 2093.0) < 12.0);
});

test('classifyVocalRegister and mapDbvtsForm distinguish whistle and ultrasonic bands', () => {
  assert.equal(classifyVocalRegister(32.7).id, 'sub_bass');
  assert.equal(classifyVocalRegister(2093).id, 'whistle');
  assert.equal(classifyVocalRegister(5000).id, 'extreme_whistle');
  assert.equal(classifyVocalRegister(64000).id, 'ultrasonic');

  assert.equal(mapDbvtsForm(2093, -24, 92).code, 'W-15');
  assert.equal(mapDbvtsForm(4800, -16, 88).code, 'A-XII');
});

test('parseWavBuffer decodes a 16-bit PCM WAV buffer cleanly', () => {
  const sr = 44100;
  const numSamples = 1024;
  const buf = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buf);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);
  for (let i = 0; i < numSamples; i++) {
    const val = Math.sin((2 * Math.PI * 1046.5 * i) / sr) * 0.5;
    view.setInt16(44 + i * 2, Math.round(val * 32767), true);
  }

  const parsed = parseWavBuffer(buf);
  assert.equal(parsed.sampleRate, 44100);
  assert.equal(parsed.channels, 1);
  assert.equal(parsed.samples.length, numSamples);
});

test('analyzeAudioBufferTimeSlices processes synthetic whistle sweep and outputs DBVTS summary', () => {
  const sr = 48000;
  const samples = generateSyntheticTestBuffer('whistle_sweep', sr);
  const summary = analyzeAudioBufferTimeSlices(samples, sr, {
    sourceName: 'Test Whistle Sweep',
    windowSec: 0.25,
    maxWindows: 20,
  });

  assert.equal(summary.windowsTested, 12);
  assert.ok(summary.voicedFrames >= 10);
  assert.ok((summary.minF0Hz ?? 0) >= 1040 && (summary.minF0Hz ?? 0) <= 1250);
  assert.ok((summary.maxF0Hz ?? 0) > 2500 && (summary.maxF0Hz ?? 0) < 3500);
  assert.ok(summary.maxWhistlePurity >= 80);
  assert.equal(summary.dominantForm.code, 'W-15');
});

test('AutoCalibrationEngine bounds updates and rolls back on sudden stability collapse', () => {
  const engine = new AutoCalibrationEngine();
  const sr = 48000;
  const cleanSummary = analyzeAudioBufferTimeSlices(
    createSineSamples(2093, sr, sr),
    sr,
    {windowSec: 0.25}
  );
  const c1 = engine.step(cleanSummary.frames, -65);
  assert.equal(c1.rolledBack, false);
  assert.ok(c1.stabilityScore > 0.7);

  // Inject noisy/clipping silence frames to force stability drop
  const degradedFrames = cleanSummary.frames.map((f) => ({
    ...f,
    db: -2,
    confidence: 0.1,
    safetyFlag: 'CLIP_WARNING' as const,
  }));
  const c2 = engine.step(degradedFrames, -65);
  assert.equal(c2.rolledBack, true);

  const lookahead = predictLookaheadStability(cleanSummary.frames, 4);
  assert.equal(lookahead.whistleBreakRisk, 'LOW');
  assert.ok(lookahead.projectedScore > 0.5);
});
