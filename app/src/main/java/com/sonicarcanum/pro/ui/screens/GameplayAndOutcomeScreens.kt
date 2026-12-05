package com.sonicarcanum.pro.ui.screens

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.CardGiftcard
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sonicarcanum.pro.R
import com.sonicarcanum.pro.model.BossActionPhase
import com.sonicarcanum.pro.model.GameRoute
import com.sonicarcanum.pro.model.PartyRacerState
import com.sonicarcanum.pro.model.RunPhase
import com.sonicarcanum.pro.model.RunSimulationState
import com.sonicarcanum.pro.ui.GameUiState
import com.sonicarcanum.pro.ui.GameViewModel
import com.sonicarcanum.pro.ui.components.HeroAvatar
import com.sonicarcanum.pro.ui.components.bossDrawableFor
import com.sonicarcanum.pro.ui.theme.AmberPrimary
import com.sonicarcanum.pro.ui.theme.CyanAccent
import com.sonicarcanum.pro.ui.theme.EmeraldLock
import com.sonicarcanum.pro.ui.theme.LabBg
import com.sonicarcanum.pro.ui.theme.LabBorder
import com.sonicarcanum.pro.ui.theme.LabSurface
import com.sonicarcanum.pro.ui.theme.RoseAlert
import com.sonicarcanum.pro.ui.theme.TextMuted
import com.sonicarcanum.pro.ui.theme.TextPrimary
import java.util.Locale

@Composable
fun GameplayScreen(
    uiState: GameUiState,
    vm: GameViewModel,
    onRequestMic: () -> Unit,
) {
    val run = uiState.activeRun ?: return
    val voice = uiState.voiceSnapshot

    Box(modifier = Modifier.fillMaxSize().background(LabBg)) {
        Image(
            painter = painterResource(id = R.drawable.arena_courtyard_ruins),
            contentDescription = run.region.name,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize(),
        )
        Box(modifier = Modifier.fillMaxSize().background(Color(0x66060914)))

        ArenaCanvasLayer(run = run, modifier = Modifier.fillMaxSize())

        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .padding(10.dp),
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            GameplayTopHud(run = run, onPause = vm::togglePause)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top,
            ) {
                PartyRankStrip(ranks = run.partyRanks)
                Column(horizontalAlignment = Alignment.End, verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    if (run.comboCount > 1) {
                        Text(
                            text = "${run.comboCount} COMBO",
                            color = AmberPrimary,
                            fontSize = 13.sp,
                            fontWeight = FontWeight.ExtraBold,
                            modifier = Modifier
                                .background(Color(0xCC1E1032), RoundedCornerShape(8.dp))
                                .border(1.dp, AmberPrimary, RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                        )
                    }
                    if (run.skillRevealTimerSec > 0f) {
                        Text(
                            text = "SKILL: [${run.activeSkillRarity.grade}] ${run.activeSkillName}",
                            color = Color(run.activeSkillRarity.colorHex),
                            fontSize = 11.sp,
                            fontWeight = FontWeight.ExtraBold,
                            modifier = Modifier
                                .background(Color(0xCC0D1426), RoundedCornerShape(8.dp))
                                .border(1.dp, Color(run.activeSkillRarity.colorHex), RoundedCornerShape(8.dp))
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                        )
                    }
                    if (uiState.progress.micReactiveEnabled) {
                        VoiceResonanceBadge(
                            note = voice.measuredNoteLabel,
                            hz = voice.measuredHz,
                            charge = run.resonanceCharge,
                            onTapMic = onRequestMic,
                        )
                    }
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = run.combatLog,
                    color = AmberPrimary,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier
                        .background(Color(0xBB07090E), RoundedCornerShape(8.dp))
                        .padding(horizontal = 10.dp, vertical = 4.dp),
                )
                GameplayBottomControls(run = run, vm = vm)
            }
        }

        if (run.readyCountdownSec > 0f) {
            CountdownGateOverlay(
                remainingSec = run.readyCountdownSec,
                onSkip = vm::skipCountdown,
            )
        } else if (uiState.isPaused) {
            PauseModal(
                onResume = vm::togglePause,
                onRestart = { vm.startRun() },
                onExitHub = { vm.navigateBack() },
            )
        }
    }
}

