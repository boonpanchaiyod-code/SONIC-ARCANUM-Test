import {
  DEFAULT_PROGRESS,
  GEAR_ITEMS,
  HEROES,
  HERO_CLASSES,
  MISSIONS,
  SKILLS,
  SKILL_RARITIES,
  UNIVERSE_TIERS,
  findHero,
  findItem,
  findRegion,
  findSkill,
} from './catalog';
import {
  ActionResult,
  BossActionPhase,
  ExplorationDiscovery,
  FloatingNumber,
  GameMode,
  HeroClassId,
  PlayerProgress,
  RunPhase,
  RunSimulationState,
  RunSummary,
  SkillRarityGrade,
  UniverseTierId,
  VoiceLinkSnapshot,
} from './types';

let nextFxId = 1;
const STORAGE_KEY = 'sonic_arcanum_runner_progress_v2';
const MAX_SKILL_DECK = 5;

export const EMPTY_VOICE_LINK: VoiceLinkSnapshot = {
  isMicActive: false,
  isSustainedLocked: false,
  measuredNoteLabel: '—',
  measuredHz: 0,
  measuredDbFs: -96,
  dbvtsCode: 'P-01',
};

export function loadStoredProgress(): PlayerProgress {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {...DEFAULT_PROGRESS};
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {...DEFAULT_PROGRESS};
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      unlockedRegions: Array.isArray(parsed.unlockedRegions)
        ? parsed.unlockedRegions
        : DEFAULT_PROGRESS.unlockedRegions,
      ownedItemIds: Array.isArray(parsed.ownedItemIds)
        ? parsed.ownedItemIds
        : DEFAULT_PROGRESS.ownedItemIds,
      equippedSkillDeck:
        Array.isArray(parsed.equippedSkillDeck) && parsed.equippedSkillDeck.length > 0
          ? parsed.equippedSkillDeck
          : DEFAULT_PROGRESS.equippedSkillDeck,
      skillLevels: parsed.skillLevels ?? DEFAULT_PROGRESS.skillLevels,
      missionCounts: parsed.missionCounts ?? DEFAULT_PROGRESS.missionCounts,
      claimedMissions: Array.isArray(parsed.claimedMissions)
        ? parsed.claimedMissions
        : DEFAULT_PROGRESS.claimedMissions,
      explorationProgress:
        parsed.explorationProgress ?? DEFAULT_PROGRESS.explorationProgress,
      explorationDiscoveries: Array.isArray(parsed.explorationDiscoveries)
        ? parsed.explorationDiscoveries
        : [],
    };
  } catch {
    return {...DEFAULT_PROGRESS};
  }
}

export function saveStoredProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore private mode quota errors
  }
}

export function clearStoredProgress(): PlayerProgress {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  return {...DEFAULT_PROGRESS};
}

export function createRun(
  progress: PlayerProgress,
  modeOverride?: GameMode,
  withCountdown = true,
  infinityOverride?: boolean
): RunSimulationState {
  const mode = modeOverride ?? progress.selectedMode;
  const autoInfinity = infinityOverride ?? progress.autoInfinityEnabled;
  const region = findRegion(progress.selectedRegionId);
  const hero = findHero(progress.selectedHeroId);
  const cls = HERO_CLASSES[progress.selectedClass];
  const universe = UNIVERSE_TIERS[progress.selectedUniverse];
  const weapon = findItem(progress.equippedWeaponId);
  const armor = findItem(progress.equippedArmorId);
  const relic = findItem(progress.equippedRelicId);

  const exploreBonusPct = (progress.explorationProgress[region.id] ?? 0) * 0.25;
  const maxHp = Math.round(
    (hero.baseHp +
      cls.bonusHp +
      (weapon?.hpBonus ?? 0) +
      (armor?.hpBonus ?? 0) +
      (relic?.hpBonus ?? 0) +
      (progress.level - 1) * 35) *
      (1 + exploreBonusPct / 200)
  );

  const scale = universe.enemyScale * (mode === 'RAID' ? 1.35 : 1.0);
  const bossHp = Math.round(region.bossMaxHp * scale);

  const partyRanks = HEROES.map((member, idx) => ({
    heroId: member.id,
    name: member.name.split(' ')[0].toUpperCase(),
    progress: member.id === hero.id ? 0.04 : 0.03 - idx * 0.004,
    rank: idx + 1,
    accentHex: member.accentHex,
  }));

  const obstacles = [
    {id: 1, xNorm: 0.2, lane: 0, type: 'Void Rift', active: true},
    {id: 2, xNorm: 0.34, lane: -1, type: 'Amethyst Spike', active: true},
    {id: 3, xNorm: 0.48, lane: 1, type: 'Rune Barrier', active: true},
  ];
  const skillBoxes = [
    {id: 1, xNorm: 0.14, lane: 0, active: true},
    {id: 2, xNorm: 0.39, lane: 0, active: true},
  ];

  const initialSkill =
    SKILLS.find((s) => progress.equippedSkillDeck.includes(s.id)) ?? findSkill('sk_ignis_burst');

  return {
    mode,
    region,
    hero,
    phase: 'CORRIDOR',
    readyCountdownSec: withCountdown ? 1.8 : 0,
    elapsedSec: 0,
    autoRun: progress.autoRunDefault,
    autoInfinity,
    infinityWave: 1,
    waveGoldEarned: 0,
    waveGemsEarned: 0,
    autoCombosTriggered: 0,
    playerLane: 0,
    playerJumpY: 0,
    playerJumpVy: 0,
    dashTimerSec: 0,
    dashCooldownSec: 0,
    attackCooldownSec: 0,
    skillCooldownSec: 0,
    shieldTimerSec: 0,
    slashFxTimerSec: 0,
    playerHp: maxHp,
    playerMaxHp: maxHp,
    potionsRemaining: progress.potionCount,
    distanceProgress: 0,
    bossHp,
    bossMaxHp: bossHp,
    bossPhase: 'IDLE',
    bossPhaseTimerSec: 1.8,
    bossFrozenSec: 0,
    bossOrbX: 1.0,
    bossOrbActive: false,
    resonanceCharge: 0,
    overdriveTimerSec: 0,
    styleScore: 0,
    comboCount: 0,
    maxCombo: 0,
    comboResetTimerSec: 0,
    hitsLanded: 0,
    shockwavesDodged: 0,
    voiceLocksTriggered: 0,
    skillBoxesCollected: 0,
    activeSkillName: initialSkill.name,
    activeSkillRarity: initialSkill.rarity,
    skillRevealTimerSec: 0,
    survivalWave: 1,
    partyRanks,
    obstacles,
    skillBoxes,
    floatingNumbers: [],
    combatLog: withCountdown
      ? `READY? Prepare for ${region.name}!`
      : autoInfinity
      ? `∞ Auto-Infinity Push engaged in ${region.name}!`
      : `Sprint through ${region.name}!`,
    paused: false,
  };
}

