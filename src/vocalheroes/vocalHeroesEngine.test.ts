import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_UPLOAD_BYTES,
  VocalRangeTracker,
  clearVocalHeroesPrivacyData,
  DEFAULT_VH_STATE,
  evaluateTrainingPitch,
  updateVocalRangeTracker,
  validateAudioUploadFile,
} from './vocalHeroesEngine';

test('validateAudioUploadFile accepts MP3 and WAV <= 100MB and rejects unsupported or oversized files', () => {
  const mp3Ok = validateAudioUploadFile({
    name: 'starlight_cover.mp3',
    type: 'audio/mpeg',
    sizeBytes: 4_500_000,
  });
  assert.equal(mp3Ok.valid, true);
  assert.equal(mp3Ok.format, 'MP3');

  const wavOk = validateAudioUploadFile({
    name: 'vocal_stem.WAV',
    type: 'audio/wav',
    sizeBytes: MAX_UPLOAD_BYTES,
  });
  assert.equal(wavOk.valid, true);
  assert.equal(wavOk.format, 'WAV');

  const overLimit = validateAudioUploadFile({
    name: 'huge_track.mp3',
    type: 'audio/mpeg',
    sizeBytes: MAX_UPLOAD_BYTES + 1,
  });
  assert.equal(overLimit.valid, false);
  assert.match(overLimit.errorMessage ?? '', /100 MB/);

  const badExt = validateAudioUploadFile({
    name: 'notes.txt',
    type: 'text/plain',
    sizeBytes: 1024,
  });
  assert.equal(badExt.valid, false);
  assert.equal(badExt.format, 'UNSUPPORTED');

  const emptyFile = validateAudioUploadFile({
    name: 'empty.wav',
    type: 'audio/wav',
    sizeBytes: 0,
  });
  assert.equal(emptyFile.valid, false);
});

test('evaluateTrainingPitch measures exact cents deviation and inTune accuracy', () => {
  const exactA4 = evaluateTrainingPitch(69, 440, 35, 440);
  assert.equal(exactA4.inTune, true);
  assert.equal(exactA4.centsDiff, 0);
  assert.equal(exactA4.accuracyPct, 100);

  const sharp = evaluateTrainingPitch(69, 466.16, 35, 440); // A#4 = +100 cents
  assert.equal(sharp.inTune, false);
  assert.ok(Math.abs(sharp.centsDiff - 100) <= 2);
});

test('updateVocalRangeTracker expands min and max vocal notes safely', () => {
  let tracker: VocalRangeTracker = {minHz: null, maxHz: null, minLabel: '—', maxLabel: '—'};
  tracker = updateVocalRangeTracker(tracker, 220); // A3
  tracker = updateVocalRangeTracker(tracker, 1046.5); // C6
  assert.equal(tracker.minLabel, 'A3');
  assert.equal(tracker.maxLabel, 'C6');
});

test('clearVocalHeroesPrivacyData wipes practice history and recent plays while keeping settings', () => {
  const cleared = clearVocalHeroesPrivacyData(DEFAULT_VH_STATE);
  assert.equal(cleared.recentlyPlayedIds.length, 0);
  assert.equal(cleared.trainingHistory.length, 0);
  assert.equal(cleared.bestAccuracyPct, 0);
});
