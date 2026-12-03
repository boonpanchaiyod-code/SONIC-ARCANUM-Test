import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeAudioBufferTimeSlices, generateSyntheticTestBuffer} from './acoustics';
import {
  AutonomousBloomLab,
  DEFAULT_BLOOM_CONFIG,
  DEFAULT_VOCAL_PROFILE,
  extractAudioSeed,
} from './bloomLabEngine';

test('AutonomousBloomLab executes bounded cycles, parallel branches, and tracks BEST/POOL/PRUNED statuses', () => {
  const lab = new AutonomousBloomLab(DEFAULT_VOCAL_PROFILE, {
    maxCycles: 4,
    branchesPerCycle: 3,
    lookaheadHorizon: 2,
    minViableScore: 0.95,
  });

  const report = lab.runExperiment();
  assert.equal(report.executionSummary.cyclesExecuted, 4);
  assert.equal(report.cycles.length, 4);
  assert.ok(report.executionSummary.bestLookaheadScore > 0);
  assert.ok(report.executionSummary.bestVariantId !== null);

  for (const cycle of report.cycles) {
    assert.equal(cycle.allNodes.length, 3);
    assert.equal(cycle.allNodes[0].status, 'BEST');
    assert.ok(cycle.weightsSnapshot.noveltyBias >= 0.1 && cycle.weightsSnapshot.noveltyBias <= 0.9);
    assert.ok(cycle.weightsSnapshot.coherenceBias >= 0.1 && cycle.weightsSnapshot.coherenceBias <= 0.9);
  }
});

test('AutonomousBloomLab seeds branches from real TimeSliceSummary audio metrics', () => {
  const buf = generateSyntheticTestBuffer('whistle_sweep', 48000);
  const summary = analyzeAudioBufferTimeSlices(buf, 48000, {
    sourceName: 'Test Whistle Sweep',
    windowSec: 0.25,
    maxWindows: 24,
  });
  const seed = extractAudioSeed(summary);

  const lab = new AutonomousBloomLab(DEFAULT_VOCAL_PROFILE, DEFAULT_BLOOM_CONFIG, seed);
  const report = lab.runExperiment();

  assert.ok(report.audioSeed !== null);
  assert.equal(report.audioSeed?.sourceName, 'Test Whistle Sweep');
  assert.equal(report.cycles[0].allNodes[0].origin, 'Audio-Seeded');
  assert.equal(report.executionSummary.rollbackCount, 0);
  assert.ok(report.executionSummary.bestLookaheadScore > 0.7);
});

test('AutonomousBloomLab rolls back tuning weights if lookahead score drops beyond safety threshold', () => {
  const lab = new AutonomousBloomLab(DEFAULT_VOCAL_PROFILE, {
    maxCycles: 2,
    branchesPerCycle: 2,
    lookaheadHorizon: 2,
  });

  const step1 = lab.selfImproveStep(1, 0.95);
  assert.equal(step1.rolledBack, false);

  const step2 = lab.selfImproveStep(2, 0.50);
  assert.equal(step2.rolledBack, true);
  assert.match(step2.reason, /Rollback/);
});