export function skipCountdown(state: RunSimulationState): RunSimulationState {
  return {
    ...state,
    readyCountdownSec: 0,
    combatLog: `GO! Sprint through ${state.region.name}!`,
  };
}

export function togglePause(state: RunSimulationState): RunSimulationState {
  if (state.phase === 'VICTORY' || state.phase === 'DEFEAT') return state;
  return {...state, paused: !state.paused};
}

export function toggleAutoRun(state: RunSimulationState): RunSimulationState {
  return {...state, autoRun: !state.autoRun};
}

export function toggleAutoInfinity(state: RunSimulationState): RunSimulationState {
  const next = !state.autoInfinity;
  return {
    ...state,
    autoInfinity: next,
    combatLog: next
      ? `∞ Auto-Infinity PUSH Active (Wave ${state.infinityWave})`
      : 'Standard Clear Mode active',
  };
}

export function cashOutInfinityRun(state: RunSimulationState): RunSimulationState {
  if (state.phase === 'DEFEAT') return state;
  return {
    ...state,
    phase: 'VICTORY',
    combatLog: `∞ Cashed out at Wave ${state.infinityWave}!`,
  };
}

export function steerLane(state: RunSimulationState, delta: number): RunSimulationState {
  if (state.paused) return state;
  const clamped = Math.max(-1, Math.min(1, state.playerLane + delta));
  return {...state, playerLane: clamped};
}

export function triggerJump(state: RunSimulationState): RunSimulationState {
  if (
    state.paused ||
    state.playerJumpY > 0.02 ||
    state.phase === 'VICTORY' ||
    state.phase === 'DEFEAT'
  ) {
    return state;
  }
  return {
    ...state,
    playerJumpVy: 3.6,
    styleScore: state.styleScore + 5,
    combatLog: 'Vaulted cleanly!',
  };
}

export function triggerDash(
  state: RunSimulationState,
  progress: PlayerProgress
): RunSimulationState {
  if (
    state.paused ||
    state.dashCooldownSec > 0 ||
    state.phase === 'VICTORY' ||
    state.phase === 'DEFEAT'
  ) {
    return state;
  }
  const cd = 1.6 * HERO_CLASSES[progress.selectedClass].dashCooldownFactor;
  const bonusProgress = state.phase === 'CORRIDOR' ? 0.045 : 0;
  return {
    ...state,
    dashTimerSec: 0.45,
    dashCooldownSec: cd,
    distanceProgress: Math.min(1, state.distanceProgress + bonusProgress),
    styleScore: state.styleScore + 12,
    combatLog: 'Arcane Dash (i-frames active)',
  };
}

function computeAttackDamage(
  progress: PlayerProgress,
  state: RunSimulationState,
  multiplier: number
): number {
  const weaponAtk = findItem(progress.equippedWeaponId)?.atkBonus ?? 0;
  const armorAtk = findItem(progress.equippedArmorId)?.atkBonus ?? 0;
  const relicAtk = findItem(progress.equippedRelicId)?.atkBonus ?? 0;
  const exploreAtkMul = 1 + ((progress.explorationProgress[state.region.id] ?? 0) * 0.002);
  const base =
    (state.hero.baseAtk +
      HERO_CLASSES[progress.selectedClass].bonusAtk +
      weaponAtk +
      armorAtk +
      relicAtk +
      (progress.level - 1) * 7) *
    exploreAtkMul;
  const dashBoost = state.dashTimerSec > 0 && state.hero.id === 'ignis' ? 1.15 : 1.0;
  const overdriveBoost = state.overdriveTimerSec > 0 ? 1.35 : 1.0;
  return Math.round(base * multiplier * dashBoost * overdriveBoost);
}

function advanceBossDefeat(state: RunSimulationState, progress: PlayerProgress): RunSimulationState {
  if (!state.autoInfinity) {
    return {...state, phase: 'VICTORY'};
  }
  const nextWave = state.infinityWave + 1;
  const nextBossMaxHp = Math.round(state.region.bossMaxHp * (1 + (nextWave - 1) * 0.28) * UNIVERSE_TIERS[progress.selectedUniverse].enemyScale);
  const goldBonus = Math.round(state.region.rewardGold * (0.45 + nextWave * 0.08));
  const gemBonus = 4 + Math.min(12, nextWave);
  const fx: FloatingNumber = {
    id: nextFxId++,
    text: `∞ WAVE ${nextWave} +${goldBonus}G!`,
    xNorm: 0.5,
    yNorm: 0.22,
    isCrit: true,
    ttlSec: 1.25,
  };
  return {
    ...state,
    infinityWave: nextWave,
    survivalWave: nextWave,
    waveGoldEarned: state.waveGoldEarned + goldBonus,
    waveGemsEarned: state.waveGemsEarned + gemBonus,
    bossHp: nextBossMaxHp,
    bossMaxHp: nextBossMaxHp,
    bossPhase: 'IDLE',
    bossPhaseTimerSec: 1.4,
    bossFrozenSec: 0,
    bossOrbActive: false,
    playerHp: Math.min(state.playerMaxHp, state.playerHp + Math.round(state.playerMaxHp * 0.28)),
    styleScore: state.styleScore + 120 * nextWave,
    floatingNumbers: [...state.floatingNumbers, fx].slice(-6),
    combatLog: `∞ Wave ${state.infinityWave} cleared! Pushing Wave ${nextWave}...`,
  };
}

