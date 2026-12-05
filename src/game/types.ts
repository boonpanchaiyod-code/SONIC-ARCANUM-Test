export type GameScreenRoute =
  | 'TITLE'
  | 'MAIN_HUB'
  | 'CHARACTER_SELECT'
  | 'CHARACTER_INFO'
  | 'SKILLS'
  | 'SHOP'
  | 'MISSIONS'
  | 'WORLD_MAP'
  | 'EXPLORE'
  | 'MODE_SELECT'
  | 'MULTIVERSE'
  | 'CODEX'
  | 'SETTINGS'
  | 'GAMEPLAY'
  | 'RESULTS';

export type GameMode = 'RACE' | 'TEAM' | 'SURVIVAL' | 'TIME_ATTACK' | 'RAID';

export type UniverseTierId = 'SOLARIS' | 'ECLIPSE' | 'ABYSS';

export interface UniverseTierSpec {
  id: UniverseTierId;
  code: string;
  label: string;
  enemyScale: number;
  rewardMultiplier: number;
}

export type SkillRarityGrade = 'D' | 'C' | 'B' | 'A' | 'S';

export interface SkillRaritySpec {
  grade: SkillRarityGrade;
  title: string;
  powerMultiplier: number;
  colorHex: string;
}

export type SkillCategory = 'ALL' | 'MELEE' | 'RANGED' | 'AOE' | 'DEFENSE' | 'CONTROL';

export type HeroClassId = 'VANGUARD' | 'BLADE_DANCER' | 'ARCANIST' | 'CHRONO_WARDEN';

export interface HeroClassSpec {
  id: HeroClassId;
  title: string;
  roleSummary: string;
  bonusHp: number;
  bonusAtk: number;
  speedFactor: number;
  dashCooldownFactor: number;
}

export type EquipSlot = 'WEAPON' | 'ARMOR' | 'RELIC' | 'CONSUMABLE';

export interface HeroSpec {
  id: string;
  name: string;
  epithet: string;
  defaultClass: HeroClassId;
  baseHp: number;
  baseAtk: number;
  baseSpeed: number;
  accentHex: string;
  portraitUrl: string;
  lore: string;
  signatureTrait: string;
  stars: number;
  speedStat: number;
  attackStat: number;
  controlStat: number;
  supportStat: number;
}

export interface SkillSpec {
  id: string;
  heroId: string;
  name: string;
  description: string;
  cooldownSec: number;
  basePower: number;
  unlockCostGold: number;
  rarity: SkillRarityGrade;
  category: Exclude<SkillCategory, 'ALL'>;
  freezesEnemy?: boolean;
}

export interface GearItem {
  id: string;
  name: string;
  slot: EquipSlot;
  atkBonus: number;
  hpBonus: number;
  speedBonus: number;
  priceGold: number;
  description: string;
}

export interface RegionStage {
  id: string;
  name: string;
  subtitle: string;
  bossTitle: string;
  bossArtUrl: string;
  arenaArtUrl: string;
  recommendedLevel: number;
  rewardGold: number;
  rewardGems: number;
  corridorTarget: number;
  bossMaxHp: number;
}

export interface MultiverseRealmInfo {
  code: string;
  name: string;
  genre: string;
  playableNow: boolean;
  targetMode?: GameMode;
  accentHex: string;
}

export interface MissionSpec {
  id: string;
  title: string;
  description: string;
  targetCount: number;
  rewardGold: number;
  rewardGems: number;
}

export interface CodexEntry {
  id: string;
  category: string;
  title: string;
  summary: string;
}

export interface ExplorationDiscovery {
  id: string;
  regionId: string;
  regionName: string;
  title: string;
  rarity: SkillRarityGrade;
  rewardGold: number;
  rewardGems: number;
  progressGainPct: number;
  timestampMs: number;
}

export type NotificationTier = 'VIP_BROADCAST' | 'DISCOVERY' | 'UPGRADE' | 'SING_RANK' | 'GIFT';

export interface ArcanumNotification {
  id: string;
  tier: NotificationTier;
  senderName: string;
  senderAvatar?: string;
  badgeText: string;
  title: string;
  message: string;
  rewardGold?: number;
  rewardGems?: number;
  claimed?: boolean;
  read?: boolean;
  createdAtMs: number;
}

