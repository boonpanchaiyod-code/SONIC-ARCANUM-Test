package com.sonicarcanum.pro.ui

import android.app.Application
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.sonicarcanum.pro.data.GameStorage
import com.sonicarcanum.pro.game.GameEngine
import com.sonicarcanum.pro.game.ProgressionManager
import com.sonicarcanum.pro.model.GameMode
import com.sonicarcanum.pro.model.GameRoute
import com.sonicarcanum.pro.model.HeroClassId
import com.sonicarcanum.pro.model.PlayerProgress
import com.sonicarcanum.pro.model.RunPhase
import com.sonicarcanum.pro.model.RunSimulationState
import com.sonicarcanum.pro.model.RunSummary
import com.sonicarcanum.pro.model.UniverseTier
import com.sonicarcanum.pro.model.VoiceLinkSnapshot
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

enum class HubOverlayTab { NONE, SHOP, CODEX }

data class GameUiState(
    val route: GameRoute = GameRoute.STARTUP,
    val backStack: List<GameRoute> = emptyList(),
    val progress: PlayerProgress = PlayerProgress(),
    val hubOverlay: HubOverlayTab = HubOverlayTab.NONE,
    val activeRun: RunSimulationState? = null,
    val isPaused: Boolean = false,
    val lastSummary: RunSummary? = null,
    val voiceSnapshot: VoiceLinkSnapshot = VoiceLinkSnapshot(),
    val toastMessage: String? = null,
)

class GameViewModel(application: Application) : AndroidViewModel(application) {
    private val storage = GameStorage(application)
    private var loopJob: Job? = null

    private val _uiState = MutableStateFlow(
        GameUiState(
            route = GameRoute.STARTUP,
            progress = storage.loadProgress(),
        )
    )
    val uiState: StateFlow<GameUiState> = _uiState.asStateFlow()

    init {
        viewModelScope.launch {
            delay(850L)
            if (_uiState.value.route == GameRoute.STARTUP) {
                _uiState.update { it.copy(route = GameRoute.STUDIO_INTRO) }
            }
            delay(1_150L)
            if (_uiState.value.route == GameRoute.STUDIO_INTRO) {
                _uiState.update { it.copy(route = GameRoute.TITLE) }
            }
        }
    }

    fun navigate(target: GameRoute) {
        if (target != GameRoute.GAMEPLAY) {
            stopLoop()
        }
        _uiState.update { cur ->
            val nextStack = if (cur.route == target) cur.backStack else (cur.backStack + cur.route).takeLast(12)
            cur.copy(
                route = target,
                backStack = nextStack,
                hubOverlay = HubOverlayTab.NONE,
                toastMessage = null,
            )
        }
    }

    fun navigateBack() {
        _uiState.update { cur ->
            if (cur.hubOverlay != HubOverlayTab.NONE) {
                return@update cur.copy(hubOverlay = HubOverlayTab.NONE)
            }
            if (cur.route == GameRoute.GAMEPLAY) {
                stopLoop()
                return@update cur.copy(route = GameRoute.MAIN_HUB, activeRun = null, isPaused = false)
            }
            val prev = cur.backStack.lastOrNull() ?: GameRoute.MAIN_HUB
            cur.copy(
                route = prev,
                backStack = cur.backStack.dropLast(1),
                toastMessage = null,
            )
        }
    }

    fun openHubOverlay(tab: HubOverlayTab) {
        _uiState.update { it.copy(hubOverlay = tab) }
    }

    fun updatePilotName(name: String) {
        val cleaned = name.trim().ifEmpty { "Guardian-01" }.take(24)
        updateProgress { it.copy(pilotName = cleaned) }
        navigate(GameRoute.MAIN_HUB)
    }

    fun selectHero(heroId: String) {
        updateProgress { ProgressionManager.selectHero(it, heroId) }
    }

    fun selectClass(classId: HeroClassId) {
        updateProgress { ProgressionManager.selectClass(it, classId) }
    }

    fun selectMode(mode: GameMode) {
        updateProgress { ProgressionManager.selectMode(it, mode) }
    }

    fun selectUniverse(tier: UniverseTier) {
        updateProgress { ProgressionManager.selectUniverse(it, tier) }
    }

    fun selectRegion(regionId: String) {
        val result = ProgressionManager.selectRegion(_uiState.value.progress, regionId)
        commitProgress(result.progress, result.message)
    }

    fun buyOrEquipItem(itemId: String) {
        val result = ProgressionManager.buyOrEquipItem(_uiState.value.progress, itemId)
        commitProgress(result.progress, result.message)
    }

    fun upgradeSkill(skillId: String) {
        val result = ProgressionManager.upgradeSkill(_uiState.value.progress, skillId)
        commitProgress(result.progress, result.message)
    }

    fun toggleSkillInDeck(skillId: String) {
        val result = ProgressionManager.toggleSkillInDeck(_uiState.value.progress, skillId)
        commitProgress(result.progress, result.message)
    }

    fun selectMultiverseRealm(code: String) {
        val realm = com.sonicarcanum.pro.data.GameCatalog.multiverseRealms.find { it.code == code } ?: return
        if (!realm.playableNow) {
            _uiState.update {
                it.copy(toastMessage = "${realm.name} (${realm.genre}) is slated for Multiverse expansion.")
            }
            return
        }
        if (code == "04") {
            toggleMicReactive(true)
            navigate(GameRoute.SONIC_STUDIO)
        } else {
            selectMode(GameMode.RACE)
            navigate(GameRoute.MODE_SELECT)
        }
    }

    fun claimMission(missionId: String) {
        val result = ProgressionManager.claimMission(_uiState.value.progress, missionId)
        commitProgress(result.progress, result.message)
    }

