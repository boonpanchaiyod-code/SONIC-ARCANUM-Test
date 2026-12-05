package com.sonicarcanum.pro.game

import com.sonicarcanum.pro.data.GameCatalog
import com.sonicarcanum.pro.model.BossActionPhase
import com.sonicarcanum.pro.model.FloatingNumber
import com.sonicarcanum.pro.model.GameMode
import com.sonicarcanum.pro.model.HazardObstacle
import com.sonicarcanum.pro.model.PartyRacerState
import com.sonicarcanum.pro.model.PlayerProgress
import com.sonicarcanum.pro.model.RunPhase
import com.sonicarcanum.pro.model.RunSimulationState
import com.sonicarcanum.pro.model.RunSummary
import com.sonicarcanum.pro.model.SkillBoxPickup
import com.sonicarcanum.pro.model.SkillRarity
import com.sonicarcanum.pro.model.VoiceLinkSnapshot
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Pure deterministic gameplay simulation for Sonic Arcanum Runner.
 * Includes Mystery '?' Skill Box pickups, D-S Rarity reveals, Frozen CC, Combo meter,
 * Countdown gate, Runner-to-Boss combat, and optional sustained voice overdrive.
 */
object GameEngine {
    private var nextFxId = 1

    fun createRun(
        progress: PlayerProgress,
        modeOverride: GameMode? = null,
        withCountdown: Boolean = false,
    ): RunSimulationState {
        val mode = modeOverride ?: progress.selectedMode
        val region = GameCatalog.findRegion(progress.selectedRegionId)
        val hero = GameCatalog.findHero(progress.selectedHeroId)
        val weapon = GameCatalog.findItem(progress.equippedWeaponId)
        val armor = GameCatalog.findItem(progress.equippedArmorId)
        val relic = GameCatalog.findItem(progress.equippedRelicId)

        val maxHp = hero.baseHp +
            progress.selectedClass.bonusHp +
            (weapon?.hpBonus ?: 0) +
            (armor?.hpBonus ?: 0) +
            (relic?.hpBonus ?: 0) +
            (progress.level - 1) * 35

        val scale = progress.selectedUniverse.enemyScale * if (mode == GameMode.RAID) 1.35f else 1.0f
        val bossHp = (region.bossMaxHp * scale).roundToInt()

        val party = GameCatalog.heroes.mapIndexed { idx, member ->
            PartyRacerState(
                heroId = member.id,
                name = member.name.substringBefore(" ").uppercase(),
                progress = if (member.id == hero.id) 0.04f else 0.03f - idx * 0.004f,
                rank = idx + 1,
                accentHex = member.accentHex,
            )
        }

        val initialObstacles = listOf(
            HazardObstacle(id = 1, xNorm = 0.20f, lane = 0, type = "Void Rift"),
            HazardObstacle(id = 2, xNorm = 0.34f, lane = -1, type = "Amethyst Spike"),
            HazardObstacle(id = 3, xNorm = 0.48f, lane = 1, type = "Rune Barrier"),
        )
        val initialSkillBoxes = listOf(
            SkillBoxPickup(id = 1, xNorm = 0.14f, lane = 0),
            SkillBoxPickup(id = 2, xNorm = 0.39f, lane = 0),
        )
        val initialSkill = GameCatalog.skills.firstOrNull { it.id in progress.equippedSkillDeck }
            ?: GameCatalog.findSkill("sk_ignis_burst")

        return RunSimulationState(
            mode = mode,
            region = region,
            hero = hero,
            phase = RunPhase.CORRIDOR,
            readyCountdownSec = if (withCountdown) 1.5f else 0f,
            autoRun = progress.autoRunDefault,
            playerHp = maxHp,
            playerMaxHp = maxHp,
            potionsRemaining = progress.potionCount,
            bossHp = bossHp,
            bossMaxHp = bossHp,
            activeSkillName = initialSkill.name,
            activeSkillRarity = initialSkill.rarity,
            partyRanks = party,
            obstacles = initialObstacles,
            skillBoxes = initialSkillBoxes,
            combatLog = if (withCountdown) "READY? Prepare for ${region.name}!" else "Run into ${region.name}!",
        )
    }

    fun skipCountdown(state: RunSimulationState): RunSimulationState =
        state.copy(readyCountdownSec = 0f, combatLog = "GO! Sprint through ${state.region.name}!")