export function triggerAttack(
  state: RunSimulationState,
  progress: PlayerProgress
): RunSimulationState {
  if (
    state.paused ||
    state.attackCooldownSec > 0 ||
    state.phase === 'VICTORY' ||
    state.phase === 'DEFEAT'
  ) {
    return state;
  }
  const dmg = computeAttackDamage(progress, state, 1.0);
  const isCrit = state.dashTimerSec > 0 || state.overdriveTimerSec > 0;
  const nextBossHp =
    state.phase === 'BOSS_ARENA' ? Math.max(0, state.bossHp - dmg) : state.bossHp;
  const fx: FloatingNumber = {
    id: nextFxId++,
    text: isCrit ? `${dmg}!` : `${dmg}`,
    xNorm: 0.56,
    yNorm: 0.34,
    isCrit,
    ttlSec: 0.75,
  };
  const nextCombo = state.comboCount + 1;

  const updated: RunSimulationState = {
    ...state,
    attackCooldownSec: 0.36,
    slashFxTimerSec: 0.25,
    bossHp: nextBossHp,
    comboCount: nextCombo,
    maxCombo: Math.max(state.maxCombo, nextCombo),
    comboResetTimerSec: 3.2,
    hitsLanded: state.hitsLanded + (state.phase === 'BOSS_ARENA' ? 1 : 0),
    styleScore: state.styleScore + (state.phase === 'BOSS_ARENA' ? 18 : 6),
    floatingNumbers: [...state.floatingNumbers, fx].slice(-6),
    combatLog:
      state.phase === 'BOSS_ARENA'
        ? `Slash dealt ${dmg} damage!`
        : `Runic slash (+${dmg} force)`,
  };

  if (nextBossHp <= 0 && state.phase === 'BOSS_ARENA') {
    return advanceBossDefeat(updated, progress);
  }
  return updated;
}

export function triggerSkill(
  state: RunSimulationState,
  progress: PlayerProgress
): RunSimulationState {
  if (
    state.paused ||
    state.skillCooldownSec > 0 ||
    state.phase === 'VICTORY' ||
    state.phase === 'DEFEAT'
  ) {
    return state;
  }
  const rarityMul = SKILL_RARITIES[state.activeSkillRarity].powerMultiplier;
  const dmg = computeAttackDamage(progress, state, 1.45 * rarityMul);
  const healAmt = progress.selectedHeroId === 'aurelia' || state.mode === 'TEAM' ? 120 : 0;
  const nextHp = Math.min(state.playerMaxHp, state.playerHp + healAmt);
  const isFreeze = state.activeSkillName.toLowerCase().includes('cryo');
  const nextFrozenSec = isFreeze && state.phase === 'BOSS_ARENA' ? 2.4 : state.bossFrozenSec;
  const nextBossHp =
    state.phase === 'BOSS_ARENA' ? Math.max(0, state.bossHp - dmg) : state.bossHp;
  const fxText = isFreeze ? `FROZEN! ${dmg}` : `[${state.activeSkillRarity}] ${dmg}!`;
  const fx: FloatingNumber = {
    id: nextFxId++,
    text: fxText,
    xNorm: 0.54,
    yNorm: 0.27,
    isCrit: true,
    ttlSec: 0.95,
  };
  const nextCombo = state.comboCount + 2;

  const updated: RunSimulationState = {
    ...state,
    skillCooldownSec: 3.2,
    slashFxTimerSec: 0.42,
    shieldTimerSec: Math.max(state.shieldTimerSec, 2.0),
    bossFrozenSec: nextFrozenSec,
    playerHp: nextHp,
    bossHp: nextBossHp,
    comboCount: nextCombo,
    maxCombo: Math.max(state.maxCombo, nextCombo),
    comboResetTimerSec: 3.5,
    hitsLanded: state.hitsLanded + (state.phase === 'BOSS_ARENA' ? 2 : 0),
    styleScore: state.styleScore + 48,
    floatingNumbers: [...state.floatingNumbers, fx].slice(-6),
    combatLog: `[${state.activeSkillRarity}] ${state.activeSkillName} hit for ${dmg}!`,
  };

  if (nextBossHp <= 0 && state.phase === 'BOSS_ARENA') {
    return advanceBossDefeat(updated, progress);
  }
  return updated;
}

export function useItem(
  state: RunSimulationState,
  progress: PlayerProgress
): RunSimulationState {
  if (
    state.paused ||
    state.potionsRemaining <= 0 ||
    state.phase === 'VICTORY' ||
    state.phase === 'DEFEAT'
  ) {
    return state;
  }
  const healFactor = progress.selectedHeroId === 'aurelia' ? 0.38 : 0.3;
  const healAmt = Math.round(state.playerMaxHp * healFactor);
  const fx: FloatingNumber = {
    id: nextFxId++,
    text: `+${healAmt} HP`,
    xNorm: 0.36,
    yNorm: 0.64,
    isCrit: false,
    ttlSec: 0.85,
  };
  return {
    ...state,
    potionsRemaining: state.potionsRemaining - 1,
    playerHp: Math.min(state.playerMaxHp, state.playerHp + healAmt),
    shieldTimerSec: Math.max(state.shieldTimerSec, 2.6),
    styleScore: state.styleScore + 15,
    floatingNumbers: [...state.floatingNumbers, fx].slice(-6),
    combatLog: `Arcane Elixir restored +${healAmt} HP & Shield!`,
  };
}

