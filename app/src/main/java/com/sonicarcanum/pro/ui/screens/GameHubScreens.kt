package com.sonicarcanum.pro.ui.screens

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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.HelpOutline
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Book
import androidx.compose.material.icons.rounded.CardGiftcard
import androidx.compose.material.icons.rounded.Flag
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.ShoppingCart
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sonicarcanum.pro.R
import com.sonicarcanum.pro.data.GameCatalog
import com.sonicarcanum.pro.model.GameMode
import com.sonicarcanum.pro.model.GameRoute
import com.sonicarcanum.pro.model.UniverseTier
import com.sonicarcanum.pro.ui.GameUiState
import com.sonicarcanum.pro.ui.GameViewModel
import com.sonicarcanum.pro.ui.HubOverlayTab
import com.sonicarcanum.pro.ui.components.ArcanePortalOverlay
import com.sonicarcanum.pro.ui.components.CurrencyPills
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
fun StartupSplashScreen(onSkip: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .padding(24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = CyanAccent, modifier = Modifier.size(56.dp))
            Text("SONIC ARCANUM", color = TextPrimary, fontSize = 24.sp, fontWeight = FontWeight.ExtraBold)
            Text("Initializing Local Save & Audio DSP Engine...", color = TextMuted, fontSize = 12.sp)
            OutlinedButton(onClick = onSkip) {
                Text("SKIP", color = AmberPrimary)
            }
        }
    }
}

@Composable
fun StudioIntroScreen(onContinue: () -> Unit) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF050814))
            .safeDrawingPadding()
            .padding(24.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
            Text("SONIC ARCANUM LAB", color = AmberPrimary, fontSize = 14.sp, fontFamily = FontFamily.Monospace)
            Text("PORTRAIT 9:16 GAME STUDIO", color = TextPrimary, fontSize = 22.sp, fontWeight = FontWeight.Bold)
            Text("Playable by Touch · Optional Pitch-Reactive Magic", color = CyanAccent, fontSize = 12.sp)
            Spacer(modifier = Modifier.height(8.dp))
            Button(onClick = onContinue, colors = ButtonDefaults.buttonColors(containerColor = CyanAccent)) {
                Text("ENTER TITLE", color = LabBg, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun TitleScreen(uiState: GameUiState, vm: GameViewModel) {
    Box(modifier = Modifier.fillMaxSize()) {
        Image(
            painter = painterResource(id = R.drawable.hub_arcane_sanctum),
            contentDescription = "Arcane Sanctum",
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize(),
        )
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Brush.verticalGradient(listOf(Color(0xAA050814), Color(0x55050814), Color(0xEE050814)))),
        )
        ArcanePortalOverlay()

        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .padding(24.dp),
            verticalArrangement = Arrangement.SpaceBetween,
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text("VER 1.0 · OFFLINE BUILD", color = CyanAccent, fontSize = 11.sp, fontFamily = FontFamily.Monospace)
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "SONIC ARCANUM\nRUNNER",
                    color = TextPrimary,
                    fontSize = 32.sp,
                    lineHeight = 36.sp,
                    fontWeight = FontWeight.ExtraBold,
                    textAlign = TextAlign.Center,
                )
            }

            Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "Pilot: ${uiState.progress.pilotName} · Lv.${uiState.progress.level}",
                    color = AmberPrimary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.SemiBold,
                )
                Button(
                    onClick = { vm.navigate(GameRoute.MAIN_HUB) },
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = AmberPrimary, contentColor = LabBg),
                    shape = RoundedCornerShape(12.dp),
                ) {
                    Icon(Icons.Rounded.PlayArrow, contentDescription = null)
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("ENTER ARCANE HUB", fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    OutlinedButton(onClick = { vm.navigate(GameRoute.LOGIN) }, modifier = Modifier.weight(1f)) {
                        Text("PILOT ACCOUNT", color = TextPrimary, fontSize = 11.sp)
                    }
                    OutlinedButton(onClick = { vm.navigate(GameRoute.SONIC_STUDIO) }, modifier = Modifier.weight(1f)) {
                        Text("SONIC STUDIO", color = CyanAccent, fontSize = 11.sp)
                    }
                }
            }
        }
    }
}