    fun step(
        state: RunSimulationState,
        rawDtSec: Float,
        progress: PlayerProgress,
        voice: VoiceLinkSnapshot = VoiceLinkSnapshot(),
    ): RunSimulationState {
        if (state.phase == RunPhase.VICTORY || state.phase == RunPhase.DEFEAT) return state
        val dt = rawDtSec.coerceIn(0f, 0.05f)
        if (state.readyCountdownSec > 0f) {
            val remaining = max(0f, state.readyCountdownSec - dt)
            return state.copy(
                readyCountdownSec = remaining,
                combatLog = if (remaining <= 0f) "GO! Sprint forward!" else "READY? Starting gate opening...",
            )
        }
        var s = tickTimersAndPhysics(state, dt, progress)
        s = collectSkillBoxes(s, progress)
        s = updateVoiceResonance(s, dt, progress, voice)
        s = advanceCorridorOrBoss(s, dt, progress)
        s = updatePartyRanks(s, dt)
        return s
    }

    fun toggleAutoRun(state: RunSimulationState): RunSimulationState =
        state.copy(autoRun = !state.autoRun)

    fun steerLane(state: RunSimulationState, delta: Float): RunSimulationState =
        state.copy(playerLane = (state.playerLane + delta).coerceIn(-1f, 1f))

    fun triggerJump(state: RunSimulationState): RunSimulationState {
        if (state.playerJumpY > 0.02f || state.phase == RunPhase.VICTORY || state.phase == RunPhase.DEFEAT) {
            return state
        }
        return state.copy(
            playerJumpVy = 3.6f,
            styleScore = state.styleScore + 5,
            combatLog = "Vaulted cleanly!",
        )
    }

    fun triggerDash(state: RunSimulationState, progress: PlayerProgress): RunSimulationState {
        if (state.dashCooldownSec > 0f || state.phase == RunPhase.VICTORY || state.phase == RunPhase.DEFEAT) {
            return state
        }
        val cd = 1.6f * progress.selectedClass.dashCooldownFactor
        val bonusProgress = if (state.phase == RunPhase.CORRIDOR) 0.045f else 0f
        return state.copy(
            dashTimerSec = 0.45f,
            dashCooldownSec = cd,
            distanceProgress = (state.distanceProgress + bonusProgress).coerceAtMost(1f),
            styleScore = state.styleScore + 12,
            combatLog = "Arcane Dash (i-frames active)",
        )
    }

    fun triggerAttack(state: RunSimulationState, progress: PlayerProgress): RunSimulationState {
        if (state.attackCooldownSec > 0f || state.phase == RunPhase.VICTORY || state.phase == RunPhase.DEFEAT) {
            return state
        }
        val dmg = computeAttackDamage(progress, state, multiplier = 1.0f)
        val isCrit = state.dashTimerSec > 0f || state.overdriveTimerSec > 0f
        val nextBossHp = if (state.phase == RunPhase.BOSS_ARENA) {
            (state.bossHp - dmg).coerceAtLeast(0)
        } else {
            state.bossHp
        }
        val fx = FloatingNumber(nextFxId++, if (isCrit) "$dmg!" else "$dmg", 0.50f, 0.36f, isCrit, 0.75f)
        val nextPhase = if (nextBossHp <= 0 && state.phase == RunPhase.BOSS_ARENA) RunPhase.VICTORY else state.phase
        return state.copy(
            attackCooldownSec = 0.38f,
            slashFxTimerSec = 0.25f,
            bossHp = nextBossHp,
            phase = nextPhase,
            comboCount = state.comboCount + 1,
            comboResetTimerSec = 3.2f,
            hitsLanded = state.hitsLanded + if (state.phase == RunPhase.BOSS_ARENA) 1 else 0,
            styleScore = state.styleScore + if (state.phase == RunPhase.BOSS_ARENA) 18 else 6,
            floatingNumbers = (state.floatingNumbers + fx).takeLast(6),
            combatLog = if (state.phase == RunPhase.BOSS_ARENA) "Slash dealt $dmg damage!" else "Runic slash (+$dmg force)",
        )
    }