function tickTimersAndPhysics(
  state: RunSimulationState,
  dt: number,
  progress: PlayerProgress
): RunSimulationState {
  let jumpY = state.playerJumpY + state.playerJumpVy * dt;
  let jumpVy = state.playerJumpVy - 11.5 * dt;
  if (jumpY <= 0) {
    jumpY = 0;
    jumpVy = 0;
  }

  const speedMul = state.mode === 'TIME_ATTACK' ? 1.18 : state.autoInfinity ? 1.12 : 1.0;
  const stepDist =
    state.phase === 'CORRIDOR' && state.autoRun
      ? dt *
        0.085 *
        state.hero.baseSpeed *
        HERO_CLASSES[progress.selectedClass].speedFactor *
        speedMul *
        (1 + (findItem(progress.equippedWeaponId)?.speedBonus ?? 0))
      : 0;

  const nextComboTimer = Math.max(0, state.comboResetTimerSec - dt);
  const nextCombo = nextComboTimer === 0 ? 0 : state.comboCount;
  const nextFloats = state.floatingNumbers
    .map((f) => ({...f, ttlSec: f.ttlSec - dt, yNorm: f.yNorm - dt * 0.14}))
    .filter((f) => f.ttlSec > 0);

  return {
    ...state,
    elapsedSec: state.elapsedSec + dt,
    playerJumpY: jumpY,
    playerJumpVy: jumpVy,
    dashTimerSec: Math.max(0, state.dashTimerSec - dt),
    dashCooldownSec: Math.max(0, state.dashCooldownSec - dt),
    attackCooldownSec: Math.max(0, state.attackCooldownSec - dt),
    skillCooldownSec: Math.max(0, state.skillCooldownSec - dt),
    shieldTimerSec: Math.max(0, state.shieldTimerSec - dt),
    slashFxTimerSec: Math.max(0, state.slashFxTimerSec - dt),
    overdriveTimerSec: Math.max(0, state.overdriveTimerSec - dt),
    bossFrozenSec: Math.max(0, state.bossFrozenSec - dt),
    skillRevealTimerSec: Math.max(0, state.skillRevealTimerSec - dt),
    comboResetTimerSec: nextComboTimer,
    comboCount: nextCombo,
    distanceProgress: Math.min(1, state.distanceProgress + stepDist),
    floatingNumbers: nextFloats,
  };
}

function runAutoInfinityAssist(
  state: RunSimulationState,
  progress: PlayerProgress
): RunSimulationState {
  if (!state.autoInfinity || !state.autoRun) return state;
  let next = state;

  // Auto-evade boss windup or corridor obstacles
  if (
    next.phase === 'BOSS_ARENA' &&
    next.bossPhase === 'WINDUP_SLAM' &&
    next.bossPhaseTimerSec < 0.28 &&
    next.playerJumpY <= 0.02
  ) {
    next = triggerJump(next);
  } else if (
    next.phase === 'BOSS_ARENA' &&
    next.bossPhase === 'WINDUP_ORB' &&
    next.bossPhaseTimerSec < 0.28 &&
    next.dashCooldownSec <= 0
  ) {
    next = triggerDash(next, progress);
  }

  // Auto-heal when below 40% HP
  if (next.playerHp < next.playerMaxHp * 0.4 && next.potionsRemaining > 0) {
    next = useItem(next, progress);
  }

  // Auto-cast D-S skills and basic attacks inside Boss Arena
  if (next.phase === 'BOSS_ARENA') {
    if (next.skillCooldownSec <= 0) {
      next = {
        ...triggerSkill(next, progress),
        autoCombosTriggered: next.autoCombosTriggered + 1,
      };
    } else if (next.attackCooldownSec <= 0) {
      next = triggerAttack(next, progress);
    }
  }
  return next;
}

function collectSkillBoxes(
  state: RunSimulationState,
  progress: PlayerProgress
): RunSimulationState {
  if (state.phase !== 'CORRIDOR') return state;
  const deckSkills =
    progress.equippedSkillDeck.length > 0
      ? progress.equippedSkillDeck.map((id) => findSkill(id))
      : [findSkill('sk_ignis_burst')];

  let collected = state.skillBoxesCollected;
  let nextName = state.activeSkillName;
  let nextRarity: SkillRarityGrade = state.activeSkillRarity;
  let revealSec = state.skillRevealTimerSec;
  let cdReset = state.skillCooldownSec;
  let nextLog = state.combatLog;

  const updatedBoxes = state.skillBoxes.map((box) => {
    const laneOk = Math.abs(state.playerLane - box.lane) < 0.7;
    if (box.active && laneOk && state.distanceProgress >= box.xNorm) {
      const chosen = deckSkills[collected % deckSkills.length];
      collected += 1;
      nextName = chosen.name;
      nextRarity = collected % 2 === 0 ? 'S' : chosen.rarity;
      revealSec = 2.6;
      cdReset = 0;
      nextLog = `Mystery Box -> [${nextRarity}] ${nextName} Ready!`;
      return {...box, active: false};
    }
    return box;
  });

  return {
    ...state,
    skillBoxes: updatedBoxes,
    skillBoxesCollected: collected,
    activeSkillName: nextName,
    activeSkillRarity: nextRarity,
    skillRevealTimerSec: revealSec,
    skillCooldownSec: cdReset,
    combatLog: nextLog,
  };
}

