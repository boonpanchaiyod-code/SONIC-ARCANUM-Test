package com.sonicarcanum.pro.model

enum class GameRoute {
    STARTUP,
    STUDIO_INTRO,
    TITLE,
    LOGIN,
    MAIN_HUB,
    MODE_SELECT,
    UNIVERSE_SELECT,
    CHARACTER_SELECT,
    CLASS_SELECT,
    CHARACTER_INFO,
    INVENTORY,
    EQUIPMENT,
    SKILLS,
    MISSIONS,
    WORLD_MAP,
    GAMEPLAY,
    RESULTS,
    REWARDS,
    SETTINGS,
    PROFILE,
    HELP_SUPPORT,
    PRIVACY_POLICY,
    SONIC_STUDIO,
}

enum class GameMode(val label: String, val subtitle: String, val targetBossName: String) {
    RACE("RACE", "Competitive 4-Guardian Run vs Violet Colossus", "Violet Colossus"),
    TEAM("TEAM", "Squad Synergy Rush with Party Shielding", "Violet Colossus"),
    SURVIVAL("SURVIVAL", "Escalating Void Waves & Enrage Trials", "Violet Colossus"),
    TIME_ATTACK("TIME ATTACK", "High-Speed Sprint Record Challenge", "Chrono Guardian"),
    RAID("RAID EP12", "Colossal Abyssal Sovereign Challenge", "Abyssal Sovereign"),
}

enum class UniverseTier(val id: String, val label: String, val enemyScale: Float, val rewardMultiplier: Float) {
    SOLARIS("U1", "Solaris Prime (Standard)", 1.0f, 1.0f),
    ECLIPSE("U2", "Eclipse Fracture (+35% Challenge)", 1.35f, 1.45f),
    ABYSS("U3", "Abyssal Convergence (+75% Raid Tier)", 1.75f, 2.0f),
}

enum class SkillRarity(
    val grade: String,
    val title: String,
    val powerMultiplier: Float,
    val colorHex: Long,
) {
    D("D", "Common", 1.0f, 0xFF94A3B8),
    C("C", "Uncommon", 1.15f, 0xFF34D399),
    B("B", "Rare", 1.30f, 0xFF38BDF8),
    A("A", "Epic", 1.50f, 0xFFC084FC),
    S("S", "Legendary", 1.80f, 0xFFFBBF24),
}

enum class SkillCategory(val label: String) {
    ALL("All"),
    MELEE("Melee"),
    RANGED("Ranged"),
    AOE("Area (AOE)"),
    DEFENSE("Defense"),
    CONTROL("Crowd Control"),
}

enum class HeroClassId(
    val title: String,
    val roleSummary: String,
    val bonusHp: Int,
    val bonusAtk: Int,
    val speedFactor: Float,
    val dashCooldownFactor: Float,
) {
    VANGUARD("Vanguard", "Armored frontline rusher (+180 HP, +12 ATK)", 180, 12, 1.0f, 1.0f),
    BLADE_DANCER("Blade Dancer", "Agile multi-slash sprinter (+18% Speed, -20% Dash CD)", 80, 18, 1.18f, 0.8f),
    ARCANIST("Arcanist", "Long-range crystal beam caster (+26 ATK, +20% Skill)", 60, 26, 1.02f, 0.95f),
    CHRONO_WARDEN("Chrono Warden", "Extended dodge i-frames & steady resonance (+130 HP)", 130, 15, 1.08f, 0.85f),
}

enum class EquipSlot { WEAPON, ARMOR, RELIC, CONSUMABLE }

data class HeroSpec(
    val id: String,
    val name: String,
    val epithet: String,
    val defaultClass: HeroClassId,
    val baseHp: Int,
    val baseAtk: Int,
    val baseSpeed: Float,
    val accentHex: Long,
    val lore: String,
    val signatureTrait: String,
    val stars: Int = 4,
    val speedStat: Int = 80,
    val attackStat: Int = 80,
    val controlStat: Int = 65,
    val supportStat: Int = 60,
)

data class SkillSpec(
    val id: String,
    val heroId: String,
    val name: String,
    val description: String,
    val cooldownSec: Float,
    val basePower: Int,
    val unlockCostGold: Int,
    val rarity: SkillRarity = SkillRarity.A,
    val category: SkillCategory = SkillCategory.MELEE,
    val freezesEnemy: Boolean = false,
)

data class GearItem(
    val id: String,
    val name: String,
    val slot: EquipSlot,
    val atkBonus: Int,
    val hpBonus: Int,
    val speedBonus: Float,
    val priceGold: Int,
    val description: String,
)

data class RegionStage(
    val id: String,
    val name: String,
    val subtitle: String,
    val bossTitle: String,
    val recommendedLevel: Int,
    val rewardGold: Int,
    val rewardGems: Int,
    val corridorTarget: Float,
    val bossMaxHp: Int,
)

data class MultiverseRealmInfo(
    val code: String,
    val name: String,
    val genre: String,
    val playableNow: Boolean,
    val targetMode: GameMode? = null,
    val accentHex: Long,
)

data class MissionSpec(
    val id: String,
    val title: String,
    val description: String,
    val targetCount: Int,
    val rewardGold: Int,
    val rewardGems: Int,
)

data class CodexEntry(
    val id: String,
    val category: String,
    val title: String,
    val summary: String,
)

