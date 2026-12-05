import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_PROGRESS} from './catalog';
import {evaluatePitchMatch, extractNoteTapeFromSamples} from '../audio/songTapeCatalog';
import {
  applyRunOutcome,
  buildRunSummary,
  buyOrEquipItem,
  claimMission,
  claimRunRewards,
  createRun,
  exploreRegionStep,
  performAutoUpgrade,
  skipCountdown,
  stepRun,
  toggleSkillInDeck,
  triggerAttack,
  triggerDash,
  triggerJump,
  triggerSkill,
  useItem,
} from './runnerEngine';

test('auto-run reaches boss arena and collects mystery skill boxes', () => {
  let s = createRun(DEFAULT_PROGRESS, 'RACE', false);
  for (let i = 0; i < 320; i++) {
    s = stepRun(s, 0.04, DEFAULT_PROGRESS);
    if (s.phase === 'BOSS_ARENA') break;
  }
  assert.equal(s.phase, 'BOSS_ARENA');
  assert.ok(s.skillBoxesCollected >= 1, 'Expected at least 1 mystery box collected');
});

test('countdown gate delays movement until finished or skipped', () => {
  let s = createRun(DEFAULT_PROGRESS, 'RACE', true);
  assert.ok(s.readyCountdownSec > 0);
  s = stepRun(s, 0.05, DEFAULT_PROGRESS);
  assert.equal(s.distanceProgress, 0);
  s = skipCountdown(s);
  assert.equal(s.readyCountdownSec, 0);
  s = stepRun(s, 0.05, DEFAULT_PROGRESS);
  assert.ok(s.distanceProgress > 0);
});

test('Cryo Crystal Cage freezes boss during arena combat', () => {
  let s = createRun(DEFAULT_PROGRESS, 'RACE', false);
  s = {...s, phase: 'BOSS_ARENA', activeSkillName: 'Cryo Crystal Cage', activeSkillRarity: 'A'};
  s = triggerSkill(s, DEFAULT_PROGRESS);
  assert.ok(s.bossFrozenSec >= 2.0, 'Expected bossFrozenSec >= 2.0');
  const frozenBefore = s.bossFrozenSec;
  s = stepRun(s, 0.05, DEFAULT_PROGRESS);
  assert.ok(s.bossFrozenSec < frozenBefore);
});

test('boss victory is reachable and rewards are idempotent on claim', () => {
  let s = createRun(DEFAULT_PROGRESS, 'RACE', false);
  s = {...s, phase: 'BOSS_ARENA', bossHp: 200};
  s = triggerAttack(s, DEFAULT_PROGRESS);
  s = triggerSkill(s, DEFAULT_PROGRESS);
  assert.equal(s.phase, 'VICTORY');
  const summary = buildRunSummary(s, DEFAULT_PROGRESS);
  assert.equal(summary.victory, true);
  assert.ok(summary.rewardGold > 0);

  const afterOutcome = applyRunOutcome(DEFAULT_PROGRESS, s, summary);
  assert.ok(afterOutcome.unlockedRegions.includes('R3'));
  const claimedOnce = claimRunRewards(afterOutcome, summary);
  const claimedTwice = claimRunRewards(claimedOnce, summary);
  assert.equal(claimedOnce.gold, claimedTwice.gold);
});

test('transient vocal spike does not trigger Resonance burst unless mic is sustained-locked', () => {
  const voiceProgress = {...DEFAULT_PROGRESS, micReactiveEnabled: true};
  let s = createRun(voiceProgress, 'TEAM', false);
  s = stepRun(s, 0.05, voiceProgress, {
    isMicActive: true,
    isSustainedLocked: false,
    measuredNoteLabel: 'C5',
    measuredHz: 523.25,
    measuredDbFs: -16,
    dbvtsCode: 'P-19',
  });
  assert.equal(s.resonanceCharge, 0);

  s = stepRun(s, 0.05, voiceProgress, {
    isMicActive: true,
    isSustainedLocked: true,
    measuredNoteLabel: 'C7',
    measuredHz: 2093,
    measuredDbFs: -12,
    dbvtsCode: 'W-15',
  });
  assert.ok(s.resonanceCharge > 0);
});

test('evasive jump, dash, elixir heal, shop purchase, deck cap, and mission claim work cleanly', () => {
  let s = createRun(DEFAULT_PROGRESS, 'RACE', false);
  s = triggerJump(s);
  assert.ok(s.playerJumpVy > 0);
  s = triggerDash(s, DEFAULT_PROGRESS);
  assert.ok(s.dashTimerSec > 0);
  s = {...s, playerHp: 400};
  s = useItem(s, DEFAULT_PROGRESS);
  assert.ok(s.playerHp > 400);

  const shopRes = buyOrEquipItem(DEFAULT_PROGRESS, 'wpn_solar_staff');
  assert.equal(shopRes.success, true);
  assert.equal(shopRes.progress.equippedWeaponId, 'wpn_solar_staff');

  const deckRes = toggleSkillInDeck(DEFAULT_PROGRESS, 'sk_lyris_star');
  assert.equal(deckRes.success, true);
  assert.ok(deckRes.progress.equippedSkillDeck.includes('sk_lyris_star'));

  const missionProgress = {...DEFAULT_PROGRESS, missionCounts: {m_first_run: 1}};
  const claimRes = claimMission(missionProgress, 'm_first_run');
  assert.equal(claimRes.success, true);
  assert.ok(claimRes.progress.gold > DEFAULT_PROGRESS.gold);
});

test('Auto-Infinity pushes to Wave 2 instead of ending when boss defeated', () => {
  let s = createRun(DEFAULT_PROGRESS, 'SURVIVAL', false, true);
  s = {...s, phase: 'BOSS_ARENA', bossHp: 80};
  s = triggerSkill(s, DEFAULT_PROGRESS);
  assert.equal(s.phase, 'BOSS_ARENA');
  assert.equal(s.infinityWave, 2);
  assert.ok(s.waveGoldEarned > 0);
  assert.ok(s.bossHp > 80);
});

test('performAutoUpgrade forges/upgrades/trains when Gold permits', () => {
  const rich = {...DEFAULT_PROGRESS, gold: 2000};
  const r1 = performAutoUpgrade(rich);
  assert.equal(r1.success, true);
  assert.ok(r1.progress.gold < rich.gold);
  assert.equal(r1.progress.totalAutoUpgrades, 1);
});

test('exploreRegionStep advances region survey percentage and grants rewards', () => {
  const res = exploreRegionStep(DEFAULT_PROGRESS, 'R2', 123456);
  assert.ok(res.discovery.rewardGold > 0);
  assert.ok(res.progress.explorationProgress.R2 > DEFAULT_PROGRESS.explorationProgress.R2);
  assert.equal(res.progress.totalDiscoveries, 1);
});

test('Karaoke Note Tape pitch match & uploaded sample extraction classify notes accurately', () => {
  const perfect = evaluatePitchMatch(69, 440, 0, 440);
  assert.equal(perfect.judgement, 'PERFECT');

  // Synthesize pure C5 (523.25 Hz) sine wave for 1.5s and extract tape bars
  const sr = 16000;
  const buf = new Float32Array(sr * 1.5);
  for (let i = 0; i < buf.length; i++) {
    buf[i] = 0.4 * Math.sin((2 * Math.PI * 523.25 * i) / sr);
  }
  const spec = extractNoteTapeFromSamples(buf, sr, 'test_c5.wav', 440);
  assert.ok(spec.notes.length >= 1);
  assert.equal(spec.notes[0].noteLabel, 'C5');
});
