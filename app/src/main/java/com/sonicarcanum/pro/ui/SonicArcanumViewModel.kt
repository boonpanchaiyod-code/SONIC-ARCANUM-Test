package com.sonicarcanum.pro.ui

import android.app.Application
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.sonicarcanum.pro.audio.AudioRecorderEngine
import com.sonicarcanum.pro.audio.NoteMapper
import com.sonicarcanum.pro.audio.NoteReading
import com.sonicarcanum.pro.audio.PitchStabilizer
import com.sonicarcanum.pro.audio.SustainedHoldEntry
import com.sonicarcanum.pro.audio.SustainedNoteLocker
import com.sonicarcanum.pro.audio.YinPitchDetector
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.pow
import kotlin.math.sin

data class SonicUiState(
    val isMicRunning: Boolean = false,
    val isSimulatingSweep: Boolean = false,
    val hasMicPermission: Boolean = false,
    val sampleRateHz: Int = 48_000,
    val nyquistHz: Int = 24_000,
    val a4RefHz: Double = 440.0,
    val reading: NoteReading = NoteMapper.mapFrequency(null),
    val confidence: Double = 0.0,
    val dbFs: Double = -96.0,
    val peakReachedHz: Double? = null,
    val peakReachedLabel: String = "—",
    val sustainedOnlyMode: Boolean = true,
    val sustainThresholdMs: Long = 450L,
    val isSustainedLocked: Boolean = false,
    val acquiringLabel: String = "—",
    val acquiringPct: Int = 0,
    val lockedDurationMs: Long = 0L,
    val lockHistory: List<SustainedHoldEntry> = emptyList(),
    val noiseGateDb: Double = -56.0,
    val smoothingMs: Int = 140,
    val transientGuardEnabled: Boolean = true,
    val waveformPreview: List<Float> = List(64) { 0f },
    val errorMessage: String? = null,
)

class SonicArcanumViewModel(application: Application) : AndroidViewModel(application) {
    private val recorder = AudioRecorderEngine(application)
    private val stabilizer = PitchStabilizer()
    private val sustainedLocker = SustainedNoteLocker()
    private val dspLock = Any()
    private var simJob: Job? = null

    private val _uiState = MutableStateFlow(
        SonicUiState(hasMicPermission = recorder.hasRecordAudioPermission())
    )
    val uiState: StateFlow<SonicUiState> = _uiState.asStateFlow()

    fun refreshPermissionStatus() {
        _uiState.update { it.copy(hasMicPermission = recorder.hasRecordAudioPermission()) }
    }

    fun startMicrophone() {
        stopSimulation()
        val rate = recorder.start(
            scope = viewModelScope,
            onFrame = { capture ->
                val state = _uiState.value
                val yin = YinPitchDetector.analyzeFrame(
                    samples = capture.samples,
                    sampleRate = capture.sampleRate,
                    noiseGateDb = state.noiseGateDb,
                    maxHz = minOf(capture.sampleRate * 0.48, NoteMapper.MAX_FREQUENCY_HZ),
                    transientGuardEnabled = state.transientGuardEnabled,
                )
                val preview = downsampleWaveform(capture.samples, 64)
                processPitchSample(
                    rawHz = yin.f0Hz,
                    confidence = yin.confidence,
                    dbFs = yin.dbFs,
                    sampleRate = capture.sampleRate,
                    waveform = preview,
                )
            },
            onError = { err ->
                _uiState.update {
                    it.copy(isMicRunning = false, errorMessage = err)
                }
            },
        )
        if (rate > 0) {
            _uiState.update {
                it.copy(
                    isMicRunning = true,
                    hasMicPermission = true,
                    sampleRateHz = rate,
                    nyquistHz = rate / 2,
                    errorMessage = null,
                )
            }
        }
    }

    fun stopMicrophone() {
        recorder.stop()
        _uiState.update { it.copy(isMicRunning = false) }
    }