    fun triggerSkill(state: RunSimulationState, progress: PlayerProgress): RunSimulationState {
        if (state.skillCooldownSec > 0f || state.phase == RunPhase.VICTORY || state.phase == RunPhase.DEFEAT) {
            return state
        }
        val rarityMul = state.activeSkillRarity.powerMultiplier
        val dmg = computeAttackDamage(progress, state, multiplier = 1.45f * rarityMul)
        val healAmt = if (progress.selectedHeroId == "aurelia" || state.mode == GameMode.TEAM) 120 else 0
        val nextHp = (state.playerHp + healAmt).coerceAtMost(state.playerMaxHp)
        val isFreeze = state.activeSkillName.contains("Cryo", ignoreCase = true)
        val nextFrozenSec = if (isFreeze && state.phase == RunPhase.BOSS_ARENA) 2.4f else state.bossFrozenSec
        val nextBossHp = if (state.phase == RunPhase.BOSS_ARENA) (state.bossHp - dmg).coerceAtLeast(0) else state.bossHp
        val fxText = if (isFreeze) "FROZEN! $dmg" else "[${state.activeSkillRarity.grade}] $dmg!"
        val fx = FloatingNumber(nextFxId++, fxText, 0.48f, 0.28f, true, 0.95f)
        val nextPhase = if (nextBossHp <= 0 && state.phase == RunPhase.BOSS_ARENA) RunPhase.VICTORY else state.phase
        return state.copy(
            skillCooldownSec = 3.4f,
            slashFxTimerSec = 0.42f,
            shieldTimerSec = max(state.shieldTimerSec, 2.0f),
            bossFrozenSec = nextFrozenSec,
            playerHp = nextHp,
            bossHp = nextBossHp,
            phase = nextPhase,
            comboCount = state.comboCount + 2,
            comboResetTimerSec = 3.5f,
            hitsLanded = state.hitsLanded + if (state.phase == RunPhase.BOSS_ARENA) 2 else 0,
            styleScore = state.styleScore + 48,
            floatingNumbers = (state.floatingNumbers + fx).takeLast(6),
            combatLog = "[${state.activeSkillRarity.grade}] ${state.activeSkillName} hit for $dmg!",
        )
    }

    fun useItem(state: RunSimulationState, progress: PlayerProgress): RunSimulationState {
        if (state.potionsRemaining <= 0 || state.phase == RunPhase.VICTORY || state.phase == RunPhase.DEFEAT) {
            return state
        }
        val healFactor = if (progress.selectedHeroId == "aurelia") 0.38f else 0.30f
        val healAmt = (state.playerMaxHp * healFactor).roundToInt()
        val fx = FloatingNumber(nextFxId++, "+$healAmt HP", 0.36f, 0.64f, false, 0.85f)
        return state.copy(
            potionsRemaining = state.potionsRemaining - 1,
            playerHp = (state.playerHp + healAmt).coerceAtMost(state.playerMaxHp),
            shieldTimerSec = max(state.shieldTimerSec, 2.6f),
            styleScore = state.styleScore + 15,
            floatingNumbers = (state.floatingNumbers + fx).takeLast(6),
            combatLog = "Arcane Elixir restored +$healAmt HP & Shield!",
        )
    }

    fun buildSummary(state: RunSimulationState, progress: PlayerProgress): RunSummary {
        val victory = state.phase == RunPhase.VICTORY
        val playerRank = state.partyRanks.find { it.heroId == state.hero.id }?.rank ?: 1
        val tierMul = progress.selectedUniverse.rewardMultiplier
        val rankMul = when (playerRank) {
            1 -> 1.25f
            2 -> 1.10f
            else -> 1.0f
        }
        val baseGold = if (victory) state.region.rewardGold else (state.region.rewardGold * 0.25f).roundToInt()
        val gold = (baseGold * tierMul * rankMul).roundToInt() + (state.shockwavesDodged * 15)
        val gems = if (victory) (state.region.rewardGems * tierMul).roundToInt() else 2
        val xp = if (victory) 180 + state.survivalWave * 45 else 45
        val potionAward = if (victory && playerRank == 1) 1 else 0
        return RunSummary(
            victory = victory,
            mode = state.mode,
            regionName = state.region.name,
            elapsedSec = state.elapsedSec,
            rankPlacement = playerRank,
            styleScore = state.styleScore,
            maxCombo = state.comboCount,
            hitsLanded = state.hitsLanded,
            shockwavesDodged = state.shockwavesDodged,
            skillBoxesCollected = state.skillBoxesCollected,
            rewardGold = gold,
            rewardGems = gems,
            rewardXp = xp,
            bonusPotionAwarded = potionAward,
        )
    }