export interface PlayerProgress {
  pilotName: string;
  level: number;
  xp: number;
  gold: number;
  gems: number;
  selectedHeroId: string;
  selectedClass: HeroClassId;
  selectedMode: GameMode;
  selectedUniverse: UniverseTierId;
  selectedRegionId: string;
  unlockedRegions: string[];
  ownedItemIds: string[];
  equippedWeaponId: string;
  equippedArmorId: string;
  equippedRelicId: string;
  potionCount: number;
  skillLevels: Record<string, number>;
  equippedSkillDeck: string[];
  missionCounts: Record<string, number>;
  claimedMissions: string[];
  micReactiveEnabled: boolean;
  autoRunDefault: boolean;
  autoInfinityEnabled: boolean;
  autoUpgradeEnabled: boolean;
  explorationProgress: Record<string, number>;
  explorationDiscoveries: ExplorationDiscovery[];
  totalDiscoveries: number;
  highestInfinityWave: number;
  totalAutoUpgrades: number;
  totalRunsCleared: number;
  bestStyleScore: number;
  lastRewardClaimed: boolean;
}

export type BossActionPhase =
  | 'IDLE'
  | 'WINDUP_SLAM'
  | 'ACTIVE_SLAM'
  | 'WINDUP_ORB'
  | 'ACTIVE_ORB'
  | 'RECOVER';

export type RunPhase = 'CORRIDOR' | 'BOSS_ARENA' | 'VICTORY' | 'DEFEAT';

export interface HazardObstacle {
  id: number;
  xNorm: number;
  lane: number;
  type: string;
  active: boolean;
}

export interface SkillBoxPickup {
  id: number;
  xNorm: number;
  lane: number;
  active: boolean;
}

export interface PartyRacerState {
  heroId: string;
  name: string;
  progress: number;
  rank: number;
  accentHex: string;
}

export interface FloatingNumber {
  id: number;
  text: string;
  xNorm: number;
  yNorm: number;
  isCrit: boolean;
  ttlSec: number;
}

export interface VoiceLinkSnapshot {
  isMicActive: boolean;
  isSustainedLocked: boolean;
  measuredNoteLabel: string;
  measuredHz: number;
  measuredDbFs: number;
  dbvtsCode: string;
}

export interface RunSimulationState {
  mode: GameMode;
  region: RegionStage;
  hero: HeroSpec;
  phase: RunPhase;
  readyCountdownSec: number;
  elapsedSec: number;
  autoRun: boolean;
  autoInfinity: boolean;
  infinityWave: number;
  waveGoldEarned: number;
  waveGemsEarned: number;
  autoCombosTriggered: number;
  playerLane: number;
  playerJumpY: number;
  playerJumpVy: number;
  dashTimerSec: number;
  dashCooldownSec: number;
  attackCooldownSec: number;
  skillCooldownSec: number;
  shieldTimerSec: number;
  slashFxTimerSec: number;
  playerHp: number;
  playerMaxHp: number;
  potionsRemaining: number;
  distanceProgress: number;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: BossActionPhase;
  bossPhaseTimerSec: number;
  bossFrozenSec: number;
  bossOrbX: number;
  bossOrbActive: boolean;
  resonanceCharge: number;
  overdriveTimerSec: number;
  styleScore: number;
  comboCount: number;
  maxCombo: number;
  comboResetTimerSec: number;
  hitsLanded: number;
  shockwavesDodged: number;
  voiceLocksTriggered: number;
  skillBoxesCollected: number;
  activeSkillName: string;
  activeSkillRarity: SkillRarityGrade;
  skillRevealTimerSec: number;
  survivalWave: number;
  partyRanks: PartyRacerState[];
  obstacles: HazardObstacle[];
  skillBoxes: SkillBoxPickup[];
  floatingNumbers: FloatingNumber[];
  combatLog: string;
  paused: boolean;
}

export interface RunSummary {
  victory: boolean;
  mode: GameMode;
  regionName: string;
  elapsedSec: number;
  rankPlacement: number;
  styleScore: number;
  maxCombo: number;
  hitsLanded: number;
  shockwavesDodged: number;
  skillBoxesCollected: number;
  rewardGold: number;
  rewardGems: number;
  rewardXp: number;
  bonusPotionAwarded: number;
}

export interface ActionResult {
  progress: PlayerProgress;
  message: string;
  success: boolean;
}
