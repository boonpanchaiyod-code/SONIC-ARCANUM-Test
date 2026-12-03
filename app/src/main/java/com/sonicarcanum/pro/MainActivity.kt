package com.sonicarcanum.pro

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LifecycleResumeEffect
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.sonicarcanum.pro.model.GameRoute
import com.sonicarcanum.pro.ui.GameUiState
import com.sonicarcanum.pro.ui.GameViewModel
import com.sonicarcanum.pro.ui.SonicArcanumScreen
import com.sonicarcanum.pro.ui.SonicArcanumViewModel
import com.sonicarcanum.pro.ui.SonicUiState
import com.sonicarcanum.pro.ui.components.ScreenTopBar
import com.sonicarcanum.pro.ui.screens.CharacterInfoScreen
import com.sonicarcanum.pro.ui.screens.CharacterSelectScreen
import com.sonicarcanum.pro.ui.screens.ClassSelectScreen
import com.sonicarcanum.pro.ui.screens.EquipmentScreen
import com.sonicarcanum.pro.ui.screens.GameplayScreen
import com.sonicarcanum.pro.ui.screens.HelpSupportScreen
import com.sonicarcanum.pro.ui.screens.InventoryScreen
import com.sonicarcanum.pro.ui.screens.LoginPrototypeScreen
import com.sonicarcanum.pro.ui.screens.MainHubScreen
import com.sonicarcanum.pro.ui.screens.MissionsScreen
import com.sonicarcanum.pro.ui.screens.ModeSelectScreen
import com.sonicarcanum.pro.ui.screens.PrivacyPolicyScreen
import com.sonicarcanum.pro.ui.screens.ProfileScreen
import com.sonicarcanum.pro.ui.screens.ResultsScreen
import com.sonicarcanum.pro.ui.screens.RewardsScreen
import com.sonicarcanum.pro.ui.screens.SettingsScreen
import com.sonicarcanum.pro.ui.screens.SkillsScreen
import com.sonicarcanum.pro.ui.screens.StartupSplashScreen
import com.sonicarcanum.pro.ui.screens.StudioIntroScreen
import com.sonicarcanum.pro.ui.screens.TitleScreen
import com.sonicarcanum.pro.ui.screens.UniverseSelectScreen
import com.sonicarcanum.pro.ui.screens.WorldMapScreen
import com.sonicarcanum.pro.ui.theme.LabBg
import com.sonicarcanum.pro.ui.theme.SonicArcanumTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val sonicVm: SonicArcanumViewModel = viewModel()
            val sonicState by sonicVm.uiState.collectAsStateWithLifecycle()
            val gameVm: GameViewModel = viewModel()
            val gameState by gameVm.uiState.collectAsStateWithLifecycle()

            LifecycleResumeEffect(Unit) {
                sonicVm.refreshPermissionStatus()
                onPauseOrDispose { }
            }

            LaunchedEffect(
                sonicState.isMicRunning,
                sonicState.isSimulatingSweep,
                sonicState.isSustainedLocked,
                sonicState.reading.label,
                sonicState.reading.hz,
                sonicState.dbFs,
            ) {
                gameVm.syncVoiceTelemetry(sonicState)
            }

            val permissionLauncher = rememberLauncherForActivityResult(
                contract = ActivityResultContracts.RequestPermission(),
            ) { granted ->
                sonicVm.refreshPermissionStatus()
                if (granted) sonicVm.startMicrophone()
            }

            val requestMicStart: () -> Unit = {
                val hasPermission = ContextCompat.checkSelfPermission(
                    this@MainActivity,
                    Manifest.permission.RECORD_AUDIO,
                ) == PackageManager.PERMISSION_GRANTED
                if (hasPermission) {
                    sonicVm.startMicrophone()
                } else {
                    permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                }
            }

            val openSettingsIntent: () -> Unit = {
                val intent = Intent(
                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.fromParts("package", packageName, null),
                )
                startActivity(intent)
            }

            BackHandler(enabled = gameState.route != GameRoute.TITLE && gameState.route != GameRoute.MAIN_HUB) {
                gameVm.navigateBack()
            }

            SonicArcanumTheme {
                ArcanumAppRouter(
                    gameState = gameState,
                    sonicState = sonicState,
                    gameVm = gameVm,
                    sonicVm = sonicVm,
                    onRequestMicStart = requestMicStart,
                    onOpenAppSettings = openSettingsIntent,
                )
            }
        }
    }
}