function updateVoiceResonance(
  state: RunSimulationState,
  dt: number,
  progress: PlayerProgress,
  voice: VoiceLinkSnapshot
): RunSimulationState {
  if (!progress.micReactiveEnabled || !voice.isSustainedLocked) return state;
  const gainRate = progress.selectedHeroId === 'lyris' ? 52 : 40;
  const nextCharge = state.resonanceCharge + gainRate * dt;
  if (nextCharge >= 100) {
    const burstDmg = computeAttackDamage(progress, state, 2.4);
    const nextBossHp =
      state.phase === 'BOSS_ARENA' ? Math.max(0, state.bossHp - burstDmg) : state.bossHp;
    const fx: FloatingNumber = {
      id: nextFxId++,
      text: `SONIC ${burstDmg}!`,
      xNorm: 0.52,
      yNorm: 0.24,
      isCrit: true,
      ttlSec: 1.0,
    };
    const updated: RunSimulationState = {
      ...state,
      resonanceCharge: 0,
      overdriveTimerSec: 4.0,
      shieldTimerSec: Math.max(state.shieldTimerSec, 2.5),
      bossHp: nextBossHp,
      voiceLocksTriggered: state.voiceLocksTriggered + 1,
      styleScore: state.styleScore + 65,
      floatingNumbers: [...state.floatingNumbers, fx].slice(-6),
      combatLog: `Voice Resonance Burst [${voice.measuredNoteLabel}]! (${burstDmg})`,
    };
    if (nextBossHp <= 0 && state.phase === 'BOSS_ARENA') {
      return advanceBossDefeat(updated, progress);
    }
    return updated;
  }
  return {...state, resonanceCharge: Math.max(0, Math.min(100, nextCharge))};
}

function stepBossAi(
  state: RunSimulationState,
  dt: number,
  progress: PlayerProgress
): RunSimulationState {
  if (state.bossFrozenSec > 0) {
    return {
      ...state,
      combatLog: `Boss FROZEN (${Math.floor(state.bossFrozenSec) + 1}s) — Attack now!`,
    };
  }
  const nextTimer = state.bossPhaseTimerSec - dt;
  if (nextTimer > 0) {
    const orbX = state.bossOrbActive ? state.bossOrbX - dt * 0.72 : state.bossOrbX;
    return {...state, bossPhaseTimerSec: nextTimer, bossOrbX: orbX};
  }
  const enemyScale = UNIVERSE_TIERS[progress.selectedUniverse].enemyScale;
  const raged = state.bossHp < state.bossMaxHp / 2;
  const windupSec = raged ? 0.78 : 1.0;

  switch (state.bossPhase) {
    case 'IDLE':
    case 'RECOVER': {
      const nextAttack: BossActionPhase =
        state.hitsLanded % 2 === 0 ? 'WINDUP_SLAM' : 'WINDUP_ORB';
      const label =
        nextAttack === 'WINDUP_SLAM'
          ? 'WARNING: Seismic Slam — JUMP!'
          : 'WARNING: Amethyst Void Orb — DASH!';
      return {...state, bossPhase: nextAttack, bossPhaseTimerSec: windupSec, combatLog: label};
    }
    case 'WINDUP_SLAM': {
      const safe =
        state.playerJumpY > 0.22 || state.dashTimerSec > 0 || state.shieldTimerSec > 0;
      const dmg = safe ? 0 : Math.round(115 * enemyScale);
      const nextHp = Math.max(0, state.playerHp - dmg);
      return {
        ...state,
        bossPhase: 'ACTIVE_SLAM',
        bossPhaseTimerSec: 0.55,
        playerHp: nextHp,
        phase: nextHp <= 0 ? 'DEFEAT' : state.phase,
        shockwavesDodged: state.shockwavesDodged + (safe ? 1 : 0),
        styleScore: state.styleScore + (safe ? 35 : 0),
        combatLog: safe
          ? 'Shockwave evaded (+35 Style)!'
          : `Hit by Seismic Slam (-${dmg} HP)!`,
      };
    }
    case 'WINDUP_ORB': {
      const safe =
        state.dashTimerSec > 0 || state.shieldTimerSec > 0 || Math.abs(state.playerLane) > 0.5;
      const dmg = safe ? 0 : Math.round(95 * enemyScale);
      const nextHp = Math.max(0, state.playerHp - dmg);
      return {
        ...state,
        bossPhase: 'ACTIVE_ORB',
        bossPhaseTimerSec: 0.65,
        bossOrbActive: true,
        bossOrbX: 0.85,
        playerHp: nextHp,
        phase: nextHp <= 0 ? 'DEFEAT' : state.phase,
        shockwavesDodged: state.shockwavesDodged + (safe ? 1 : 0),
        styleScore: state.styleScore + (safe ? 30 : 0),
        combatLog: safe
          ? 'Phased through Void Orb!'
          : `Struck by Void Orb (-${dmg} HP)!`,
      };
    }
    case 'ACTIVE_SLAM':
    case 'ACTIVE_ORB': {
      return {
        ...state,
        bossPhase: 'RECOVER',
        bossPhaseTimerSec: raged ? 0.9 : 1.25,
        bossOrbActive: false,
        combatLog: `${state.region.bossTitle} recovering — strike now!`,
      };
    }
  }
}

function advanceCorridorOrBoss(
  state: RunSimulationState,
  dt: number,
  progress: PlayerProgress
): RunSimulationState {
  if (state.phase === 'CORRIDOR') {
    let hp = state.playerHp;
    let dodged = state.shockwavesDodged;
    const updatedObs = state.obstacles.map((obs) => {
      if (obs.active && state.distanceProgress >= obs.xNorm) {
        const laneMatch = Math.abs(state.playerLane - obs.lane) < 0.55;
        const safe =
          state.playerJumpY > 0.25 || state.dashTimerSec > 0 || state.shieldTimerSec > 0;
        if (laneMatch && !safe) {
          hp = Math.max(0, hp - 75);
        } else {
          dodged += 1;
        }
        return {...obs, active: false};
      }
      return obs;
    });

    if (hp <= 0) {
      return {
        ...state,
        playerHp: 0,
        phase: 'DEFEAT',
        obstacles: updatedObs,
        combatLog: 'Defeated in stage hazards!',
      };
    }

    if (state.distanceProgress >= state.region.corridorTarget) {
      return {
        ...state,
        playerHp: hp,
        shockwavesDodged: dodged,
        obstacles: updatedObs,
        phase: 'BOSS_ARENA',
        bossPhase: 'IDLE',
        bossPhaseTimerSec: 1.6,
        combatLog: `Sealed doors shattered — ${state.region.bossTitle} appears!`,
      };
    }

    return {
      ...state,
      playerHp: hp,
      shockwavesDodged: dodged,
      obstacles: updatedObs,
    };
  }
  if (state.phase === 'BOSS_ARENA') {
    return stepBossAi(state, dt, progress);
  }
  return state;
}

