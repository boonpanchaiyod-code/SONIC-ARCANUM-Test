package com.sonicarcanum.pro.game

import com.sonicarcanum.pro.data.ProgressCodec
import com.sonicarcanum.pro.model.BossActionPhase
import com.sonicarcanum.pro.model.GameMode
import com.sonicarcanum.pro.model.HeroClassId
import com.sonicarcanum.pro.model.PlayerProgress
import com.sonicarcanum.pro.model.RunPhase
import com.sonicarcanum.pro.model.UniverseTier
import com.sonicarcanum.pro.model.VoiceLinkSnapshot
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GameEngineAndProgressionTest {

    @Test
    fun corridorAdvancesToBossArenaAndCollectsSkillBoxes() {
        var run = GameEngine.createRun(PlayerProgress(selectedRegionId = "R1", autoRunDefault = true))
        assertEquals(RunPhase.CORRIDOR, run.phase)

        repeat(240) {
            run = GameEngine.step(run, 0.05f, PlayerProgress())
            if (run.phase == RunPhase.CORRIDOR && run.obstacles.any { it.active }) {
                run = GameEngine.triggerJump(run)
            }
        }
        assertEquals(RunPhase.BOSS_ARENA, run.phase)
        assertTrue("Expected mystery ? skill box pickups", run.skillBoxesCollected >= 1)
    }

    @Test
    fun countdownGateBlocksAdvanceUntilFinishedOrSkipped() {
        val progress = PlayerProgress(selectedRegionId = "R5", selectedMode = GameMode.TIME_ATTACK)
        val gated = GameEngine.createRun(progress, withCountdown = true)
        assertTrue(gated.readyCountdownSec > 0f)

        val stillGated = GameEngine.step(gated, 0.05f, progress)
        assertEquals(0f, stillGated.distanceProgress, 0.0001f)

        val skipped = GameEngine.skipCountdown(stillGated)
        assertEquals(0f, skipped.readyCountdownSec, 0.0001f)
        val running = GameEngine.step(skipped, 0.05f, progress)
        assertTrue(running.distanceProgress > 0f)
    }

    @Test
    fun cryoFreezeHaltsBossWindupAndSkillDefeatsBoss() {
        val progress = PlayerProgress(selectedHeroId = "lyris", selectedRegionId = "R2")
        var run = GameEngine.createRun(progress).copy(
            phase = RunPhase.BOSS_ARENA,
            bossHp = 900,
            bossPhase = BossActionPhase.WINDUP_SLAM,
            bossPhaseTimerSec = 0.03f,
            activeSkillName = "Cryo Crystal Cage",
        )
        run = GameEngine.triggerSkill(run, progress)
        assertTrue("Expected bossFrozenSec > 0", run.bossFrozenSec > 0f)

        val afterStep = GameEngine.step(run, 0.05f, progress)
        assertEquals(BossActionPhase.WINDUP_SLAM, afterStep.bossPhase)
        assertEquals(afterStep.playerMaxHp, afterStep.playerHp)

        val lethal = afterStep.copy(bossHp = 120, skillCooldownSec = 0f)
        val won = GameEngine.triggerSkill(lethal, progress)
        assertEquals(RunPhase.VICTORY, won.phase)
    }

    @Test
    fun bossSeismicSlamDamagesGroundedHeroAndIsDodgedByJump() {
        val progress = PlayerProgress(selectedRegionId = "R2")
        val grounded = GameEngine.createRun(progress).copy(
            phase = RunPhase.BOSS_ARENA,
            bossPhase = BossActionPhase.WINDUP_SLAM,
            bossPhaseTimerSec = 0.02f,
            playerJumpY = 0f,
            dashTimerSec = 0f,
            shieldTimerSec = 0f,
        )
        val afterHit = GameEngine.step(grounded, 0.04f, progress)
        assertTrue(afterHit.playerHp < grounded.playerMaxHp)

        val airborne = grounded.copy(playerJumpY = 0.5f)
        val afterDodge = GameEngine.step(airborne, 0.04f, progress)
        assertEquals(airborne.playerMaxHp, afterDodge.playerHp)
        assertEquals(1, afterDodge.shockwavesDodged)
    }

    @Test
    fun unSustainedVoiceInputNeverTriggersOverdriveBurst() {
        val progress = PlayerProgress(micReactiveEnabled = true, selectedHeroId = "lyris")
        val base = GameEngine.createRun(progress).copy(phase = RunPhase.BOSS_ARENA)
        val unLockedVoice = VoiceLinkSnapshot(
            isMicActive = true,
            isSustainedLocked = false,
            measuredNoteLabel = "C7",
            measuredHz = 2093.0,
        )
        val next = GameEngine.step(base, 0.05f, progress, unLockedVoice)
        assertEquals(0f, next.resonanceCharge, 0.001f)
        assertEquals(0, next.voiceLocksTriggered)

        val lockedVoice = unLockedVoice.copy(isSustainedLocked = true)
        var charged = next
        repeat(60) {
            charged = GameEngine.step(charged, 0.05f, progress, lockedVoice)
        }
        assertTrue(charged.voiceLocksTriggered >= 1)
    }

    @Test
    fun progressionDeckShopEquipMissionAndCodecRoundTripWork() {
        val start = PlayerProgress(gold = 2_000, selectedHeroId = "ignis")
        val deckToggled = ProgressionManager.toggleSkillInDeck(start, "sk_lyris_star")
        assertTrue(deckToggled.success)
        assertTrue("sk_lyris_star" in deckToggled.progress.equippedSkillDeck)

        val heroSwitched = ProgressionManager.selectHero(deckToggled.progress, "noctis")
        assertEquals("noctis", heroSwitched.selectedHeroId)
        assertEquals(HeroClassId.BLADE_DANCER, heroSwitched.selectedClass)

        val bought = ProgressionManager.buyOrEquipItem(heroSwitched, "wpn_sapphire_edge")
        assertTrue(bought.success)
        assertEquals("wpn_sapphire_edge", bought.progress.equippedWeaponId)
        assertTrue(bought.progress.gold < heroSwitched.gold)

        val modeRaid = ProgressionManager.selectMode(
            ProgressionManager.selectUniverse(bought.progress, UniverseTier.ECLIPSE),
            GameMode.RAID,
        )
        assertEquals("R4", modeRaid.selectedRegionId)

        val encoded = ProgressCodec.encode(modeRaid)
        val decoded = ProgressCodec.decode(encoded)
        assertEquals(modeRaid.selectedHeroId, decoded.selectedHeroId)
        assertEquals(modeRaid.equippedSkillDeck, decoded.equippedSkillDeck)
        assertEquals(modeRaid.equippedWeaponId, decoded.equippedWeaponId)
        assertEquals(modeRaid.selectedUniverse, decoded.selectedUniverse)
        assertEquals(modeRaid.gold, decoded.gold)

        val runWin = GameEngine.createRun(decoded.copy(selectedRegionId = "R2"))
            .copy(phase = RunPhase.VICTORY, hitsLanded = 15, shockwavesDodged = 4, elapsedSec = 24f)
        val summary = GameEngine.buildSummary(runWin, decoded)
        val afterOutcome = ProgressionManager.applyRunOutcome(decoded, runWin, summary)
        assertTrue("R3" in afterOutcome.unlockedRegions)

        val claimed = ProgressionManager.claimMission(afterOutcome, "m_first_run")
        assertTrue(claimed.success)
        assertFalse(ProgressCodec.decode(null).unlockedRegions.isEmpty())
    }
}
