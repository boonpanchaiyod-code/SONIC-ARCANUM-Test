package com.sonicarcanum.pro.game

import com.sonicarcanum.pro.data.GameCatalog
import com.sonicarcanum.pro.model.EquipSlot
import com.sonicarcanum.pro.model.GameMode
import com.sonicarcanum.pro.model.HeroClassId
import com.sonicarcanum.pro.model.PlayerProgress
import com.sonicarcanum.pro.model.RunSimulationState
import com.sonicarcanum.pro.model.RunSummary
import com.sonicarcanum.pro.model.UniverseTier

data class ActionResult(
    val progress: PlayerProgress,
    val message: String,
    val success: Boolean = true,
)

object ProgressionManager {
    private const val MAX_SKILL_DECK = 5

    fun selectHero(progress: PlayerProgress, heroId: String): PlayerProgress {
        val hero = GameCatalog.findHero(heroId)
        return progress.copy(
            selectedHeroId = hero.id,
            selectedClass = hero.defaultClass,
        )
    }

    fun selectClass(progress: PlayerProgress, classId: HeroClassId): PlayerProgress =
        progress.copy(selectedClass = classId)

    fun selectMode(progress: PlayerProgress, mode: GameMode): PlayerProgress {
        val nextRegion = when {
            mode == GameMode.RAID -> "R4"
            mode == GameMode.TIME_ATTACK && progress.selectedRegionId == "R2" -> "R5"
            else -> progress.selectedRegionId
        }
        return progress.copy(selectedMode = mode, selectedRegionId = nextRegion)
    }

    fun selectUniverse(progress: PlayerProgress, tier: UniverseTier): PlayerProgress =
        progress.copy(selectedUniverse = tier)

    fun selectRegion(progress: PlayerProgress, regionId: String): ActionResult {
        if (regionId !in progress.unlockedRegions) {
            return ActionResult(
                progress = progress,
                message = "Clear previous continent first to unlock this gate.",
                success = false,
            )
        }
        return ActionResult(
            progress.copy(selectedRegionId = regionId),
            "Selected ${GameCatalog.findRegion(regionId).name}",
        )
    }

    fun toggleSkillInDeck(progress: PlayerProgress, skillId: String): ActionResult {
        val skill = GameCatalog.skills.find { it.id == skillId }
            ?: return ActionResult(progress, "Skill not found.", success = false)
        val deck = progress.equippedSkillDeck.toMutableSet()
        if (skillId in deck) {
            if (deck.size <= 1) {
                return ActionResult(progress, "Keep at least 1 skill equipped for the race.", success = false)
            }
            deck.remove(skillId)
            return ActionResult(progress.copy(equippedSkillDeck = deck), "Removed ${skill.name} from Race Deck")
        }
        if (deck.size >= MAX_SKILL_DECK) {
            return ActionResult(progress, "Skill Deck full (max $MAX_SKILL_DECK).", success = false)
        }
        deck.add(skillId)
        return ActionResult(progress.copy(equippedSkillDeck = deck), "Equipped ${skill.name} (${deck.size}/$MAX_SKILL_DECK)")
    }

    fun buyOrEquipItem(progress: PlayerProgress, itemId: String): ActionResult {
        val item = GameCatalog.findItem(itemId)
            ?: return ActionResult(progress, "Item not found.", success = false)

        if (item.slot == EquipSlot.CONSUMABLE) {
            if (progress.gold < item.priceGold) {
                return ActionResult(progress, "Not enough Arcane Gold (${item.priceGold}G needed).", success = false)
            }
            val updated = progress.copy(
                gold = progress.gold - item.priceGold,
                potionCount = (progress.potionCount + 2).coerceAtMost(99),
            )
            return ActionResult(updated, "Purchased ${item.name}! Potions: ${updated.potionCount}")
        }

        val current = if (item.id in progress.ownedItemIds) {
            progress
        } else {
            if (progress.gold < item.priceGold) {
                return ActionResult(progress, "Need ${item.priceGold}G to forge ${item.name}.", success = false)
            }
            progress.copy(
                gold = progress.gold - item.priceGold,
                ownedItemIds = progress.ownedItemIds + item.id,
            )
        }

        val equipped = when (item.slot) {
            EquipSlot.WEAPON -> current.copy(equippedWeaponId = item.id)
            EquipSlot.ARMOR -> current.copy(equippedArmorId = item.id)
            EquipSlot.RELIC -> current.copy(equippedRelicId = item.id)
            EquipSlot.CONSUMABLE -> current
        }
        return ActionResult(equipped, "Equipped ${item.name}")
    }