    private fun tickTimersAndPhysics(
        state: RunSimulationState,
        dt: Float,
        progress: PlayerProgress,
    ): RunSimulationState {
        var jumpY = state.playerJumpY + state.playerJumpVy * dt
        var jumpVy = state.playerJumpVy - 11.5f * dt
        if (jumpY <= 0f) {
            jumpY = 0f
            jumpVy = 0f
        }

        val speedMul = if (state.mode == GameMode.TIME_ATTACK) 1.18f else 1.0f
        val stepDist = if (state.phase == RunPhase.CORRIDOR && state.autoRun) {
            val speedBonus = state.hero.baseSpeed * progress.selectedClass.speedFactor * speedMul *
                (1f + (GameCatalog.findItem(progress.equippedWeaponId)?.speedBonus ?: 0f))
            dt * 0.085f * speedBonus
        } else {
            0f
        }

        val nextComboTimer = max(0f, state.comboResetTimerSec - dt)
        val nextCombo = if (nextComboTimer == 0f) 0 else state.comboCount
        val nextFloats = state.floatingNumbers
            .map { it.copy(ttlSec = it.ttlSec - dt, yNorm = it.yNorm - dt * 0.14f) }
            .filter { it.ttlSec > 0f }

        return state.copy(
            elapsedSec = state.elapsedSec + dt,
            playerJumpY = jumpY,
            playerJumpVy = jumpVy,
            dashTimerSec = max(0f, state.dashTimerSec - dt),
            dashCooldownSec = max(0f, state.dashCooldownSec - dt),
            attackCooldownSec = max(0f, state.attackCooldownSec - dt),
            skillCooldownSec = max(0f, state.skillCooldownSec - dt),
            shieldTimerSec = max(0f, state.shieldTimerSec - dt),
            slashFxTimerSec = max(0f, state.slashFxTimerSec - dt),
            overdriveTimerSec = max(0f, state.overdriveTimerSec - dt),
            bossFrozenSec = max(0f, state.bossFrozenSec - dt),
            skillRevealTimerSec = max(0f, state.skillRevealTimerSec - dt),
            comboResetTimerSec = nextComboTimer,
            comboCount = nextCombo,
            distanceProgress = (state.distanceProgress + stepDist).coerceAtMost(1.0f),
            floatingNumbers = nextFloats,
        )
    }

    private fun collectSkillBoxes(state: RunSimulationState, progress: PlayerProgress): RunSimulationState {
        if (state.phase != RunPhase.CORRIDOR) return state
        val deckSkills = progress.equippedSkillDeck
            .map { GameCatalog.findSkill(it) }
            .ifEmpty { listOf(GameCatalog.findSkill("sk_ignis_burst")) }
        var collected = state.skillBoxesCollected
        var nextName = state.activeSkillName
        var nextRarity = state.activeSkillRarity
        var revealSec = state.skillRevealTimerSec
        var cdReset = state.skillCooldownSec
        var nextLog = state.combatLog
        val updatedBoxes = state.skillBoxes.map { box ->
            val laneOk = abs(state.playerLane - box.lane) < 0.7f
            if (box.active && laneOk && state.distanceProgress >= box.xNorm) {
                val chosen = deckSkills[collected % deckSkills.size]
                collected += 1
                nextName = chosen.name
                nextRarity = if (collected % 2 == 0) SkillRarity.S else chosen.rarity
                revealSec = 2.6f
                cdReset = 0f
                nextLog = "Mystery Box -> [${nextRarity.grade}] $nextName Ready!"
                box.copy(active = false)
            } else {
                box
            }
        }
        return state.copy(
            skillBoxes = updatedBoxes,
            skillBoxesCollected = collected,
            activeSkillName = nextName,
            activeSkillRarity = nextRarity,
            skillRevealTimerSec = revealSec,
            skillCooldownSec = cdReset,
            combatLog = nextLog,
        )
    }