    fun toggleSweepSimulation() {
        if (_uiState.value.isSimulatingSweep) {
            stopSimulation()
            return
        }
        stopMicrophone()
        synchronized(dspLock) {
            stabilizer.reset()
        }
        _uiState.update {
            it.copy(isSimulatingSweep = true, sampleRateHz = 192_000, nyquistHz = 96_000, errorMessage = null)
        }
        simJob = viewModelScope.launch {
            val startMs = SystemClock.elapsedRealtime()
            while (isActive) {
                val elapsedSec = (SystemClock.elapsedRealtime() - startMs) / 1000.0
                val cycle = (elapsedSec % 8.0) / 8.0
                val tri = if (cycle < 0.5) cycle * 2.0 else (1.0 - cycle) * 2.0
                val simHz = 523.25 * 16.0.pow(tri)
                val wave = List(64) { i ->
                    val phase = (i / 64.0) * 2.0 * PI * (2.0 + tri * 6.0) + elapsedSec * 12.0
                    (0.45 * sin(phase)).toFloat()
                }
                processPitchSample(
                    rawHz = simHz,
                    confidence = 0.96,
                    dbFs = -15.0,
                    sampleRate = 192_000,
                    waveform = wave,
                )
                delay(50L)
            }
        }
    }

    private fun stopSimulation() {
        simJob?.cancel()
        simJob = null
        _uiState.update { it.copy(isSimulatingSweep = false) }
    }

    private fun processPitchSample(
        rawHz: Double?,
        confidence: Double,
        dbFs: Double,
        sampleRate: Int,
        waveform: List<Float>,
    ) {
        val nowMs = SystemClock.elapsedRealtime()
        val current = _uiState.value
        val (smoothHz, lockSnap) = synchronized(dspLock) {
            val smooth = stabilizer.push(rawHz, nowMs, current.smoothingMs)
            val snap = sustainedLocker.update(
                stabilizedHz = smooth,
                nowMs = nowMs,
                sustainThresholdMs = current.sustainThresholdMs,
                a4Ref = current.a4RefHz,
            )
            smooth to snap
        }

        val displayHz = if (current.sustainedOnlyMode) lockSnap.lockedHz else smoothHz
        val reading = NoteMapper.mapFrequency(displayHz, current.a4RefHz)

        val prevPeak = current.peakReachedHz
        val (nextPeakHz, nextPeakLabel) = if (displayHz != null && (prevPeak == null || displayHz > prevPeak)) {
            displayHz to reading.label
        } else {
            prevPeak to current.peakReachedLabel
        }

        _uiState.update {
            it.copy(
                sampleRateHz = sampleRate,
                nyquistHz = sampleRate / 2,
                reading = reading,
                confidence = confidence,
                dbFs = dbFs,
                peakReachedHz = nextPeakHz,
                peakReachedLabel = nextPeakLabel,
                isSustainedLocked = lockSnap.isHolding,
                acquiringLabel = lockSnap.acquiringLabel,
                acquiringPct = lockSnap.progressPct,
                lockedDurationMs = lockSnap.lockedDurationMs,
                lockHistory = lockSnap.history,
                waveformPreview = waveform,
            )
        }
    }

    fun toggleSustainedMode() {
        _uiState.update { it.copy(sustainedOnlyMode = !it.sustainedOnlyMode) }
    }

    fun clearSustainedHold() {
        synchronized(dspLock) {
            sustainedLocker.clearHold()
            stabilizer.reset()
        }
        _uiState.update {
            it.copy(
                isSustainedLocked = false,
                lockedDurationMs = 0L,
                reading = NoteMapper.mapFrequency(null, it.a4RefHz),
            )
        }
    }

    fun resetPeak() {
        _uiState.update { it.copy(peakReachedHz = null, peakReachedLabel = "—") }
    }

    fun updateNoiseGate(db: Double) {
        _uiState.update { it.copy(noiseGateDb = db) }
    }

    fun updateSmoothing(ms: Int) {
        _uiState.update { it.copy(smoothingMs = ms) }
    }

    fun setA4Reference(hz: Double) {
        _uiState.update { it.copy(a4RefHz = hz) }
    }

    fun toggleTransientGuard() {
        _uiState.update { it.copy(transientGuardEnabled = !it.transientGuardEnabled) }
    }

    private fun downsampleWaveform(samples: FloatArray, targetSize: Int): List<Float> {
        if (samples.isEmpty()) return List(targetSize) { 0f }
        val step = maxOf(1, samples.size / targetSize)
        return List(targetSize) { idx ->
            val srcIdx = (idx * step).coerceIn(0, samples.lastIndex)
            samples[srcIdx]
        }
    }

    override fun onCleared() {
        super.onCleared()
        stopMicrophone()
        stopSimulation()
    }
}
