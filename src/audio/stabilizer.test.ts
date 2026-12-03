import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkTransientCrestAndSubBass,
  estimatePitchYIN,
} from './acoustics';
import {
  extractSpectralHarmonicLayers,
  MultiSpeedTracker,
  PitchStabilizer,
  SustainedNoteLocker,
} from './stabilizer';

function createHarmonicTone(
  freqHz: number,
  sampleRate: number,
  length: number
): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const p = (2 * Math.PI * freqHz * i) / sampleRate;
    // Fundamental + 2nd + 3rd harmonic (tests octave-error immunity)
    out[i] = 0.35 * Math.sin(p) + 0.16 * Math.sin(p * 2) + 0.08 * Math.sin(p * 3);
  }
  return out;
}

test('estimatePitchYIN accurately tracks harmonic-rich tones from A2 to C8 without octave errors', () => {
  const sr = 48000;
  const targets = [110.0, 440.0, 1046.5, 2093.0, 4186.01];
  for (const target of targets) {
    const buf = createHarmonicTone(target, sr, 4096);
    const res = estimatePitchYIN(buf, sr, 45, 12000, 0.16);
    assert.ok(res.f0Hz !== null, `Expected detection for ${target} Hz`);
    const relErr = Math.abs((res.f0Hz ?? 0) - target) / target;
    assert.ok(relErr < 0.006, `Expected <0.6% error for ${target} Hz, got ${res.f0Hz}`);
    assert.ok(res.confidence > 0.8);
  }
});

test('checkTransientCrestAndSubBass rejects sharp clicks/snaps and accepts steady vocal tones', () => {
  const clickBuf = new Float32Array(4096).fill(0.002);
  // Sharp impulse spike (high crest factor > 6.5)
  for (let i = 100; i < 120; i++) {
    clickBuf[i] = 0.9 * Math.exp(-(i - 100) / 4);
  }
  const clickCheck = checkTransientCrestAndSubBass(clickBuf, 1);
  assert.equal(clickCheck.accepted, false);
  assert.ok(clickCheck.crestFactor > 6.5);

  const steadyBuf = createHarmonicTone(1046.5, 48000, 4096);
  const steadyCheck = checkTransientCrestAndSubBass(steadyBuf, 1);
  assert.equal(steadyCheck.accepted, true);
});

test('PitchStabilizer damps jittery phone mic spikes and suppresses micro-shimmer', () => {
  const stabilizer = new PitchStabilizer();
  const jitteryInputs = [2093, 2140, 2088, 2095, 2290, 2091, 2094, 2092];
  let out: number | null = null;
  jitteryInputs.forEach((hz, idx) => {
    out = stabilizer.push(hz, idx * 50, {smoothingMs: 160, deadbandCents: 6});
  });
  assert.ok(out !== null);
  assert.ok(Math.abs((out ?? 0) - 2093) < 12, `Expected stabilized ~2093 Hz, got ${out}`);

  // Micro-shimmer within 4 cents should stay locked to exact smoothed value
  const steadyNext = stabilizer.push(2095.5, 450, {smoothingMs: 160, deadbandCents: 6});
  assert.equal(steadyNext, out);
});

