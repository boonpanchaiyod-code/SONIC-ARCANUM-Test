package com.sonicarcanum.pro.data

import com.sonicarcanum.pro.model.CodexEntry
import com.sonicarcanum.pro.model.EquipSlot
import com.sonicarcanum.pro.model.GearItem
import com.sonicarcanum.pro.model.HeroClassId
import com.sonicarcanum.pro.model.HeroSpec
import com.sonicarcanum.pro.model.MissionSpec
import com.sonicarcanum.pro.model.RegionStage
import com.sonicarcanum.pro.model.SkillSpec

object GameCatalog {
    val heroes: List<HeroSpec> = listOf(
        HeroSpec(
            id = "ignis",
            name = "Ignis Vael",
            epithet = "Crimson Vanguard",
            defaultClass = HeroClassId.VANGUARD,
            baseHp = 980,
            baseAtk = 85,
            baseSpeed = 1.00f,
            accentHex = 0xFFEF4444,
            lore = "Lead runeblade knight of Aethelgard armed with a resonance-forged broadsword.",
            signatureTrait = "+15% Dash Strike damage on staggered colossi",
        ),
        HeroSpec(
            id = "aurelia",
            name = "Aurelia Lumis",
            epithet = "Dawn Weaver",
            defaultClass = HeroClassId.CHRONO_WARDEN,
            baseHp = 920,
            baseAtk = 78,
            baseSpeed = 1.03f,
            accentHex = 0xFFFBBF24,
            lore = "Solar sanctuary priestess who weaves golden barriers across collapsing bridges.",
            signatureTrait = "+20% Elixir heal & barrier duration",
        ),
        HeroSpec(
            id = "noctis",
            name = "Noctis Vael",
            epithet = "Azure Tempest",
            defaultClass = HeroClassId.BLADE_DANCER,
            baseHp = 860,
            baseAtk = 92,
            baseSpeed = 1.12f,
            accentHex = 0xFF38BDF8,
            lore = "Twin-blade pathfinder famed for outpacing shadow fissures at high velocity.",
            signatureTrait = "+12% Sprint acceleration in corridor races",
        ),
        HeroSpec(
            id = "lyris",
            name = "Lyris Bloom",
            epithet = "Rose Arcanist",
            defaultClass = HeroClassId.ARCANIST,
            baseHp = 840,
            baseAtk = 95,
            baseSpeed = 1.02f,
            accentHex = 0xFFF472B6,
            lore = "Crystal harmonist who focuses whistle-register frequencies into star bursts.",
            signatureTrait = "+25% Voice Resonance charge gain",
        ),
    )

    val skills: List<SkillSpec> = listOf(
        SkillSpec(
            id = "sk_ignis_burst",
            heroId = "ignis",
            name = "Crimson Arc Slash",
            description = "Sweeping twin-arc runic strike dealing heavy front damage.",
            cooldownSec = 3.5f,
            basePower = 185,
            unlockCostGold = 0,
        ),
        SkillSpec(
            id = "sk_ignis_guard",
            heroId = "ignis",
            name = "Sanctum Aegis",
            description = "Raises a 2.5s cyan barrier and empowers next sword dash.",
            cooldownSec = 6.0f,
            basePower = 120,
            unlockCostGold = 350,
        ),
        SkillSpec(
            id = "sk_aurelia_nova",
            heroId = "aurelia",
            name = "Solar Sanctum Pulse",
            description = "Restores 140 HP while scorching bosses with radiant light.",
            cooldownSec = 4.5f,
            basePower = 165,
            unlockCostGold = 0,
        ),
        SkillSpec(
            id = "sk_noctis_blink",
            heroId = "noctis",
            name = "Azure Twin Tempest",
            description = "Instant multi-hit dash flurry that ignores floor shockwaves.",
            cooldownSec = 3.0f,
            basePower = 195,
            unlockCostGold = 0,
        ),
        SkillSpec(
            id = "sk_lyris_star",
            heroId = "lyris",
            name = "Harmonic Starfall",
            description = "Channels amethyst starlight amplified by sustained vocal pitch.",
            cooldownSec = 3.8f,
            basePower = 205,
            unlockCostGold = 0,
        ),
    )