    fun toggleMicReactive(enabled: Boolean) {
        updateProgress {
            it.copy(
                micReactiveEnabled = enabled,
                micConsentAccepted = it.micConsentAccepted || enabled,
            )
        }
    }

    fun toggleAutoRunDefault() {
        updateProgress { it.copy(autoRunDefault = !it.autoRunDefault) }
    }

    fun resetLocalSave() {
        val fresh = storage.clearAll()
        _uiState.update {
            it.copy(progress = fresh, toastMessage = "Local save reset to fresh Guardian profile.")
        }
    }

    fun syncVoiceTelemetry(sonicState: SonicUiState) {
        _uiState.update {
            it.copy(
                voiceSnapshot = VoiceLinkSnapshot(
                    isMicActive = sonicState.isMicRunning || sonicState.isSimulatingSweep,
                    isSustainedLocked = sonicState.isSustainedLocked,
                    measuredNoteLabel = sonicState.reading.label,
                    measuredHz = sonicState.reading.hz,
                    measuredDbFs = sonicState.dbFs,
                    dbvtsCode = sonicState.reading.dbvtsCode,
                )
            )
        }
    }

    fun startRun(modeOverride: GameMode? = null) {
        val cur = _uiState.value
        val activeProgress = if (modeOverride != null) {
            ProgressionManager.selectMode(cur.progress, modeOverride).also { storage.saveProgress(it) }
        } else {
            cur.progress
        }
        val initialRun = GameEngine.createRun(activeProgress, modeOverride, withCountdown = true)
        _uiState.update {
            it.copy(
                progress = activeProgress,
                route = GameRoute.GAMEPLAY,
                hubOverlay = HubOverlayTab.NONE,
                activeRun = initialRun,
                isPaused = false,
                lastSummary = null,
                toastMessage = null,
            )
        }
        startLoop()
    }

    fun skipCountdown() {
        mutateRun { GameEngine.skipCountdown(it) }
    }

    fun togglePause() {
        _uiState.update { it.copy(isPaused = !it.isPaused) }
    }

    fun toggleRunAutoRun() {
        mutateRun { GameEngine.toggleAutoRun(it) }
    }

    fun steerRunLane(delta: Float) {
        mutateRun { GameEngine.steerLane(it, delta) }
    }

    fun triggerJump() {
        mutateRun { GameEngine.triggerJump(it) }
    }

    fun triggerDash() {
        mutateRun { GameEngine.triggerDash(it, _uiState.value.progress) }
    }

    fun triggerAttack() {
        mutateRun { GameEngine.triggerAttack(it, _uiState.value.progress) }
    }

    fun triggerSkill() {
        mutateRun { GameEngine.triggerSkill(it, _uiState.value.progress) }
    }

    fun usePotion() {
        mutateRun { GameEngine.useItem(it, _uiState.value.progress) }
    }

    fun claimLastRewards() {
        val summary = _uiState.value.lastSummary ?: return
        val next = ProgressionManager.claimRunRewards(_uiState.value.progress, summary)
        commitProgress(next, "Added +${summary.rewardGold}G and +${summary.rewardGems} Gems!")
    }

    fun clearToast() {
        _uiState.update { it.copy(toastMessage = null) }
    }

    private fun startLoop() {
        stopLoop()
        loopJob = viewModelScope.launch {
            var lastMs = SystemClock.elapsedRealtime()
            while (isActive) {
                delay(16L)
                val nowMs = SystemClock.elapsedRealtime()
                val dt = ((nowMs - lastMs) / 1000f).coerceIn(0.008f, 0.05f)
                lastMs = nowMs

                val snap = _uiState.value
                val run = snap.activeRun
                if (snap.route == GameRoute.GAMEPLAY && run != null && !snap.isPaused) {
                    val stepped = GameEngine.step(run, dt, snap.progress, snap.voiceSnapshot)
                    if (stepped.phase == RunPhase.VICTORY || stepped.phase == RunPhase.DEFEAT) {
                        handleRunFinished(stepped)
                        break
                    } else {
                        _uiState.update { it.copy(activeRun = stepped) }
                    }
                }
            }
        }
    }

    private fun handleRunFinished(finalRun: RunSimulationState) {
        stopLoop()
        val cur = _uiState.value
        val summary = GameEngine.buildSummary(finalRun, cur.progress)
        val updatedProgress = ProgressionManager.applyRunOutcome(cur.progress, finalRun, summary)
        storage.saveProgress(updatedProgress)
        _uiState.update {
            it.copy(
                progress = updatedProgress,
                activeRun = finalRun,
                lastSummary = summary,
                route = GameRoute.RESULTS,
                isPaused = false,
            )
        }
    }

    private fun mutateRun(transform: (RunSimulationState) -> RunSimulationState) {
        val cur = _uiState.value
        val run = cur.activeRun ?: return
        if (cur.isPaused || cur.route != GameRoute.GAMEPLAY) return
        val next = transform(run)
        if (next.phase == RunPhase.VICTORY || next.phase == RunPhase.DEFEAT) {
            handleRunFinished(next)
        } else {
            _uiState.update { it.copy(activeRun = next) }
        }
    }

    private fun updateProgress(transform: (PlayerProgress) -> PlayerProgress) {
        val next = transform(_uiState.value.progress)
        storage.saveProgress(next)
        _uiState.update { it.copy(progress = next) }
    }

    private fun commitProgress(next: PlayerProgress, message: String) {
        storage.saveProgress(next)
        _uiState.update { it.copy(progress = next, toastMessage = message) }
    }

    private fun stopLoop() {
        loopJob?.cancel()
        loopJob = null
    }

    override fun onCleared() {
        super.onCleared()
        stopLoop()
    }
}