@Composable
private fun GameplayTopHud(run: RunSimulationState, onPause: () -> Unit) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Top,
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("● REC", color = RoseAlert, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                Text(
                    text = String.format(Locale.US, "00:%05.2f", run.elapsedSec),
                    color = TextPrimary,
                    fontSize = 13.sp,
                    fontFamily = FontFamily.Monospace,
                    fontWeight = FontWeight.Bold,
                )
                IconButton(onClick = onPause, modifier = Modifier.size(28.dp)) {
                    Icon(Icons.Rounded.Pause, contentDescription = "Pause", tint = TextPrimary)
                }
            }
            val bossPct = (run.bossHp.toFloat() / run.bossMaxHp.coerceAtLeast(1)).coerceIn(0f, 1f)
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(Color(0xCC160920), RoundedCornerShape(8.dp))
                    .border(1.dp, RoseAlert.copy(alpha = 0.7f), RoundedCornerShape(8.dp))
                    .padding(6.dp),
            ) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(run.region.bossTitle.uppercase(), color = TextPrimary, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                    Text("${(bossPct * 100).toInt()}%", color = AmberPrimary, fontSize = 10.sp, fontFamily = FontFamily.Monospace)
                }
                LinearProgressIndicator(
                    progress = { bossPct },
                    modifier = Modifier.fillMaxWidth().height(7.dp),
                    color = RoseAlert,
                    trackColor = LabBg,
                )
            }
        }
        Spacer(modifier = Modifier.width(8.dp))
        RadarMinimap(run = run)
    }
}

