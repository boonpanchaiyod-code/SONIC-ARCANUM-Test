package com.sonicarcanum.pro.data

import com.sonicarcanum.pro.model.PlayerProgress

/**
 * Pure Kotlin key-value codec so persistence can be thoroughly unit-tested on JVM
 * without relying on Android framework stubs or external serialization dependencies.
 */
object ProgressCodec {
    fun encode(progress: PlayerProgress): String {
        val entries = listOf(
            "pilotName" to sanitize(progress.pilotName),
            "level" to progress.level.toString(),
            "xp" to progress.xp.toString(),
            "gold" to progress.gold.toString(),
            "gems" to progress.gems.toString(),
            "selectedHeroId" to progress.selectedHeroId,
            "selectedClass" to progress.selectedClass.name,
            "selectedMode" to progress.selectedMode.name,
            "selectedUniverse" to progress.selectedUniverse.name,
            "selectedRegionId" to progress.selectedRegionId,
            "unlockedRegions" to progress.unlockedRegions.joinToString(","),
            "ownedItemIds" to progress.ownedItemIds.joinToString(","),
            "equippedWeaponId" to progress.equippedWeaponId,
            "equippedArmorId" to progress.equippedArmorId,
            "equippedRelicId" to progress.equippedRelicId,
            "potionCount" to progress.potionCount.toString(),
            "skillLevels" to progress.skillLevels.entries.joinToString(",") { "${it.key}:${it.value}" },
            "equippedSkillDeck" to progress.equippedSkillDeck.joinToString(","),
            "missionCounts" to progress.missionCounts.entries.joinToString(",") { "${it.key}:${it.value}" },
            "claimedMissions" to progress.claimedMissions.joinToString(","),
            "micReactiveEnabled" to progress.micReactiveEnabled.toString(),
            "micConsentAccepted" to progress.micConsentAccepted.toString(),
            "autoRunDefault" to progress.autoRunDefault.toString(),
            "totalRunsCleared" to progress.totalRunsCleared.toString(),
            "bestStyleScore" to progress.bestStyleScore.toString(),
        )
        return entries.joinToString("\n") { "${it.first}=${it.second}" }
    }

    fun decode(raw: String?): PlayerProgress {
        if (raw.isNullOrBlank()) return PlayerProgress()
        val map = mutableMapOf<String, String>()
        raw.lineSequence().forEach { line ->
            val idx = line.indexOf('=')
            if (idx > 0) {
                map[line.substring(0, idx)] = line.substring(idx + 1)
            }
        }
        val defaults = PlayerProgress()
        return PlayerProgress(
            pilotName = map["pilotName"]?.takeIf { it.isNotBlank() } ?: defaults.pilotName,
            isOfflinePrototypeAccount = true,
            level = map["level"]?.toIntOrNull()?.coerceIn(1, 99) ?: defaults.level,
            xp = map["xp"]?.toIntOrNull()?.coerceAtLeast(0) ?: defaults.xp,
            gold = map["gold"]?.toIntOrNull()?.coerceAtLeast(0) ?: defaults.gold,
            gems = map["gems"]?.toIntOrNull()?.coerceAtLeast(0) ?: defaults.gems,
            selectedHeroId = map["selectedHeroId"] ?: defaults.selectedHeroId,
            selectedClass = parseEnum(map["selectedClass"], defaults.selectedClass),
            selectedMode = parseEnum(map["selectedMode"], defaults.selectedMode),
            selectedUniverse = parseEnum(map["selectedUniverse"], defaults.selectedUniverse),
            selectedRegionId = map["selectedRegionId"] ?: defaults.selectedRegionId,
            unlockedRegions = parseSet(map["unlockedRegions"], defaults.unlockedRegions),
            ownedItemIds = parseSet(map["ownedItemIds"], defaults.ownedItemIds),
            equippedWeaponId = map["equippedWeaponId"] ?: defaults.equippedWeaponId,
            equippedArmorId = map["equippedArmorId"] ?: defaults.equippedArmorId,
            equippedRelicId = map["equippedRelicId"] ?: defaults.equippedRelicId,
            potionCount = map["potionCount"]?.toIntOrNull()?.coerceIn(0, 99) ?: defaults.potionCount,
            skillLevels = parseIntMap(map["skillLevels"], defaults.skillLevels),
            equippedSkillDeck = parseSet(map["equippedSkillDeck"], defaults.equippedSkillDeck)
                .ifEmpty { defaults.equippedSkillDeck },
            missionCounts = parseIntMap(map["missionCounts"], defaults.missionCounts),
            claimedMissions = parseSet(map["claimedMissions"], defaults.claimedMissions),
            micReactiveEnabled = map["micReactiveEnabled"]?.toBooleanStrictOrNull() ?: defaults.micReactiveEnabled,
            micConsentAccepted = map["micConsentAccepted"]?.toBooleanStrictOrNull() ?: defaults.micConsentAccepted,
            autoRunDefault = map["autoRunDefault"]?.toBooleanStrictOrNull() ?: defaults.autoRunDefault,
            totalRunsCleared = map["totalRunsCleared"]?.toIntOrNull()?.coerceAtLeast(0) ?: defaults.totalRunsCleared,
            bestStyleScore = map["bestStyleScore"]?.toIntOrNull()?.coerceAtLeast(0) ?: defaults.bestStyleScore,
        )
    }

    private fun sanitize(input: String): String =
        input.replace("=", "_").replace("\n", " ").trim().take(28)

    private inline fun <reified T : Enum<T>> parseEnum(name: String?, fallback: T): T {
        if (name.isNullOrBlank()) return fallback
        return runCatching { enumValueOf<T>(name) }.getOrDefault(fallback)
    }

    private fun parseSet(raw: String?, fallback: Set<String>): Set<String> {
        if (raw == null) return fallback
        return raw.split(",").map { it.trim() }.filter { it.isNotEmpty() }.toSet()
    }

    private fun parseIntMap(raw: String?, fallback: Map<String, Int>): Map<String, Int> {
        if (raw == null) return fallback
        if (raw.isBlank()) return emptyMap()
        val out = mutableMapOf<String, Int>()
        raw.split(",").forEach { pair ->
            val parts = pair.split(":")
            if (parts.size == 2) {
                val value = parts[1].toIntOrNull()
                if (parts[0].isNotBlank() && value != null) {
                    out[parts[0].trim()] = value
                }
            }
        }
        return out
    }
}