    fun upgradeSkill(progress: PlayerProgress, skillId: String): ActionResult {
        val skill = GameCatalog.skills.find { it.id == skillId }
            ?: return ActionResult(progress, "Skill not found.", success = false)
        val curLevel = progress.skillLevels[skillId] ?: 0
        val cost = if (curLevel == 0) maxOf(200, skill.unlockCostGold) else curLevel * 220
        if (progress.gold < cost) {
            return ActionResult(progress, "Need ${cost}G to upgrade ${skill.name}.", success = false)
        }
        val nextMap = progress.skillLevels.toMutableMap().apply { put(skillId, curLevel + 1) }
        val updatedDeck = if (progress.equippedSkillDeck.size < MAX_SKILL_DECK) {
            progress.equippedSkillDeck + skillId
        } else {
            progress.equippedSkillDeck
        }
        return ActionResult(
            progress = progress.copy(
                gold = progress.gold - cost,
                skillLevels = nextMap,
                equippedSkillDeck = updatedDeck,
            ),
            message = "${skill.name} upgraded to Lv.${curLevel + 1}!",
        )
    }

    fun applyRunOutcome(
        progress: PlayerProgress,
        finalState: RunSimulationState,
        summary: RunSummary,
    ): PlayerProgress {
        var xp = progress.xp + summary.rewardXp
        var level = progress.level
        while (xp >= level * 200 && level < 99) {
            xp -= level * 200
            level += 1
        }

        val unlocked = progress.unlockedRegions.toMutableSet()
        if (summary.victory) {
            when (finalState.region.id) {
                "R1" -> unlocked.add("R2")
                "R2" -> unlocked.add("R3")
                "R5" -> unlocked.add("R3")
                "R3" -> unlocked.add("R4")
            }
        }
        if (level >= 5) unlocked.add("R4")

        val missionUpdates = progress.missionCounts.toMutableMap()
        if (summary.victory) {
            missionUpdates["m_first_run"] = (missionUpdates["m_first_run"] ?: 0) + 1
        }
        missionUpdates["m_boss_striker"] = (missionUpdates["m_boss_striker"] ?: 0) + finalState.hitsLanded
        missionUpdates["m_shockwave_dancer"] = (missionUpdates["m_shockwave_dancer"] ?: 0) + finalState.shockwavesDodged
        val voiceOrClear = finalState.voiceLocksTriggered + if (summary.victory) 1 else 0
        missionUpdates["m_voice_harmonist"] = (missionUpdates["m_voice_harmonist"] ?: 0) + voiceOrClear

        return progress.copy(
            level = level,
            xp = xp,
            potionCount = finalState.potionsRemaining,
            unlockedRegions = unlocked,
            missionCounts = missionUpdates,
            totalRunsCleared = progress.totalRunsCleared + if (summary.victory) 1 else 0,
            bestStyleScore = maxOf(progress.bestStyleScore, summary.styleScore),
            lastRewardClaimed = false,
        )
    }

    fun claimRunRewards(progress: PlayerProgress, summary: RunSummary): PlayerProgress {
        if (progress.lastRewardClaimed) return progress
        return progress.copy(
            gold = progress.gold + summary.rewardGold,
            gems = progress.gems + summary.rewardGems,
            potionCount = (progress.potionCount + summary.bonusPotionAwarded).coerceAtMost(99),
            lastRewardClaimed = true,
        )
    }

    fun claimMission(progress: PlayerProgress, missionId: String): ActionResult {
        val spec = GameCatalog.missions.find { it.id == missionId }
            ?: return ActionResult(progress, "Mission unavailable.", success = false)
        if (missionId in progress.claimedMissions) {
            return ActionResult(progress, "Mission already claimed.", success = false)
        }
        val count = progress.missionCounts[missionId] ?: 0
        if (count < spec.targetCount) {
            return ActionResult(progress, "Progress $count/${spec.targetCount} — keep battling!", success = false)
        }
        val updated = progress.copy(
            gold = progress.gold + spec.rewardGold,
            gems = progress.gems + spec.rewardGems,
            claimedMissions = progress.claimedMissions + missionId,
        )
        return ActionResult(updated, "Claimed +${spec.rewardGold}G and +${spec.rewardGems} Gems!")
    }
}