@Composable
private fun RadarMinimap(run: RunSimulationState) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            modifier = Modifier
                .size(66.dp)
                .clip(CircleShape)
                .background(Color(0xCC071222))
                .border(2.dp, CyanAccent.copy(alpha = 0.7f), CircleShape),
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val playerY = size.height * (0.85f - run.distanceProgress * 0.65f)
                val playerX = size.width * (0.5f + run.playerLane * 0.25f)
                drawCircle(color = RoseAlert, radius = 6f, center = Offset(size.width * 0.5f, size.height * 0.20f))
                drawCircle(color = CyanAccent, radius = 5f, center = Offset(playerX, playerY))
            }
        }
        Text(run.region.name.uppercase(), color = TextPrimary, fontSize = 8.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun PartyRankStrip(ranks: List<PartyRacerState>) {
    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
        ranks.take(4).forEach { racer ->
            Row(
                modifier = Modifier
                    .background(Color(0xAA070A12), RoundedCornerShape(8.dp))
                    .border(1.dp, Color(racer.accentHex).copy(alpha = 0.65f), RoundedCornerShape(8.dp))
                    .padding(horizontal = 6.dp, vertical = 3.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("${racer.rank}", color = AmberPrimary, fontSize = 10.sp, fontWeight = FontWeight.ExtraBold)
                Spacer(modifier = Modifier.width(4.dp))
                HeroAvatar(heroId = racer.heroId, accentHex = racer.accentHex, size = 22.dp)
                Spacer(modifier = Modifier.width(4.dp))
                Text(racer.name, color = TextPrimary, fontSize = 9.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun VoiceResonanceBadge(note: String, hz: Double, charge: Float, onTapMic: () -> Unit) {
    Column(
        modifier = Modifier
            .background(Color(0xCC061622), RoundedCornerShape(10.dp))
            .border(1.dp, CyanAccent, RoundedCornerShape(10.dp))
            .clickable(onClick = onTapMic)
            .padding(8.dp),
        horizontalAlignment = Alignment.End,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Mic, contentDescription = null, tint = CyanAccent, modifier = Modifier.size(14.dp))
            Text(" $note (${hz.toInt()} Hz)", color = TextPrimary, fontSize = 10.sp, fontFamily = FontFamily.Monospace)
        }
        Text("Resonance ${charge.toInt()}%", color = EmeraldLock, fontSize = 10.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun ArenaCanvasLayer(run: RunSimulationState, modifier: Modifier = Modifier) {
    Box(modifier = modifier) {
        if (run.phase == RunPhase.BOSS_ARENA) {
            val isWindup = run.bossPhase == BossActionPhase.WINDUP_SLAM ||
                run.bossPhase == BossActionPhase.WINDUP_ORB
            Image(
                painter = painterResource(id = bossDrawableFor(run.region.id)),
                contentDescription = run.region.bossTitle,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 128.dp)
                    .size(164.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .border(
                        width = if (isWindup) 3.dp else 1.dp,
                        color = if (run.bossPhase == BossActionPhase.IDLE) Color(0xFF9333EA) else RoseAlert,
                        shape = RoundedCornerShape(18.dp),
                    ),
            )
        }

        Canvas(modifier = Modifier.fillMaxSize()) {
            val laneCenterX = size.width * (0.5f + run.playerLane * 0.24f)
            val baseGroundY = size.height * 0.72f
            val heroY = baseGroundY - run.playerJumpY * 140f

            if (run.phase == RunPhase.BOSS_ARENA &&
                (run.bossPhase == BossActionPhase.WINDUP_SLAM || run.bossPhase == BossActionPhase.ACTIVE_SLAM)
            ) {
                val ringColor = if (run.bossPhase == BossActionPhase.ACTIVE_SLAM) RoseAlert else AmberPrimary
                drawOval(
                    color = ringColor.copy(alpha = 0.45f),
                    topLeft = Offset(size.width * 0.12f, baseGroundY - 12f),
                    size = Size(size.width * 0.76f, 44f),
                    style = Stroke(width = 5f),
                )
            }

            if (run.bossOrbActive) {
                val orbY = baseGroundY - 30f
                drawCircle(
                    color = Color(0xFFA855F7),
                    radius = 22f,
                    center = Offset(size.width * run.bossOrbX.coerceIn(0.1f, 0.9f), orbY),
                )
            }

            run.obstacles.filter { it.active }.forEach { obs ->
                val rel = (obs.xNorm - run.distanceProgress)
                if (rel in -0.02f..0.28f) {
                    val ox = size.width * (0.5f + obs.lane * 0.24f)
                    val oy = size.height * (0.42f + (1f - rel / 0.28f) * 0.28f)
                    drawRect(
                        color = Color(0xFFC084FC),
                        topLeft = Offset(ox - 24f, oy - 20f),
                        size = Size(48f, 32f),
                    )
                }
            }

            run.skillBoxes.filter { it.active }.forEach { box ->
                val rel = (box.xNorm - run.distanceProgress)
                if (rel in -0.02f..0.32f) {
                    val bx = size.width * (0.5f + box.lane * 0.24f)
                    val by = size.height * (0.40f + (1f - rel / 0.32f) * 0.28f)
                    drawRect(
                        color = AmberPrimary,
                        topLeft = Offset(bx - 18f, by - 18f),
                        size = Size(36f, 36f),
                    )
                    drawRect(
                        color = CyanAccent,
                        topLeft = Offset(bx - 18f, by - 18f),
                        size = Size(36f, 36f),
                        style = Stroke(width = 3f),
                    )
                }
            }

            if (run.bossFrozenSec > 0f && run.phase == RunPhase.BOSS_ARENA) {
                drawCircle(
                    color = CyanAccent.copy(alpha = 0.45f),
                    radius = 96f,
                    center = Offset(size.width * 0.5f, size.height * 0.28f),
                    style = Stroke(width = 6f),
                )
            }

            if (run.shieldTimerSec > 0f) {
                drawCircle(
                    color = CyanAccent.copy(alpha = 0.35f),
                    radius = 44f,
                    center = Offset(laneCenterX, heroY),
                    style = Stroke(width = 4f),
                )
            }

            val heroAccent = Color(run.hero.accentHex)
            drawCircle(color = heroAccent, radius = 24f, center = Offset(laneCenterX, heroY))
            if (run.slashFxTimerSec > 0f) {
                drawArc(
                    color = CyanAccent,
                    startAngle = 200f,
                    sweepAngle = 140f,
                    useCenter = false,
                    topLeft = Offset(laneCenterX - 68f, heroY - 76f),
                    size = Size(136f, 112f),
                    style = Stroke(width = 7f),
                )
            }
        }

        run.floatingNumbers.forEach { fx ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(top = (fx.yNorm * 480).dp),
                contentAlignment = Alignment.TopCenter,
            ) {
                Text(
                    text = fx.text,
                    color = if (fx.isCrit) AmberPrimary else TextPrimary,
                    fontSize = if (fx.isCrit) 24.sp else 20.sp,
                    fontWeight = FontWeight.ExtraBold,
                )
            }
        }
    }
}

@Composable
private fun GameplayBottomControls(run: RunSimulationState, vm: GameViewModel) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Bottom,
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            val hpPct = (run.playerHp.toFloat() / run.playerMaxHp.coerceAtLeast(1)).coerceIn(0f, 1f)
            Text("HP ${run.playerHp}/${run.playerMaxHp}", color = EmeraldLock, fontSize = 11.sp, fontWeight = FontWeight.Bold)
            LinearProgressIndicator(
                progress = { hpPct },
                modifier = Modifier.fillMaxWidth().height(8.dp),
                color = EmeraldLock,
                trackColor = LabBg,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                OutlinedButton(onClick = { vm.steerRunLane(-0.5f) }) { Text("<", color = TextPrimary) }
                OutlinedButton(onClick = { vm.steerRunLane(0.5f) }) { Text(">", color = TextPrimary) }
                OutlinedButton(onClick = vm::toggleRunAutoRun) {
                    Text(
                        text = if (run.autoRun) "AUTO ON" else "AUTO OFF",
                        color = if (run.autoRun) EmeraldLock else AmberPrimary,
                        fontSize = 10.sp,
                    )
                }
            }
        }

        Spacer(modifier = Modifier.width(8.dp))

        Column(verticalArrangement = Arrangement.spacedBy(6.dp), horizontalAlignment = Alignment.End) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                ArcadeCircleButton("ATK", CyanAccent, onClick = vm::triggerAttack)
                ArcadeCircleButton(
                    label = if (run.skillCooldownSec > 0f) String.format(Locale.US, "%.1f", run.skillCooldownSec) else "SKILL",
                    accent = Color(0xFFA855F7),
                    onClick = vm::triggerSkill,
                )
                ArcadeCircleButton("ITEM ${run.potionsRemaining}", Color(0xFFF472B6), onClick = vm::usePotion)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                ArcadeCircleButton("JUMP", CyanAccent, icon = Icons.Rounded.KeyboardArrowUp, onClick = vm::triggerJump)
                ArcadeCircleButton(
                    label = if (run.dashCooldownSec > 0f) String.format(Locale.US, "%.1f", run.dashCooldownSec) else "DASH",
                    accent = AmberPrimary,
                    icon = Icons.Rounded.Bolt,
                    onClick = vm::triggerDash,
                )
            }
        }
    }
}

@Composable
private fun ArcadeCircleButton(
    label: String,
    accent: Color,
    icon: androidx.compose.ui.graphics.vector.ImageVector? = null,
    onClick: () -> Unit,
) {
    Column(
        modifier = Modifier
            .size(56.dp)
            .clip(CircleShape)
            .background(Color(0xDD0C1222))
            .border(2.dp, accent, CircleShape)
            .clickable(onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        if (icon != null) {
            Icon(icon, contentDescription = label, tint = accent, modifier = Modifier.size(18.dp))
        }
        Text(label, color = TextPrimary, fontSize = 9.sp, fontWeight = FontWeight.ExtraBold)
    }
}

@Composable
private fun PauseModal(onResume: () -> Unit, onRestart: () -> Unit, onExitHub: () -> Unit) {
    Box(
        modifier = Modifier.fillMaxSize().background(Color(0xBB03050A)),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth(0.84f)
                .background(LabSurface, RoundedCornerShape(14.dp))
                .border(1.dp, CyanAccent, RoundedCornerShape(14.dp))
                .padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Text("RUN PAUSED", color = AmberPrimary, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
            Button(
                onClick = onResume,
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = CyanAccent, contentColor = LabBg),
            ) {
                Text("RESUME", fontWeight = FontWeight.Bold)
            }
            OutlinedButton(onClick = onRestart, modifier = Modifier.fillMaxWidth()) {
                Text("RESTART RUN", color = TextPrimary)
            }
            OutlinedButton(onClick = onExitHub, modifier = Modifier.fillMaxWidth()) {
                Text("RETURN TO HUB", color = RoseAlert)
            }
        }
    }
}

@Composable
fun ResultsScreen(uiState: GameUiState, vm: GameViewModel) {
    val summary = uiState.lastSummary ?: return
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .padding(20.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Text(
            text = if (summary.victory) "BOSS SHATTERED · VICTORY" else "RUN FAILED · RETREAT",
            color = if (summary.victory) EmeraldLock else RoseAlert,
            fontSize = 22.sp,
            fontWeight = FontWeight.ExtraBold,
        )
        Spacer(modifier = Modifier.height(12.dp))
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(LabSurface, RoundedCornerShape(12.dp))
                .border(1.dp, LabBorder, RoundedCornerShape(12.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text("Region: ${summary.regionName} (${summary.mode.label})", color = TextPrimary)
            Text("Race Placement: #${summary.rankPlacement}", color = AmberPrimary, fontWeight = FontWeight.Bold)
            Text(String.format(Locale.US, "Clear Time: %.2fs", summary.elapsedSec), color = CyanAccent)
            Text(
                text = "Style ${summary.styleScore} · Max Combo ${summary.maxCombo} · ? Boxes ${summary.skillBoxesCollected}",
                color = TextMuted,
            )
            Text("Hits Landed: ${summary.hitsLanded} · Attacks Dodged: ${summary.shockwavesDodged}", color = TextMuted)
        }
        Spacer(modifier = Modifier.height(16.dp))
        Button(
            onClick = { vm.navigate(GameRoute.REWARDS) },
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = ButtonDefaults.buttonColors(containerColor = AmberPrimary, contentColor = LabBg),
        ) {
            Text("OPEN REWARD VAULT", fontWeight = FontWeight.ExtraBold)
        }
    }
}

@Composable
private fun CountdownGateOverlay(remainingSec: Float, onSkip: () -> Unit) {
    val digit = kotlin.math.ceil((remainingSec * 2f).toDouble()).toInt().coerceIn(1, 3)
    Box(
        modifier = Modifier.fillMaxSize().background(Color(0x99040712)),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Text("READY?", color = CyanAccent, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold)
            Text("$digit", color = AmberPrimary, fontSize = 68.sp, fontWeight = FontWeight.ExtraBold)
            OutlinedButton(onClick = onSkip) {
                Text("SKIP >>", color = TextPrimary, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun RewardsScreen(uiState: GameUiState, vm: GameViewModel) {
    val summary = uiState.lastSummary ?: return
    val claimed = uiState.progress.lastRewardClaimed
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .padding(20.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        Icon(Icons.Rounded.CardGiftcard, contentDescription = null, tint = AmberPrimary, modifier = Modifier.size(60.dp))
        Spacer(modifier = Modifier.height(10.dp))
        Text("ARCANE REWARD CHEST", color = TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.ExtraBold)
        Spacer(modifier = Modifier.height(12.dp))
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(LabSurface, RoundedCornerShape(12.dp))
                .border(1.dp, AmberPrimary, RoundedCornerShape(12.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text("+${summary.rewardGold} Arcane Gold", color = AmberPrimary, fontWeight = FontWeight.Bold, fontSize = 16.sp)
            Text("+${summary.rewardGems} Resonance Gems", color = CyanAccent, fontWeight = FontWeight.Bold, fontSize = 15.sp)
            Text("+${summary.rewardXp} Pilot XP (Lv.${uiState.progress.level})", color = EmeraldLock, fontSize = 13.sp)
            if (summary.bonusPotionAwarded > 0) {
                Text("+${summary.bonusPotionAwarded} Bonus Arcane Elixir (1ST Place!)", color = Color(0xFFF472B6))
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
        Button(
            onClick = {
                vm.claimLastRewards()
                vm.navigate(GameRoute.MAIN_HUB)
            },
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = ButtonDefaults.buttonColors(containerColor = EmeraldLock, contentColor = LabBg),
        ) {
            Text(if (claimed) "RETURN TO HUB" else "CLAIM & RETURN TO HUB", fontWeight = FontWeight.ExtraBold)
        }
        Spacer(modifier = Modifier.height(8.dp))
        OutlinedButton(onClick = {
            if (!claimed) vm.claimLastRewards()
            vm.startRun()
        }, modifier = Modifier.fillMaxWidth()) {
            Text("PLAY AGAIN", color = CyanAccent, fontWeight = FontWeight.Bold)
        }
    }
}