@Composable
fun LoginPrototypeScreen(uiState: GameUiState, vm: GameViewModel) {
    var draftName by remember(uiState.progress.pilotName) { mutableStateOf(uiState.progress.pilotName) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        ScreenTopBar(
            title = "OFFLINE PROTOTYPE SIGN-IN",
            gold = uiState.progress.gold,
            gems = uiState.progress.gems,
            onBack = { vm.navigateBack() },
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(LabSurface, RoundedCornerShape(12.dp))
                .border(1.dp, CyanAccent.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                text = "Local Guest / Offline Account",
                color = CyanAccent,
                fontWeight = FontWeight.Bold,
                fontSize = 14.sp,
            )
            Text(
                text = "No passwords or online servers required. Your hero, gold, and runs save privately on device.",
                color = TextMuted,
                fontSize = 12.sp,
            )
            OutlinedTextField(
                value = draftName,
                onValueChange = { draftName = it.take(24) },
                label = { Text("Guardian Callsign") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
            Button(
                onClick = { vm.updatePilotName(draftName) },
                modifier = Modifier.fillMaxWidth(),
                colors = ButtonDefaults.buttonColors(containerColor = AmberPrimary, contentColor = LabBg),
            ) {
                Text("SAVE PILOT & CONTINUE", fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun MainHubScreen(uiState: GameUiState, vm: GameViewModel) {
    val activeHero = GameCatalog.findHero(uiState.progress.selectedHeroId)
    val region = GameCatalog.findRegion(uiState.progress.selectedRegionId)

    Box(modifier = Modifier.fillMaxSize()) {
        Image(
            painter = painterResource(id = R.drawable.hub_arcane_sanctum),
            contentDescription = "Arcane Sanctum Hub",
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize(),
        )
        Box(modifier = Modifier.fillMaxSize().background(Color(0x55060913)))
        ArcanePortalOverlay()

        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .padding(12.dp),
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            HubTopHud(uiState = uiState, heroName = activeHero.name, onRoute = vm::navigate)

            ToastBanner(message = uiState.toastMessage, onDismiss = vm::clearToast)

            Row(
                modifier = Modifier.fillMaxWidth().weight(1f).padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                HubLeftMenuRail(uiState = uiState, vm = vm)

                Column(
                    horizontalAlignment = Alignment.End,
                    verticalArrangement = Arrangement.SpaceBetween,
                    modifier = Modifier.fillMaxSize().padding(start = 8.dp),
                ) {
                    DailyMissionBanner(onClick = { vm.navigate(GameRoute.MISSIONS) })
                    HeroShowcaseStrip(heroId = activeHero.id, heroName = activeHero.name, onClick = {
                        vm.navigate(GameRoute.CHARACTER_SELECT)
                    })
                }
            }

            HubBottomDeck(
                modeLabel = uiState.progress.selectedMode.label,
                regionName = region.name,
                micOn = uiState.progress.micReactiveEnabled,
                onNavigate = vm::navigate,
                onEnterPortal = { vm.startRun() },
            )
        }

        if (uiState.hubOverlay != HubOverlayTab.NONE) {
            HubShopCodexOverlay(uiState = uiState, vm = vm)
        }
    }
}

@Composable
private fun HubTopHud(uiState: GameUiState, heroName: String, onRoute: (GameRoute) -> Unit) {
    val activeHero = GameCatalog.findHero(uiState.progress.selectedHeroId)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(LabBg.copy(alpha = 0.85f), RoundedCornerShape(12.dp))
            .border(1.dp, CyanAccent.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
            .padding(8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.clickable { onRoute(GameRoute.PROFILE) },
        ) {
            HeroAvatar(heroId = activeHero.id, accentHex = activeHero.accentHex, size = 40.dp)
            Spacer(modifier = Modifier.width(8.dp))
            Column {
                Text("SONIC ARCANUM RUNNER", color = CyanAccent, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                Text(
                    text = "Lv.${uiState.progress.level} ${heroName.substringBefore(" ")}",
                    color = TextPrimary,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                )
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            CurrencyPills(gold = uiState.progress.gold, gems = uiState.progress.gems)
            IconButton(onClick = { onRoute(GameRoute.SETTINGS) }) {
                Icon(Icons.Rounded.Settings, contentDescription = "Settings", tint = TextPrimary)
            }
            IconButton(onClick = { onRoute(GameRoute.HELP_SUPPORT) }) {
                Icon(Icons.AutoMirrored.Rounded.HelpOutline, contentDescription = "Help", tint = AmberPrimary)
            }
        }
    }
}

@Composable
private fun HubLeftMenuRail(uiState: GameUiState, vm: GameViewModel) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.width(98.dp)) {
        RailButton(
            title = "RACE",
            icon = Icons.Rounded.Flag,
            accent = AmberPrimary,
            selected = uiState.progress.selectedMode == GameMode.RACE,
            onClick = {
                vm.selectMode(GameMode.RACE)
                vm.navigate(GameRoute.MODE_SELECT)
            },
        )
        RailButton(
            title = "TEAM",
            icon = Icons.Rounded.Groups,
            accent = CyanAccent,
            selected = uiState.progress.selectedMode == GameMode.TEAM,
            onClick = {
                vm.selectMode(GameMode.TEAM)
                vm.navigate(GameRoute.MODE_SELECT)
            },
        )
        RailButton(
            title = "SURVIVAL",
            icon = Icons.Rounded.Warning,
            accent = RoseAlert,
            selected = uiState.progress.selectedMode == GameMode.SURVIVAL,
            onClick = {
                vm.selectMode(GameMode.SURVIVAL)
                vm.navigate(GameRoute.MODE_SELECT)
            },
        )
        RailButton(
            title = "SHOP",
            icon = Icons.Rounded.ShoppingCart,
            accent = AmberPrimary,
            selected = uiState.hubOverlay == HubOverlayTab.SHOP,
            onClick = { vm.openHubOverlay(HubOverlayTab.SHOP) },
        )
        RailButton(
            title = "CODEX",
            subtitle = "เข้าเล่มทะเบียน",
            icon = Icons.Rounded.Book,
            accent = Color(0xFFD97706),
            selected = uiState.hubOverlay == HubOverlayTab.CODEX,
            onClick = { vm.openHubOverlay(HubOverlayTab.CODEX) },
        )
    }
}

@Composable
private fun RailButton(
    title: String,
    subtitle: String? = null,
    icon: ImageVector,
    accent: Color,
    selected: Boolean,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(if (selected) Color(0xCC241C08) else Color(0xCC0D1322), RoundedCornerShape(10.dp))
            .border(if (selected) 2.dp else 1.dp, if (selected) accent else LabBorder, RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 8.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, contentDescription = title, tint = accent, modifier = Modifier.size(18.dp))
        Spacer(modifier = Modifier.width(6.dp))
        Column {
            Text(title, color = TextPrimary, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
            if (subtitle != null) {
                Text(subtitle, color = TextMuted, fontSize = 8.sp)
            }
        }
    }
}

@Composable
private fun DailyMissionBanner(onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .background(Color(0xDD1A112A), RoundedCornerShape(10.dp))
            .border(1.dp, AmberPrimary, RoundedCornerShape(10.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Rounded.CardGiftcard, contentDescription = "Daily Missions", tint = AmberPrimary)
        Spacer(modifier = Modifier.width(6.dp))
        Column {
            Text("DAILY MISSION", color = AmberPrimary, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            Text("ARCANE TRIAL", color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.ExtraBold)
        }
    }
}

@Composable
private fun HeroShowcaseStrip(heroId: String, heroName: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .background(Color(0xCC0B101E), RoundedCornerShape(12.dp))
            .border(1.dp, CyanAccent.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
            .clickable(onClick = onClick)
            .padding(8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        GameCatalog.heroes.forEach { member ->
            HeroAvatar(heroId = member.id, accentHex = member.accentHex, size = if (member.id == heroId) 40.dp else 28.dp)
        }
        Spacer(modifier = Modifier.width(4.dp))
        Column {
            Text("ACTIVE LEAD", color = TextMuted, fontSize = 9.sp)
            Text(heroName, color = TextPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
private fun HubBottomDeck(
    modeLabel: String,
    regionName: String,
    micOn: Boolean,
    onNavigate: (GameRoute) -> Unit,
    onEnterPortal: () -> Unit,
) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            OutlinedButton(onClick = { onNavigate(GameRoute.CHARACTER_SELECT) }, modifier = Modifier.weight(1f)) {
                Text("HEROES", color = TextPrimary, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
            OutlinedButton(onClick = { onNavigate(GameRoute.EQUIPMENT) }, modifier = Modifier.weight(1f)) {
                Text("GEAR", color = TextPrimary, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
            OutlinedButton(onClick = { onNavigate(GameRoute.WORLD_MAP) }, modifier = Modifier.weight(1f)) {
                Text("WORLD", color = TextPrimary, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
            OutlinedButton(onClick = { onNavigate(GameRoute.SONIC_STUDIO) }, modifier = Modifier.weight(1f)) {
                Icon(Icons.Rounded.Mic, contentDescription = null, tint = CyanAccent, modifier = Modifier.size(14.dp))
                Spacer(modifier = Modifier.width(2.dp))
                Text(if (micOn) "VOICE" else "LAB", color = CyanAccent, fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
        }
        Button(
            onClick = onEnterPortal,
            modifier = Modifier.fillMaxWidth().height(50.dp),
            colors = ButtonDefaults.buttonColors(containerColor = CyanAccent, contentColor = LabBg),
            shape = RoundedCornerShape(12.dp),
        ) {
            Icon(Icons.Rounded.PlayArrow, contentDescription = null)
            Spacer(modifier = Modifier.width(6.dp))
            Text("ENTER PORTAL · $modeLabel ($regionName)", fontWeight = FontWeight.ExtraBold, fontSize = 13.sp)
        }
    }
}

@Composable
fun ModeSelectScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("MODE SELECTION", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        GameMode.entries.forEach { mode ->
            val selected = uiState.progress.selectedMode == mode
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(if (selected) Color(0xFF132036) else LabSurface, RoundedCornerShape(12.dp))
                    .border(if (selected) 2.dp else 1.dp, if (selected) AmberPrimary else LabBorder, RoundedCornerShape(12.dp))
                    .clickable { vm.selectMode(mode) }
                    .padding(14.dp),
            ) {
                Text(mode.label, color = AmberPrimary, fontWeight = FontWeight.ExtraBold, fontSize = 15.sp)
                Text(mode.subtitle, color = TextPrimary, fontSize = 12.sp)
                Text("Target Boss: ${mode.targetBossName}", color = CyanAccent, fontSize = 11.sp)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            OutlinedButton(onClick = { vm.navigate(GameRoute.UNIVERSE_SELECT) }, modifier = Modifier.weight(1f)) {
                Text("UNIVERSE TIER", color = CyanAccent, fontSize = 12.sp)
            }
            OutlinedButton(onClick = { vm.navigate(GameRoute.WORLD_MAP) }, modifier = Modifier.weight(1f)) {
                Text("SELECT STAGE", color = TextPrimary, fontSize = 12.sp)
            }
        }
        Button(
            onClick = { vm.startRun() },
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = ButtonDefaults.buttonColors(containerColor = AmberPrimary, contentColor = LabBg),
        ) {
            Text("LAUNCH ${uiState.progress.selectedMode.label} RUN", fontWeight = FontWeight.ExtraBold)
        }
    }
}

@Composable
fun UniverseSelectScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("MULTIVERSE & TIER", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        ToastBanner(message = uiState.toastMessage, onDismiss = vm::clearToast)
        Text("ACTIVE CHALLENGE TIER", color = AmberPrimary, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        UniverseTier.entries.forEach { tier ->
            val selected = uiState.progress.selectedUniverse == tier
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LabSurface, RoundedCornerShape(12.dp))
                    .border(if (selected) 2.dp else 1.dp, if (selected) CyanAccent else LabBorder, RoundedCornerShape(12.dp))
                    .clickable { vm.selectUniverse(tier) }
                    .padding(12.dp),
            ) {
                Text(tier.label, color = if (selected) CyanAccent else TextPrimary, fontWeight = FontWeight.Bold)
                Text(
                    text = "Enemy Scale x${tier.enemyScale} · Reward x${tier.rewardMultiplier}",
                    color = AmberPrimary,
                    fontSize = 11.sp,
                )
            }
        }

        Text("10 REALMS — ONE GAME, MANY REALITIES", color = CyanAccent, fontSize = 12.sp, fontWeight = FontWeight.Bold)
        GameCatalog.multiverseRealms.forEach { realm ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LabSurface, RoundedCornerShape(10.dp))
                    .border(
                        width = if (realm.playableNow) 1.5.dp else 1.dp,
                        color = if (realm.playableNow) Color(realm.accentHex) else LabBorder,
                        shape = RoundedCornerShape(10.dp),
                    )
                    .clickable { vm.selectMultiverseRealm(realm.code) }
                    .padding(10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text("${realm.code} · ${realm.name}", color = TextPrimary, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    Text(realm.genre, color = TextMuted, fontSize = 11.sp)
                }
                Text(
                    text = if (realm.playableNow) "PLAYABLE NOW" else "ROADMAP",
                    color = if (realm.playableNow) EmeraldLock else AmberPrimary,
                    fontSize = 10.sp,
                    fontWeight = FontWeight.ExtraBold,
                )
            }
        }
        Button(
            onClick = { vm.navigateBack() },
            modifier = Modifier.fillMaxWidth(),
            colors = ButtonDefaults.buttonColors(containerColor = EmeraldLock, contentColor = LabBg),
        ) {
            Text("CONFIRM UNIVERSE", fontWeight = FontWeight.Bold)
        }
    }
}

@Composable
fun WorldMapScreen(uiState: GameUiState, vm: GameViewModel) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        ScreenTopBar("WORLD CONTINENTS", uiState.progress.gold, uiState.progress.gems, vm::navigateBack)
        ToastBanner(message = uiState.toastMessage, onDismiss = vm::clearToast)
        GameCatalog.regions.forEach { region ->
            val unlocked = region.id in uiState.progress.unlockedRegions
            val selected = uiState.progress.selectedRegionId == region.id
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(LabSurface, RoundedCornerShape(12.dp))
                    .border(
                        width = if (selected) 2.dp else 1.dp,
                        color = when {
                            !unlocked -> LabBorder
                            selected -> AmberPrimary
                            else -> CyanAccent.copy(alpha = 0.5f)
                        },
                        shape = RoundedCornerShape(12.dp),
                    )
                    .clickable { vm.selectRegion(region.id) }
                    .padding(14.dp),
            ) {
                Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("${region.id} · ${region.name}", color = TextPrimary, fontWeight = FontWeight.Bold)
                    if (!unlocked) {
                        Icon(Icons.Rounded.Lock, contentDescription = "Locked", tint = RoseAlert)
                    } else {
                        Text("Lv.${region.recommendedLevel}+", color = AmberPrimary, fontSize = 12.sp)
                    }
                }
                Text(region.subtitle, color = TextMuted, fontSize = 12.sp)
                Text(
                    text = "Boss: ${region.bossTitle} · +${region.rewardGold}G / +${region.rewardGems} Gems",
                    color = CyanAccent,
                    fontSize = 11.sp,
                )
            }
        }
        Button(
            onClick = { vm.startRun() },
            modifier = Modifier.fillMaxWidth().height(48.dp),
            colors = ButtonDefaults.buttonColors(containerColor = AmberPrimary, contentColor = LabBg),
        ) {
            val deployName = GameCatalog.findRegion(uiState.progress.selectedRegionId).name.uppercase()
            Text("DEPLOY TO $deployName", fontWeight = FontWeight.Bold)
        }
    }
}