    val gearItems: List<GearItem> = listOf(
        GearItem(
            id = "wpn_runic_blade",
            name = "Runic Broadsword",
            slot = EquipSlot.WEAPON,
            atkBonus = 18,
            hpBonus = 60,
            speedBonus = 0.0f,
            priceGold = 0,
            description = "Standard azure-inlaid greatsword of the Sanctum Guard.",
        ),
        GearItem(
            id = "wpn_solar_staff",
            name = "Solar Aegis Rod",
            slot = EquipSlot.WEAPON,
            atkBonus = 28,
            hpBonus = 120,
            speedBonus = 0.03f,
            priceGold = 550,
            description = "Balances high magic power with extra guardian vitality.",
        ),
        GearItem(
            id = "wpn_sapphire_edge",
            name = "Twin Sapphire Edge",
            slot = EquipSlot.WEAPON,
            atkBonus = 36,
            hpBonus = 40,
            speedBonus = 0.09f,
            priceGold = 850,
            description = "Lightweight paired blades engineered for fast race placements.",
        ),
        GearItem(
            id = "arm_crimson_plate",
            name = "Vanguard Plate",
            slot = EquipSlot.ARMOR,
            atkBonus = 6,
            hpBonus = 180,
            speedBonus = 0.0f,
            priceGold = 0,
            description = "Red-and-gold articulated armor forged for colossus shockwaves.",
        ),
        GearItem(
            id = "arm_eclipse_mail",
            name = "Eclipse Rune Mail",
            slot = EquipSlot.ARMOR,
            atkBonus = 14,
            hpBonus = 340,
            speedBonus = 0.04f,
            priceGold = 720,
            description = "Amethyst-woven defensive mail built for Courtyard Ruin raids.",
        ),
        GearItem(
            id = "rel_arc_core",
            name = "Cyan Portal Sigil",
            slot = EquipSlot.RELIC,
            atkBonus = 10,
            hpBonus = 80,
            speedBonus = 0.04f,
            priceGold = 0,
            description = "Stabilizes stargate crossings and sharpens attack cadence.",
        ),
        GearItem(
            id = "rel_colossus_heart",
            name = "Violet Colossus Core",
            slot = EquipSlot.RELIC,
            atkBonus = 26,
            hpBonus = 200,
            speedBonus = 0.06f,
            priceGold = 950,
            description = "Condensed amethyst rune stone amplifying skill bursts.",
        ),
        GearItem(
            id = "con_arcane_elixir",
            name = "Arcane Elixir Pack (+2)",
            slot = EquipSlot.CONSUMABLE,
            atkBonus = 0,
            hpBonus = 0,
            speedBonus = 0.0f,
            priceGold = 240,
            description = "Adds 2 battle elixirs for instant HP recovery & shield.",
        ),
    )

    val regions: List<RegionStage> = listOf(
        RegionStage(
            id = "R1",
            name = "Arcane Sanctum",
            subtitle = "Training Gate & Crystal Hall",
            bossTitle = "Sanctum Construct",
            recommendedLevel = 1,
            rewardGold = 260,
            rewardGems = 8,
            corridorTarget = 0.45f,
            bossMaxHp = 1_450,
        ),
        RegionStage(
            id = "R2",
            name = "Courtyard Ruins",
            subtitle = "Mossy Pillars & Amethyst Doors",
            bossTitle = "Mini Boss: The Violet Colossus",
            recommendedLevel = 2,
            rewardGold = 420,
            rewardGems = 15,
            corridorTarget = 0.55f,
            bossMaxHp = 2_400,
        ),
        RegionStage(
            id = "R3",
            name = "Resonance Spire",
            subtitle = "Skyward Harmonic Bridge",
            bossTitle = "Skywarden Chronos",
            recommendedLevel = 5,
            rewardGold = 680,
            rewardGems = 24,
            corridorTarget = 0.60f,
            bossMaxHp = 3_400,
        ),
        RegionStage(
            id = "R4",
            name = "Void Citadel (EP12)",
            subtitle = "Shattered Sovereign Gate",
            bossTitle = "EP12: Abyssal Sovereign",
            recommendedLevel = 8,
            rewardGold = 1_100,
            rewardGems = 40,
            corridorTarget = 0.65f,
            bossMaxHp = 4_800,
        ),
    )

    val missions: List<MissionSpec> = listOf(
        MissionSpec(
            id = "m_first_run",
            title = "Breach Courtyard Ruins",
            description = "Complete 1 full run and defeat the Courtyard Boss.",
            targetCount = 1,
            rewardGold = 350,
            rewardGems = 12,
        ),
        MissionSpec(
            id = "m_boss_striker",
            title = "Colossus Breaker",
            description = "Land 12 hits against Mini Bosses or Raid Bosses.",
            targetCount = 12,
            rewardGold = 400,
            rewardGems = 15,
        ),
        MissionSpec(
            id = "m_shockwave_dancer",
            title = "Seismic Acrobat",
            description = "Jump or phase-dash through 3 boss attacks.",
            targetCount = 3,
            rewardGold = 320,
            rewardGems = 10,
        ),
        MissionSpec(
            id = "m_voice_harmonist",
            title = "Sustained Resonance",
            description = "Trigger 1 Voice-Reactive Overdrive or clear 3 stages.",
            targetCount = 1,
            rewardGold = 450,
            rewardGems = 20,
        ),
    )

    val codexEntries: List<CodexEntry> = listOf(
        CodexEntry(
            id = "cx_portal",
            category = "World",
            title = "Arcane Stargate Portal",
            summary = "Ancient cyan-runic gateway inside the Sanctum connecting Aethelgard realms.",
        ),
        CodexEntry(
            id = "cx_colossus",
            category = "Boss",
            title = "The Violet Colossus",
            summary = "Obsidian rune guardian guarding the Courtyard doors. Telegraphs seismic slams.",
        ),
        CodexEntry(
            id = "cx_sovereign",
            category = "Raid EP12",
            title = "Abyssal Sovereign",
            summary = "Horned colossus wielding a purple runic halberd behind the Citadel arch.",
        ),
        CodexEntry(
            id = "cx_sonic_dsp",
            category = "Audio Tech",
            title = "Sustained Pitch & Crest Guard",
            summary = "Measured mic pitch (YIN 16 Hz–94 kHz) rejects transient clicks before charging skills.",
        ),
    )

    fun findHero(id: String): HeroSpec = heroes.find { it.id == id } ?: heroes.first()

    fun findRegion(id: String): RegionStage = regions.find { it.id == id } ?: regions[1]

    fun findItem(id: String): GearItem? = gearItems.find { it.id == id }
}