@Composable
private fun ArcanumAppRouter(
    gameState: GameUiState,
    sonicState: SonicUiState,
    gameVm: GameViewModel,
    sonicVm: SonicArcanumViewModel,
    onRequestMicStart: () -> Unit,
    onOpenAppSettings: () -> Unit,
) {
    when (gameState.route) {
        GameRoute.STARTUP -> StartupSplashScreen(onSkip = { gameVm.navigate(GameRoute.TITLE) })
        GameRoute.STUDIO_INTRO -> StudioIntroScreen(onContinue = { gameVm.navigate(GameRoute.TITLE) })
        GameRoute.TITLE -> TitleScreen(uiState = gameState, vm = gameVm)
        GameRoute.LOGIN -> LoginPrototypeScreen(uiState = gameState, vm = gameVm)
        GameRoute.MAIN_HUB -> MainHubScreen(uiState = gameState, vm = gameVm)
        GameRoute.MODE_SELECT -> ModeSelectScreen(uiState = gameState, vm = gameVm)
        GameRoute.UNIVERSE_SELECT -> UniverseSelectScreen(uiState = gameState, vm = gameVm)
        GameRoute.CHARACTER_SELECT -> CharacterSelectScreen(uiState = gameState, vm = gameVm)
        GameRoute.CLASS_SELECT -> ClassSelectScreen(uiState = gameState, vm = gameVm)
        GameRoute.CHARACTER_INFO -> CharacterInfoScreen(uiState = gameState, vm = gameVm)
        GameRoute.INVENTORY -> InventoryScreen(uiState = gameState, vm = gameVm)
        GameRoute.EQUIPMENT -> EquipmentScreen(uiState = gameState, vm = gameVm)
        GameRoute.SKILLS -> SkillsScreen(uiState = gameState, vm = gameVm)
        GameRoute.MISSIONS -> MissionsScreen(uiState = gameState, vm = gameVm)
        GameRoute.WORLD_MAP -> WorldMapScreen(uiState = gameState, vm = gameVm)
        GameRoute.GAMEPLAY -> GameplayScreen(uiState = gameState, vm = gameVm, onRequestMic = onRequestMicStart)
        GameRoute.RESULTS -> ResultsScreen(uiState = gameState, vm = gameVm)
        GameRoute.REWARDS -> RewardsScreen(uiState = gameState, vm = gameVm)
        GameRoute.SETTINGS -> SettingsScreen(uiState = gameState, vm = gameVm)
        GameRoute.PROFILE -> ProfileScreen(uiState = gameState, vm = gameVm)
        GameRoute.HELP_SUPPORT -> HelpSupportScreen(uiState = gameState, vm = gameVm)
        GameRoute.PRIVACY_POLICY -> PrivacyPolicyScreen(uiState = gameState, vm = gameVm)
        GameRoute.SONIC_STUDIO -> SonicStudioWrapper(
            gameState = gameState,
            sonicState = sonicState,
            onBack = { gameVm.navigateBack() },
            onRequestMicStart = onRequestMicStart,
            sonicVm = sonicVm,
            onOpenAppSettings = onOpenAppSettings,
        )
    }
}

@Composable
private fun SonicStudioWrapper(
    gameState: GameUiState,
    sonicState: SonicUiState,
    onBack: () -> Unit,
    onRequestMicStart: () -> Unit,
    sonicVm: SonicArcanumViewModel,
    onOpenAppSettings: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding(),
    ) {
        Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)) {
            ScreenTopBar(
                title = "SONIC ARCANUM AUDIO LAB",
                gold = gameState.progress.gold,
                gems = gameState.progress.gems,
                onBack = onBack,
            )
        }
        SonicArcanumScreen(
            state = sonicState,
            onRequestMicStart = onRequestMicStart,
            onStopMic = { sonicVm.stopMicrophone() },
            onToggleSweepSim = { sonicVm.toggleSweepSimulation() },
            onToggleSustainedMode = { sonicVm.toggleSustainedMode() },
            onClearHold = { sonicVm.clearSustainedHold() },
            onResetPeak = { sonicVm.resetPeak() },
            onNoiseGateChange = { sonicVm.updateNoiseGate(it) },
            onSmoothingChange = { sonicVm.updateSmoothing(it) },
            onToggleTransientGuard = { sonicVm.toggleTransientGuard() },
            onOpenAppSettings = onOpenAppSettings,
        )
    }
}