test('SustainedNoteLocker ignores short sounds and auto-holds only long sustained notes', () => {
  const locker = new SustainedNoteLocker();
  const opts = {
    sustainedOnlyMode: true,
    sustainThresholdMs: 450,
    a4Ref: 440,
    whistlePurity: 92,
  };

  // 1) Brief 150ms burst should NOT lock
  locker.update(1046.5, 100, opts);
  const acquiring = locker.update(1047.0, 250, opts);
  assert.equal(acquiring.status, 'acquiring');
  assert.equal(acquiring.lockedHz, null);

  // Drop to silence past grace gap -> rejected as brief sound
  const afterShortDrop = locker.update(null, 500, opts);
  assert.equal(afterShortDrop.status, 'rejected_transient');
  assert.equal(afterShortDrop.lockedHz, null);
  assert.equal(afterShortDrop.history.length, 0);

  // 2) Sustained C7 (2093 Hz) held from t=1000ms to t=1550ms (>= 450ms)
  locker.update(2093.0, 1000, opts);
  locker.update(2092.5, 1200, opts);
  locker.update(2093.5, 1400, opts);
  const locked = locker.update(2093.0, 1550, opts);
  assert.equal(locked.status, 'locked_active');
  assert.equal(locked.lockedNoteInfo.label, 'C7');
  assert.ok(Math.abs((locked.lockedHz ?? 0) - 2093.0) < 2);
  assert.equal(locked.history.length, 1);

  // 3) Silence after lock -> auto-holds locked C7 cleanly
  const holding = locker.update(null, 2200, opts);
  assert.equal(holding.status, 'holding_locked');
  assert.equal(holding.lockedNoteInfo.label, 'C7');
  assert.ok(Math.abs((holding.lockedHz ?? 0) - 2093.0) < 2);

  // 4) Short interference burst (< 450ms) must NOT overwrite held C7
  locker.update(587.3, 2500, opts);
  const briefSpike = locker.update(null, 2750, opts);
  assert.equal(briefSpike.status, 'holding_locked');
  assert.equal(briefSpike.lockedNoteInfo.label, 'C7');

  // 5) New sustained note E7 (2637 Hz) >= 450ms replaces lock cleanly
  locker.update(2637.0, 3000, opts);
  locker.update(2636.5, 3250, opts);
  const nextLocked = locker.update(2637.5, 3550, opts);
  assert.equal(nextLocked.status, 'locked_active');
  assert.equal(nextLocked.lockedNoteInfo.label, 'E7');
  assert.equal(nextLocked.history.length, 2);

  locker.clearHold();
  const cleared = locker.snapshot(true, 440);
  assert.equal(cleared.lockedHz, null);
  assert.equal(cleared.status, 'idle');
});

test('MultiSpeedTracker separates fast spike response from medium/slow stabilized values', () => {
  const tracker = new MultiSpeedTracker();
  // Steady 1046.5 Hz (C6) for 300ms
  for (let t = 0; t <= 280; t += 40) {
    tracker.push(1046.5, t, 440);
  }
  // Brief single spike to 2093 Hz (C7)
  const snap = tracker.push(2093.0, 310, 440);
  assert.equal(snap.fastHz, 2093);
  assert.equal(snap.fastLabel, 'C7');
  assert.ok(Math.abs((snap.midHz ?? 0) - 1046.5) < 5, `Mid should stay near C6, got ${snap.midHz}`);
  assert.ok(Math.abs((snap.slowHz ?? 0) - 1046.5) < 5, `Slow should stay near C6, got ${snap.slowHz}`);
});

test('extractSpectralHarmonicLayers identifies top distinct peaks up to 94 kHz', () => {
  const spectrum = new Float32Array(256).fill(-90);
  // Log-spaced 16 -> 94000 Hz: place peaks at ~2093 Hz and ~4186 Hz
  const minLog = Math.log10(16);
  const maxLog = Math.log10(94000);
  const idxFor = (hz: number) =>
    Math.round(((Math.log10(hz) - minLog) / (maxLog - minLog)) * 255);

  const i1 = idxFor(2093);
  const i2 = idxFor(4186);
  const i3 = idxFor(6279);
  spectrum[i1] = -14;
  spectrum[i2] = -24;
  spectrum[i3] = -36;

  const layers = extractSpectralHarmonicLayers(spectrum, 96000, -70, 440, 4, true);
  assert.equal(layers.length, 3);
  assert.equal(layers[0].rank, 1);
  assert.ok(Math.abs(layers[0].hz - 2093) < 160);
  assert.equal(layers[0].relPct, 100);
  assert.ok(layers[1].db < layers[0].db);
});