function updatePartyRanks(state: RunSimulationState, dt: number): RunSimulationState {
  if (state.partyRanks.length === 0) return state;
  const updated = state.partyRanks.map((member, idx) => {
    const targetProgress =
      member.heroId === state.hero.id
        ? Math.max(
            0,
            Math.min(
              1,
              state.distanceProgress * 0.55 +
                (state.phase === 'BOSS_ARENA' || state.phase === 'VICTORY'
                  ? (1 - state.bossHp / Math.max(1, state.bossMaxHp)) * 0.45
                  : 0)
            )
          )
        : Math.max(0, Math.min(0.96, member.progress + dt * (0.044 + idx * 0.004)));
    return {...member, progress: targetProgress};
  });
  const sorted = [...updated]
    .sort((a, b) => b.progress - a.progress)
    .map((item, idx) => ({...item, rank: idx + 1}));
  return {...state, partyRanks: sorted};
}

export function stepRun(
  state: RunSimulationState,
  rawDtSec: number,
  progress: PlayerProgress,
  voice: VoiceLinkSnapshot = EMPTY_VOICE_LINK
): RunSimulationState {
  if (state.paused || state.phase === 'VICTORY' || state.phase === 'DEFEAT') {
    return state;
  }
  const dt = Math.max(0, Math.min(0.05, rawDtSec));
  if (state.readyCountdownSec > 0) {
    const remaining = Math.max(0, state.readyCountdownSec - dt);
    return {
      ...state,
      readyCountdownSec: remaining,
      combatLog: remaining <= 0 ? 'GO! Sprint forward!' : 'READY? Starting gate opening...',
    };
  }
  let s = tickTimersAndPhysics(state, dt, progress);
  s = collectSkillBoxes(s, progress);
  s = updateVoiceResonance(s, dt, progress, voice);
  s = advanceCorridorOrBoss(s, dt, progress);
  s = runAutoInfinityAssist(s, progress);
  s = updatePartyRanks(s, dt);
  return s;
}

export function buildRunSummary(
  state: RunSimulationState,
  progress: PlayerProgress
): RunSummary {
  const victory = state.phase === 'VICTORY';
  const playerRank = state.partyRanks.find((r) => r.heroId === state.hero.id)?.rank ?? 1;
  const tierMul = UNIVERSE_TIERS[progress.selectedUniverse].rewardMultiplier;
  const rankMul = playerRank === 1 ? 1.25 : playerRank === 2 ? 1.1 : 1.0;
  const baseGold = victory
    ? state.region.rewardGold
    : Math.round(state.region.rewardGold * 0.25);
  const rewardGold =
    Math.round(baseGold * tierMul * rankMul) +
    state.shockwavesDodged * 15 +
    state.waveGoldEarned;
  const rewardGems =
    (victory ? Math.round(state.region.rewardGems * tierMul) : 2) + state.waveGemsEarned;
  const rewardXp = (victory ? 180 + state.survivalWave * 45 : 45) + (state.infinityWave - 1) * 90;
  const bonusPotionAwarded = victory && playerRank === 1 ? 1 : 0;

  return {
    victory,
    mode: state.mode,
    regionName: state.region.name,
    elapsedSec: state.elapsedSec,
    rankPlacement: playerRank,
    styleScore: state.styleScore,
    maxCombo: state.maxCombo,
    hitsLanded: state.hitsLanded,
    shockwavesDodged: state.shockwavesDodged,
    skillBoxesCollected: state.skillBoxesCollected,
    rewardGold,
    rewardGems,
    rewardXp,
    bonusPotionAwarded,
  };
}

// Progression Manager helpers (pure)
export function selectHero(progress: PlayerProgress, heroId: string): PlayerProgress {
  const hero = findHero(heroId);
  return {
    ...progress,
    selectedHeroId: hero.id,
    selectedClass: hero.defaultClass,
  };
}

export function selectClass(progress: PlayerProgress, classId: HeroClassId): PlayerProgress {
  return {...progress, selectedClass: classId};
}

export function selectMode(progress: PlayerProgress, mode: GameMode): PlayerProgress {
  let nextRegion = progress.selectedRegionId;
  if (mode === 'RAID') nextRegion = 'R4';
  else if (mode === 'TIME_ATTACK' && progress.selectedRegionId === 'R2') nextRegion = 'R5';
  return {...progress, selectedMode: mode, selectedRegionId: nextRegion};
}

export function selectUniverse(
  progress: PlayerProgress,
  tier: UniverseTierId
): PlayerProgress {
  return {...progress, selectedUniverse: tier};
}

export function selectRegion(progress: PlayerProgress, regionId: string): ActionResult {
  if (!progress.unlockedRegions.includes(regionId)) {
    return {
      progress,
      message: 'Clear previous continent first to unlock this gate.',
      success: false,
    };
  }
  return {
    progress: {...progress, selectedRegionId: regionId},
    message: `Selected ${findRegion(regionId).name}`,
    success: true,
  };
}

