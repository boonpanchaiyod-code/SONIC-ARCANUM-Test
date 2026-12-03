package com.sonicarcanum.pro.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sonicarcanum.pro.model.GameRoute
import com.sonicarcanum.pro.ui.GameUiState
import com.sonicarcanum.pro.ui.GameViewModel
import com.sonicarcanum.pro.ui.components.HeroAvatar
import com.sonicarcanum.pro.ui.components.ScreenTopBar
import com.sonicarcanum.pro.ui.components.ToastBanner
import com.sonicarcanum.pro.ui.theme.AmberPrimary
import com.sonicarcanum.pro.ui.theme.CyanAccent
import com.sonicarcanum.pro.ui.theme.EmeraldLock
import com.sonicarcanum.pro.ui.theme.LabBg
import com.sonicarcanum.pro.ui.theme.LabBorder
import com.sonicarcanum.pro.ui.theme.LabSurface
import com.sonicarcanum.pro.ui.theme.RoseAlert
import com.sonicarcanum.pro.ui.theme.TextMuted
import com.sonicarcanum.pro.ui.theme.TextPrimary

@Composable
fun SettingsScreen(uiState: GameUiState, vm: GameViewModel) {
    var confirmReset by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("SETTINGS", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        ToastBanner(message = uiState.toastMessage, onDismiss = vm::clearToast)

        SettingSwitchRow(
            title = "Auto-Run Enabled by Default",
            subtitle = "Runs forward automatically along the Courtyard corridor.",
            checked = uiState.progress.autoRunDefault,
            onToggle = { vm.toggleAutoRunDefault() },
        )
        SettingSwitchRow(
            title = "Voice-Reactive Resonance (Optional)",
            subtitle = "Uses live on-device microphone YIN pitch detection (sustained notes only).",
            checked = uiState.progress.micReactiveEnabled,
            onToggle = { vm.toggleMicReactive(!uiState.progress.micReactiveEnabled) },
        )

        OutlinedButton(onClick = { vm.navigate(GameRoute.SONIC_STUDIO) }, modifier = Modifier.fillMaxWidth()) {
            Text("OPEN SONIC ARCANUM AUDIO LAB", color = CyanAccent, fontWeight = FontWeight.Bold)
        }
        OutlinedButton(onClick = { vm.navigate(GameRoute.PRIVACY_POLICY) }, modifier = Modifier.fillMaxWidth()) {
            Text("PRIVACY POLICY & DATA SAFETY", color = TextPrimary)
        }
        OutlinedButton(onClick = { vm.navigate(GameRoute.HELP_SUPPORT) }, modifier = Modifier.fillMaxWidth()) {
            Text("HELP & CONTROLS GUIDE", color = AmberPrimary)
        }

        if (!confirmReset) {
            OutlinedButton(onClick = { confirmReset = true }, modifier = Modifier.fillMaxWidth()) {
                Text("RESET LOCAL SAVE DATA", color = RoseAlert)
            }
        } else {
            Button(
                onClick = {
                    vm.resetLocalSave()
                    confirmReset = false
                },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = RoseAlert, contentColor = LabBg),
            ) {
                Text("CONFIRM ERASE LOCAL PROGRESS", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun SettingSwitchRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onToggle: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(LabSurface, RoundedCornerShape(10.dp))
            .border(1.dp, LabBorder, RoundedCornerShape(10.dp))
            .padding(12.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
            Text(title, color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
            Text(subtitle, color = TextMuted, fontSize = 11.sp)
        }
        Switch(
            checked = checked,
            onCheckedChange = { onToggle() },
            colors = SwitchDefaults.colors(checkedThumbColor = EmeraldLock),
        )
    }
}

@Composable
fun ProfileScreen(uiState: GameUiState, vm: GameViewModel) {
    val p = uiState.progress
    val hero = com.sonicarcanum.pro.data.GameCatalog.findHero(p.selectedHeroId)
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("GUARDIAN PROFILE", p.gold, p.gems, vm::navigateBack)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(LabSurface, RoundedCornerShape(12.dp))
                .border(1.dp, CyanAccent, RoundedCornerShape(12.dp))
                .padding(14.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            HeroAvatar(heroId = hero.id, accentHex = hero.accentHex, size = 60.dp)
            Spacer(modifier = Modifier.width(12.dp))
            Column {
                Text(p.pilotName, color = TextPrimary, fontSize = 18.sp, fontWeight = FontWeight.ExtraBold)
                Text("Lv.${p.level} · XP ${p.xp}/${p.level * 200}", color = AmberPrimary, fontSize = 12.sp)
                Text("Offline Local Prototype Account", color = CyanAccent, fontSize = 11.sp)
            }
        }
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(LabSurface, RoundedCornerShape(12.dp))
                .border(1.dp, LabBorder, RoundedCornerShape(12.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Text("Total Runs Cleared: ${p.totalRunsCleared}", color = TextPrimary, fontSize = 13.sp)
            Text("Best Style Score: ${p.bestStyleScore}", color = EmeraldLock, fontSize = 13.sp)
            Text("Unlocked Realms: ${p.unlockedRegions.size}/4", color = CyanAccent, fontSize = 13.sp)
        }
        Button(
            onClick = { vm.navigate(GameRoute.LOGIN) },
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = AmberPrimary, contentColor = LabBg),
        ) {
            Text("EDIT CALLSIGN / SWITCH PILOT", fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun HelpSupportScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("HELP & VOCAL SAFETY", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        InfoCard(
            title = "Combat & Runner Controls",
            body = "Keep AUTO RUN ON to sprint forward automatically, use < / > to shift lanes, " +
                "JUMP over Violet Colossus Seismic Slams, and DASH through Amethyst Void Orbs using invulnerability frames.",
        )
        InfoCard(
            title = "Optional Voice Resonance & Safety",
            body = "The microphone feature is 100% optional. Only sustained vocal notes pass the crest guard to charge " +
                "Resonance Overdrive. Stop immediately if you feel vocal fatigue, hoarseness, or throat strain.",
        )
        Button(
            onClick = { vm.navigate(GameRoute.SONIC_STUDIO) },
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = CyanAccent, contentColor = LabBg),
        ) {
            Text("OPEN SONIC ARCANUM AUDIO STUDIO", fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun PrivacyPolicyScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("PRIVACY & DATA SAFETY", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        InfoCard(
            title = "On-Device Audio Processing Only",
            body = "Microphone input (RECORD_AUDIO) is analyzed strictly in device RAM to estimate pitch (Hz) and note " +
                "stability. No audio recordings are written to disk or transmitted to any server.",
        )
        InfoCard(
            title = "Offline Save & Zero Tracking",
            body = "All hero progression, gold, gems, and equipment save locally inside private Android app preferences. " +
                "This app uses zero analytics SDKs, zero ad networks, and zero internet telemetry.",
        )
    }
}

@Composable
private fun InfoCard(title: String, body: String) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(LabSurface, RoundedCornerShape(12.dp))
            .border(1.dp, LabBorder, RoundedCornerShape(12.dp))
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Text(title, color = AmberPrimary, fontWeight = FontWeight.Bold, fontSize = 14.sp)
        Text(body, color = TextPrimary, fontSize = 12.sp, lineHeight = 18.sp)
    }
}