    private fun updateVoiceResonance(
        state: RunSimulationState,
        dt: Float,
        progress: PlayerProgress,
        voice: VoiceLinkSnapshot,
    ): RunSimulationState {
        if (!progress.micReactiveEnabled || !voice.isSustainedLocked) return state
        val gainRate = if (progress.selectedHeroId == "lyris") 52f else 40f
        val nextCharge = state.resonanceCharge + gainRate * dt
        if (nextCharge >= 100f) {
            val burstDmg = computeAttackDamage(progress, state, multiplier = 2.4f)
            val nextBossHp = if (state.phase == RunPhase.BOSS_ARENA) {
                (state.bossHp - burstDmg).coerceAtLeast(0)
            } else {
                state.bossHp
            }
            val nextPhase = if (nextBossHp <= 0 && state.phase == RunPhase.BOSS_ARENA) RunPhase.VICTORY else state.phase
            val fx = FloatingNumber(nextFxId++, "SONIC ${burstDmg}!", 0.52f, 0.25f, true, 1.0f)
            return state.copy(
                resonanceCharge = 0f,
                overdriveTimerSec = 4.0f,
                shieldTimerSec = max(state.shieldTimerSec, 2.5f),
                bossHp = nextBossHp,
                phase = nextPhase,
                voiceLocksTriggered = state.voiceLocksTriggered + 1,
                styleScore = state.styleScore + 65,
                floatingNumbers = (state.floatingNumbers + fx).takeLast(6),
                combatLog = "Voice Resonance Burst [${voice.measuredNoteLabel}]! ($burstDmg)",
            )
        }
        return state.copy(resonanceCharge = nextCharge.coerceIn(0f, 100f))
    }

    private fun advanceCorridorOrBoss(
        state: RunSimulationState,
        dt: Float,
        progress: PlayerProgress,
    ): RunSimulationState {
        if (state.phase == RunPhase.CORRIDOR) {
            var hp = state.playerHp
            var dodged = state.shockwavesDodged
            val updatedObs = state.obstacles.map { obs ->
                if (obs.active && state.distanceProgress >= obs.xNorm) {
                    val laneMatch = abs(state.playerLane - obs.lane) < 0.55f
                    val safe = state.playerJumpY > 0.25f || state.dashTimerSec > 0f || state.shieldTimerSec > 0f
                    if (laneMatch && !safe) {
                        hp = (hp - 75).coerceAtLeast(0)
                    } else {
                        dodged += 1
                    }
                    obs.copy(active = false)
                } else {
                    obs
                }
            }
            if (hp <= 0) {
                return state.copy(
                    playerHp = 0,
                    phase = RunPhase.DEFEAT,
                    obstacles = updatedObs,
                    combatLog = "Defeated in stage hazards!",
                )
            }
            if (state.distanceProgress >= state.region.corridorTarget) {
                return state.copy(
                    playerHp = hp,
                    shockwavesDodged = dodged,
                    obstacles = updatedObs,
                    phase = RunPhase.BOSS_ARENA,
                    bossPhase = BossActionPhase.IDLE,
                    bossPhaseTimerSec = 1.6f,
                    combatLog = "Sealed doors shattered — ${state.region.bossTitle} appears!",
                )
            }
            return state.copy(playerHp = hp, shockwavesDodged = dodged, obstacles = updatedObs)
        }
        if (state.phase == RunPhase.BOSS_ARENA) return stepBossAi(state, dt, progress)
        return state
    }