export function toggleSkillInDeck(progress: PlayerProgress, skillId: string): ActionResult {
  const skill = SKILLS.find((s) => s.id === skillId);
  if (!skill) return {progress, message: 'Skill not found.', success: false};
  const deck = [...progress.equippedSkillDeck];
  if (deck.includes(skillId)) {
    if (deck.length <= 1) {
      return {
        progress,
        message: 'Keep at least 1 skill equipped for the race.',
        success: false,
      };
    }
    return {
      progress: {...progress, equippedSkillDeck: deck.filter((id) => id !== skillId)},
      message: `Removed ${skill.name} from Race Deck`,
      success: true,
    };
  }
  if (deck.length >= MAX_SKILL_DECK) {
    return {progress, message: `Skill Deck full (max ${MAX_SKILL_DECK}).`, success: false};
  }
  return {
    progress: {...progress, equippedSkillDeck: [...deck, skillId]},
    message: `Equipped ${skill.name} (${deck.length + 1}/${MAX_SKILL_DECK})`,
    success: true,
  };
}

export function upgradeSkill(progress: PlayerProgress, skillId: string): ActionResult {
  const skill = SKILLS.find((s) => s.id === skillId);
  if (!skill) return {progress, message: 'Skill not found.', success: false};
  const curLevel = progress.skillLevels[skillId] ?? 0;
  const cost = curLevel === 0 ? Math.max(200, skill.unlockCostGold) : curLevel * 220;
  if (progress.gold < cost) {
    return {progress, message: `Need ${cost}G to upgrade ${skill.name}.`, success: false};
  }
  const nextLevels = {...progress.skillLevels, [skillId]: curLevel + 1};
  const nextDeck =
    !progress.equippedSkillDeck.includes(skillId) &&
    progress.equippedSkillDeck.length < MAX_SKILL_DECK
      ? [...progress.equippedSkillDeck, skillId]
      : progress.equippedSkillDeck;
  return {
    progress: {
      ...progress,
      gold: progress.gold - cost,
      skillLevels: nextLevels,
      equippedSkillDeck: nextDeck,
    },
    message: `${skill.name} upgraded to Lv.${curLevel + 1}!`,
    success: true,
  };
}

export function buyOrEquipItem(progress: PlayerProgress, itemId: string): ActionResult {
  const item = GEAR_ITEMS.find((g) => g.id === itemId);
  if (!item) return {progress, message: 'Item not found.', success: false};

  if (item.slot === 'CONSUMABLE') {
    if (progress.gold < item.priceGold) {
      return {
        progress,
        message: `Not enough Arcane Gold (${item.priceGold}G needed).`,
        success: false,
      };
    }
    const updated: PlayerProgress = {
      ...progress,
      gold: progress.gold - item.priceGold,
      potionCount: Math.min(99, progress.potionCount + 2),
    };
    return {
      progress: updated,
      message: `Purchased ${item.name}! Potions: ${updated.potionCount}`,
      success: true,
    };
  }

  let current = progress;
  if (!progress.ownedItemIds.includes(item.id)) {
    if (progress.gold < item.priceGold) {
      return {
        progress,
        message: `Need ${item.priceGold}G to forge ${item.name}.`,
        success: false,
      };
    }
    current = {
      ...progress,
      gold: progress.gold - item.priceGold,
      ownedItemIds: [...progress.ownedItemIds, item.id],
    };
  }

  if (item.slot === 'WEAPON') {
    current = {...current, equippedWeaponId: item.id};
  } else if (item.slot === 'ARMOR') {
    current = {...current, equippedArmorId: item.id};
  } else if (item.slot === 'RELIC') {
    current = {...current, equippedRelicId: item.id};
  }
  return {progress: current, message: `Equipped ${item.name}`, success: true};
}

/**
 * Smart Auto-Upgrade Push: automatically upgrades Skills, Forges stronger Gear,
 * or trains Pilot Level when Gold permits.
 */
export function performAutoUpgrade(progress: PlayerProgress): ActionResult {
  // 1. Forge better unowned gear if affordable
  const affordableGear = GEAR_ITEMS.filter(
    (g) =>
      g.slot !== 'CONSUMABLE' &&
      !progress.ownedItemIds.includes(g.id) &&
      g.priceGold <= progress.gold
  ).sort((a, b) => b.atkBonus + b.hpBonus / 10 - (a.atkBonus + a.hpBonus / 10));

  if (affordableGear.length > 0) {
    const forged = buyOrEquipItem(progress, affordableGear[0].id);
    if (forged.success) {
      return {
        progress: {
          ...forged.progress,
          totalAutoUpgrades: forged.progress.totalAutoUpgrades + 1,
        },
        message: `Auto-Forge -> ${affordableGear[0].name}!`,
        success: true,
      };
    }
  }

  // 2. Upgrade lowest-level skill in active deck (or unlock new skill)
  const sortedSkills = [...SKILLS].sort(
    (a, b) => (progress.skillLevels[a.id] ?? 0) - (progress.skillLevels[b.id] ?? 0)
  );
  for (const sk of sortedSkills) {
    const lvl = progress.skillLevels[sk.id] ?? 0;
    const cost = lvl === 0 ? Math.max(200, sk.unlockCostGold) : lvl * 220;
    if (progress.gold >= cost) {
      const upg = upgradeSkill(progress, sk.id);
      if (upg.success) {
        return {
          progress: {
            ...upg.progress,
            totalAutoUpgrades: upg.progress.totalAutoUpgrades + 1,
          },
          message: `Auto-Upgrade -> ${sk.name} Lv.${lvl + 1}`,
          success: true,
        };
      }
    }
  }

  // 3. Direct Hero Training Push (200G -> +1 Level)
  const trainCost = 180 + progress.level * 20;
  if (progress.gold >= trainCost && progress.level < 99) {
    return {
      progress: {
        ...progress,
        gold: progress.gold - trainCost,
        level: progress.level + 1,
        totalAutoUpgrades: progress.totalAutoUpgrades + 1,
      },
      message: `Auto-Train PUSH -> Pilot Lv.${progress.level + 1}!`,
      success: true,
    };
  }

  return {
    progress,
    message: `Need more Gold for next Auto-Upgrade (${trainCost}G for Lv.${progress.level + 1})`,
    success: false,
  };
}