data class PlayerProgress(
    val pilotName: String = "Guardian-01",
    val isOfflinePrototypeAccount: Boolean = true,
    val level: Int = 1,
    val xp: Int = 0,
    val gold: Int = 1_200,
    val gems: Int = 40,
    val selectedHeroId: String = "ignis",
    val selectedClass: HeroClassId = HeroClassId.VANGUARD,
    val selectedMode: GameMode = GameMode.RACE,
    val selectedUniverse: UniverseTier = UniverseTier.SOLARIS,
    val selectedRegionId: String = "R2",
    val unlockedRegions: Set<String> = setOf("R1", "R2", "R5"),
    val ownedItemIds: Set<String> = setOf("wpn_runic_blade", "arm_crimson_plate", "rel_arc_core"),
    val equippedWeaponId: String = "wpn_runic_blade",
    val equippedArmorId: String = "arm_crimson_plate",
    val equippedRelicId: String = "rel_arc_core",
    val potionCount: Int = 3,
    val skillLevels: Map<String, Int> = mapOf(
        "sk_ignis_burst" to 1,
        "sk_ignis_guard" to 1,
        "sk_cryo_prison" to 1,
    ),
    val equippedSkillDeck: Set<String> = setOf("sk_ignis_burst", "sk_cryo_prison", "sk_ignis_guard"),
    val missionCounts: Map<String, Int> = emptyMap(),
    val claimedMissions: Set<String> = emptySet(),
    val micReactiveEnabled: Boolean = false,
    val micConsentAccepted: Boolean = false,
    val autoRunDefault: Boolean = true,
    val totalRunsCleared: Int = 0,
    val bestStyleScore: Int = 0,
    val lastRewardClaimed: Boolean = false,
)

enum class BossActionPhase { IDLE, WINDUP_SLAM, ACTIVE_SLAM, WINDUP_ORB, ACTIVE_ORB, RECOVER }

enum class RunPhase { CORRIDOR, DOOR_BREACH, BOSS_ARENA, VICTORY, DEFEAT }

data class HazardObstacle(
    val id: Int,
    val xNorm: Float,
    val lane: Int,
    val type: String,
    val active: Boolean = true,
)

data class SkillBoxPickup(
    val id: Int,
    val xNorm: Float,
    val lane: Int,
    val active: Boolean = true,
)

data class PartyRacerState(
    val heroId: String,
    val name: String,
    val progress: Float,
    val rank: Int,
    val accentHex: Long,
)

data class FloatingNumber(
    val id: Int,
    val text: String,
    val xNorm: Float,
    val yNorm: Float,
    val isCrit: Boolean,
    val ttlSec: Float,
)

data class VoiceLinkSnapshot(
    val isMicActive: Boolean = false,
    val isSustainedLocked: Boolean = false,
    val measuredNoteLabel: String = "—",
    val measuredHz: Double = 0.0,
    val measuredDbFs: Double = -96.0,
    val dbvtsCode: String = "P-01",
)

data class RunSimulationState(
    val mode: GameMode,
    val region: RegionStage,
    val hero: HeroSpec,
    val phase: RunPhase = RunPhase.CORRIDOR,
    val readyCountdownSec: Float = 0f,
    val elapsedSec: Float = 0f,
    val autoRun: Boolean = true,
    val playerLane: Float = 0f,
    val playerJumpY: Float = 0f,
    val playerJumpVy: Float = 0f,
    val dashTimerSec: Float = 0f,
    val dashCooldownSec: Float = 0f,
    val attackCooldownSec: Float = 0f,
    val skillCooldownSec: Float = 0f,
    val shieldTimerSec: Float = 0f,
    val slashFxTimerSec: Float = 0f,
    val playerHp: Int = 1000,
    val playerMaxHp: Int = 1000,
    val potionsRemaining: Int = 3,
    val distanceProgress: Float = 0f,
    val bossHp: Int = 2400,
    val bossMaxHp: Int = 2400,
    val bossPhase: BossActionPhase = BossActionPhase.IDLE,
    val bossPhaseTimerSec: Float = 2.0f,
    val bossFrozenSec: Float = 0f,
    val bossOrbX: Float = 1.0f,
    val bossOrbActive: Boolean = false,
    val resonanceCharge: Float = 0f,
    val overdriveTimerSec: Float = 0f,
    val styleScore: Int = 0,
    val comboCount: Int = 0,
    val comboResetTimerSec: Float = 0f,
    val hitsLanded: Int = 0,
    val shockwavesDodged: Int = 0,
    val voiceLocksTriggered: Int = 0,
    val skillBoxesCollected: Int = 0,
    val activeSkillName: String = "Sword Wave",
    val activeSkillRarity: SkillRarity = SkillRarity.S,
    val skillRevealTimerSec: Float = 0f,
    val survivalWave: Int = 1,
    val partyRanks: List<PartyRacerState> = emptyList(),
    val obstacles: List<HazardObstacle> = emptyList(),
    val skillBoxes: List<SkillBoxPickup> = emptyList(),
    val floatingNumbers: List<FloatingNumber> = emptyList(),
    val combatLog: String = "Sprint through the Courtyard Ruins!",
)

data class RunSummary(
    val victory: Boolean,
    val mode: GameMode,
    val regionName: String,
    val elapsedSec: Float,
    val rankPlacement: Int,
    val styleScore: Int,
    val maxCombo: Int,
    val hitsLanded: Int,
    val shockwavesDodged: Int,
    val skillBoxesCollected: Int,
    val rewardGold: Int,
    val rewardGems: Int,
    val rewardXp: Int,
    val bonusPotionAwarded: Int,
)