    private fun stepBossAi(
        state: RunSimulationState,
        dt: Float,
        progress: PlayerProgress,
    ): RunSimulationState {
        if (state.bossFrozenSec > 0f) {
            return state.copy(combatLog = "Boss FROZEN (${state.bossFrozenSec.toInt() + 1}s) — Attack now!")
        }
        val nextTimer = state.bossPhaseTimerSec - dt
        if (nextTimer > 0f) {
            val orbX = if (state.bossOrbActive) (state.bossOrbX - dt * 0.72f) else state.bossOrbX
            return state.copy(bossPhaseTimerSec = nextTimer, bossOrbX = orbX)
        }
        val raged = state.bossHp < state.bossMaxHp / 2
        val windupSec = if (raged) 0.78f else 1.0f
        return when (state.bossPhase) {
            BossActionPhase.IDLE, BossActionPhase.RECOVER -> {
                val nextAttack = if (state.hitsLanded % 2 == 0) {
                    BossActionPhase.WINDUP_SLAM
                } else {
                    BossActionPhase.WINDUP_ORB
                }
                val label = if (nextAttack == BossActionPhase.WINDUP_SLAM) {
                    "WARNING: Seismic Slam — JUMP!"
                } else {
                    "WARNING: Amethyst Void Orb — DASH!"
                }
                state.copy(bossPhase = nextAttack, bossPhaseTimerSec = windupSec, combatLog = label)
            }
            BossActionPhase.WINDUP_SLAM -> {
                val safe = state.playerJumpY > 0.22f || state.dashTimerSec > 0f || state.shieldTimerSec > 0f
                val dmg = if (safe) 0 else (115 * progress.selectedUniverse.enemyScale).roundToInt()
                val nextHp = (state.playerHp - dmg).coerceAtLeast(0)
                val log = if (safe) "Shockwave evaded (+35 Style)!" else "Hit by Seismic Slam (-$dmg HP)!"
                state.copy(
                    bossPhase = BossActionPhase.ACTIVE_SLAM,
                    bossPhaseTimerSec = 0.55f,
                    playerHp = nextHp,
                    phase = if (nextHp <= 0) RunPhase.DEFEAT else state.phase,
                    shockwavesDodged = state.shockwavesDodged + if (safe) 1 else 0,
                    styleScore = state.styleScore + if (safe) 35 else 0,
                    combatLog = log,
                )
            }
            BossActionPhase.WINDUP_ORB -> {
                val safe = state.dashTimerSec > 0f || state.shieldTimerSec > 0f || abs(state.playerLane) > 0.5f
                val dmg = if (safe) 0 else (95 * progress.selectedUniverse.enemyScale).roundToInt()
                val nextHp = (state.playerHp - dmg).coerceAtLeast(0)
                state.copy(
                    bossPhase = BossActionPhase.ACTIVE_ORB,
                    bossPhaseTimerSec = 0.65f,
                    bossOrbActive = true,
                    bossOrbX = 0.85f,
                    playerHp = nextHp,
                    phase = if (nextHp <= 0) RunPhase.DEFEAT else state.phase,
                    shockwavesDodged = state.shockwavesDodged + if (safe) 1 else 0,
                    styleScore = state.styleScore + if (safe) 30 else 0,
                    combatLog = if (safe) "Phased through Void Orb!" else "Struck by Void Orb (-$dmg HP)!",
                )
            }
            BossActionPhase.ACTIVE_SLAM, BossActionPhase.ACTIVE_ORB -> state.copy(
                bossPhase = BossActionPhase.RECOVER,
                bossPhaseTimerSec = if (raged) 0.9f else 1.25f,
                bossOrbActive = false,
                combatLog = "Colossus recovering — strike now!",
            )
        }
    }

    private fun updatePartyRanks(state: RunSimulationState, dt: Float): RunSimulationState {
        if (state.partyRanks.isEmpty()) return state
        val updated = state.partyRanks.mapIndexed { idx, member ->
            val targetProgress = if (member.heroId == state.hero.id) {
                val bossContrib = if (state.phase == RunPhase.BOSS_ARENA) {
                    (1f - (state.bossHp.toFloat() / state.bossMaxHp.coerceAtLeast(1))) * 0.45f
                } else {
                    0f
                }
                (state.distanceProgress * 0.55f + bossContrib).coerceIn(0f, 1f)
            } else {
                val aiPace = 0.044f + idx * 0.004f
                (member.progress + dt * aiPace).coerceIn(0f, 0.96f)
            }
            member.copy(progress = targetProgress)
        }
        val sorted = updated.sortedByDescending { it.progress }
        val ranked = sorted.mapIndexed { index, item -> item.copy(rank = index + 1) }
        return state.copy(partyRanks = ranked)
    }

    private fun computeAttackDamage(
        progress: PlayerProgress,
        state: RunSimulationState,
        multiplier: Float,
    ): Int {
        val weaponAtk = GameCatalog.findItem(progress.equippedWeaponId)?.atkBonus ?: 0
        val armorAtk = GameCatalog.findItem(progress.equippedArmorId)?.atkBonus ?: 0
        val relicAtk = GameCatalog.findItem(progress.equippedRelicId)?.atkBonus ?: 0
        val base = state.hero.baseAtk + progress.selectedClass.bonusAtk + weaponAtk + armorAtk + relicAtk +
            (progress.level - 1) * 5
        val dashBoost = if (state.dashTimerSec > 0f && state.hero.id == "ignis") 1.15f else 1.0f
        val overdriveBoost = if (state.overdriveTimerSec > 0f) 1.35f else 1.0f
        return (base * multiplier * dashBoost * overdriveBoost).roundToInt()
    }
}