const DISCOVERY_TEMPLATES: {
  title: string;
  rarity: SkillRarityGrade;
  gold: number;
  gems: number;
  pct: number;
}[] = [
  {title: 'Glowing Mushroom Mana Spore', rarity: 'C', gold: 120, gems: 3, pct: 16},
  {title: 'Stargate Resonance Fragment', rarity: 'B', gold: 185, gems: 5, pct: 18},
  {title: 'Ice Tower Frost Crystal', rarity: 'A', gold: 260, gems: 8, pct: 20},
  {title: 'Sovereign Runic Sealstone', rarity: 'S', gold: 380, gems: 12, pct: 24},
];

export function exploreRegionStep(
  progress: PlayerProgress,
  regionId: string,
  nowMs = Date.now()
): {progress: PlayerProgress; discovery: ExplorationDiscovery; message: string} {
  const region = findRegion(regionId);
  const curPct = progress.explorationProgress[region.id] ?? 0;
  const seed = progress.totalDiscoveries + curPct + region.recommendedLevel;
  const tpl = DISCOVERY_TEMPLATES[seed % DISCOVERY_TEMPLATES.length];

  const nextPct = Math.min(100, curPct + tpl.pct);
  const regionBonusGold = Math.round(tpl.gold * (1 + region.recommendedLevel * 0.12));

  const discovery: ExplorationDiscovery = {
    id: `exp_${nowMs}_${progress.totalDiscoveries + 1}`,
    regionId: region.id,
    regionName: region.name,
    title: tpl.title,
    rarity: tpl.rarity,
    rewardGold: regionBonusGold,
    rewardGems: tpl.gems,
    progressGainPct: nextPct - curPct,
    timestampMs: nowMs,
  };

  const unlocked = new Set(progress.unlockedRegions);
  if (nextPct >= 100) {
    if (region.id === 'R1') unlocked.add('R2');
    if (region.id === 'R2' || region.id === 'R5') unlocked.add('R3');
    if (region.id === 'R3') unlocked.add('R4');
  }

  const nextProgress: PlayerProgress = {
    ...progress,
    gold: progress.gold + regionBonusGold,
    gems: progress.gems + tpl.gems,
    unlockedRegions: [...unlocked],
    explorationProgress: {
      ...progress.explorationProgress,
      [region.id]: nextPct,
    },
    explorationDiscoveries: [discovery, ...progress.explorationDiscoveries].slice(0, 14),
    totalDiscoveries: progress.totalDiscoveries + 1,
  };

  return {
    progress: nextProgress,
    discovery,
    message: `สำรวจ ${region.name}: พบ [${tpl.rarity}] ${tpl.title} (+${regionBonusGold}G, +${tpl.gems}◈)`,
  };
}

export function applyRunOutcome(
  progress: PlayerProgress,
  finalState: RunSimulationState,
  summary: RunSummary
): PlayerProgress {
  let xp = progress.xp + summary.rewardXp;
  let level = progress.level;
  while (xp >= level * 200 && level < 99) {
    xp -= level * 200;
    level += 1;
  }

  const unlocked = new Set(progress.unlockedRegions);
  if (summary.victory) {
    if (finalState.region.id === 'R1') unlocked.add('R2');
    else if (finalState.region.id === 'R2' || finalState.region.id === 'R5') {
      unlocked.add('R3');
    } else if (finalState.region.id === 'R3') unlocked.add('R4');
  }
  if (level >= 5) unlocked.add('R4');

  const missionCounts = {...progress.missionCounts};
  if (summary.victory) {
    missionCounts.m_first_run = (missionCounts.m_first_run ?? 0) + 1;
  }
  missionCounts.m_boss_striker = (missionCounts.m_boss_striker ?? 0) + finalState.hitsLanded;
  missionCounts.m_shockwave_dancer =
    (missionCounts.m_shockwave_dancer ?? 0) + finalState.shockwavesDodged;
  missionCounts.m_voice_harmonist =
    (missionCounts.m_voice_harmonist ?? 0) +
    finalState.voiceLocksTriggered +
    (summary.victory ? 1 : 0);

  return {
    ...progress,
    level,
    xp,
    potionCount: finalState.potionsRemaining,
    unlockedRegions: [...unlocked],
    missionCounts,
    highestInfinityWave: Math.max(progress.highestInfinityWave, finalState.infinityWave),
    totalRunsCleared: progress.totalRunsCleared + (summary.victory ? 1 : 0),
    bestStyleScore: Math.max(progress.bestStyleScore, summary.styleScore),
    lastRewardClaimed: false,
  };
}

export function claimRunRewards(
  progress: PlayerProgress,
  summary: RunSummary
): PlayerProgress {
  if (progress.lastRewardClaimed) return progress;
  return {
    ...progress,
    gold: progress.gold + summary.rewardGold,
    gems: progress.gems + summary.rewardGems,
    potionCount: Math.min(99, progress.potionCount + summary.bonusPotionAwarded),
    lastRewardClaimed: true,
  };
}

export function claimMission(progress: PlayerProgress, missionId: string): ActionResult {
  const spec = MISSIONS.find((m) => m.id === missionId);
  if (!spec) return {progress, message: 'Mission unavailable.', success: false};
  if (progress.claimedMissions.includes(missionId)) {
    return {progress, message: 'Mission already claimed.', success: false};
  }
  const count = progress.missionCounts[missionId] ?? 0;
  if (count < spec.targetCount) {
    return {
      progress,
      message: `Progress ${count}/${spec.targetCount} — keep battling!`,
      success: false,
    };
  }
  return {
    progress: {
      ...progress,
      gold: progress.gold + spec.rewardGold,
      gems: progress.gems + spec.rewardGems,
      claimedMissions: [...progress.claimedMissions, missionId],
    },
    message: `Claimed +${spec.rewardGold}G and +${spec.rewardGems} Gems!`,
    success: true,
  };
}
