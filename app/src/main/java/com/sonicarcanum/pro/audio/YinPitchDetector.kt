package com.sonicarcanum.pro.audio

import kotlin.math.abs
import kotlin.math.ln
import kotlin.math.log10
import kotlin.math.log2
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sqrt

data class YinDetectionResult(
    val f0Hz: Double?,
    val confidence: Double,
    val rms: Double,
    val dbFs: Double,
    val crestFactor: Double,
    val rejectedTransient: Boolean,
)

data class SustainedHoldEntry(
    val noteLabel: String,
    val hz: Double,
    val durationMs: Long,
)

data class SustainedHoldSnapshot(
    val lockedHz: Double?,
    val lockedNoteLabel: String,
    val lockedDurationMs: Long,
    val acquiringLabel: String,
    val progressPct: Int,
    val isHolding: Boolean,
    val history: List<SustainedHoldEntry>,
)

/**
 * Pure Kotlin YIN (CMNDF) + Parabolic Interpolation pitch detector,
 * Crest-Factor transient guard, Median+EMA PitchStabilizer, and SustainedNoteLocker.
 */
object YinPitchDetector {

    fun analyzeFrame(
        samples: FloatArray,
        sampleRate: Int,
        noiseGateDb: Double = -56.0,
        minHz: Double = 45.0,
        maxHz: Double = 14_000.0,
        yinThreshold: Double = 0.16,
        transientGuardEnabled: Boolean = true,
    ): YinDetectionResult {
        if (samples.size < 64 || sampleRate <= 0) {
            return YinDetectionResult(null, 0.0, 0.0, -96.0, 0.0, false)
        }

        var sumSq = 0.0
        var peakAbs = 0.0
        for (sample in samples) {
            val s = sample.toDouble()
            sumSq += s * s
            val absVal = abs(s)
            if (absVal > peakAbs) peakAbs = absVal
        }

        val rms = sqrt(sumSq / samples.size)
        val dbFs = if (rms > 1e-6) 20.0 * log10(rms) else -96.0
        val crestFactor = if (rms > 1e-6) peakAbs / rms else 0.0

        if (dbFs < noiseGateDb) {
            return YinDetectionResult(null, 0.0, rms, dbFs, crestFactor, false)
        }

        if (transientGuardEnabled && crestFactor > 6.5) {
            return YinDetectionResult(null, 0.0, rms, dbFs, crestFactor, true)
        }

        val halfLen = min(samples.size / 2, 2048)
        val minTau = max(2, (sampleRate / maxHz).toInt())
        val maxTau = min(halfLen - 2, (sampleRate / minHz).toInt())

        if (maxTau <= minTau) {
            return YinDetectionResult(null, 0.0, rms, dbFs, crestFactor, false)
        }

        val diff = DoubleArray(maxTau + 1)
        val cmndf = DoubleArray(maxTau + 1)
        cmndf[0] = 1.0

        for (tau in 1..maxTau) {
            var sum = 0.0
            for (i in 0 until halfLen) {
                val delta = samples[i].toDouble() - samples[i + tau].toDouble()
                sum += delta * delta
            }
            diff[tau] = sum
        }

        var runningSum = 0.0
        for (tau in 1..maxTau) {
            runningSum += diff[tau]
            cmndf[tau] = if (runningSum > 1e-12) diff[tau] * tau / runningSum else 1.0
        }

        var bestTau = -1
        for (tau in minTau..maxTau) {
            if (cmndf[tau] < yinThreshold) {
                var candidate = tau
                while (candidate + 1 <= maxTau && cmndf[candidate + 1] < cmndf[candidate]) {
                    candidate++
                }
                bestTau = candidate
                break
            }
        }

        if (bestTau == -1) {
            var globalMin = Double.MAX_VALUE
            for (tau in minTau..maxTau) {
                if (cmndf[tau] < globalMin) {
                    globalMin = cmndf[tau]
                    bestTau = tau
                }
            }
        }

        if (bestTau <= 0) {
            return YinDetectionResult(null, 0.0, rms, dbFs, crestFactor, false)
        }

        val confidence = max(0.0, min(1.0, 1.0 - cmndf[bestTau]))
        if (confidence < 0.42) {
            return YinDetectionResult(null, confidence, rms, dbFs, crestFactor, false)
        }

        // Parabolic interpolation around bestTau
        val refinedTau = if (bestTau in (minTau + 1) until maxTau) {
            val s0 = cmndf[bestTau - 1]
            val s1 = cmndf[bestTau]
            val s2 = cmndf[bestTau + 1]
            val denom = 2.0 * (2.0 * s1 - s2 - s0)
            if (abs(denom) > 1e-12) bestTau + (s2 - s0) / denom else bestTau.toDouble()
        } else {
            bestTau.toDouble()
        }

        val hz = if (refinedTau > 0.0) sampleRate / refinedTau else null
        return YinDetectionResult(
            f0Hz = hz?.let { ((it * 100.0).roundToInt()) / 100.0 },
            confidence = confidence,
            rms = rms,
            dbFs = dbFs,
            crestFactor = crestFactor,
            rejectedTransient = false,
        )
    }
}

class PitchStabilizer(
    private val windowSize: Int = 7,
    private val deadbandCents: Double = 6.0,
    private val silenceHoldMs: Long = 240L,
) {
    private val buffer = ArrayDeque<Double>()
    private var smoothedHz: Double? = null
    private var lastValidMs: Long = 0L

    fun push(rawHz: Double?, nowMs: Long, smoothingMs: Int = 140): Double? {
        if (rawHz == null || !rawHz.isFinite() || rawHz < 12.0) {
            if (smoothedHz != null && nowMs - lastValidMs <= silenceHoldMs) {
                return smoothedHz
            }
            buffer.clear()
            smoothedHz = null
            return null
        }

        lastValidMs = nowMs
        buffer.addLast(rawHz)
        if (buffer.size > windowSize) buffer.removeFirst()

        val sorted = buffer.sorted()
        val medianHz = sorted[sorted.size / 2]

        val current = smoothedHz
        if (current == null) {
            smoothedHz = medianHz
            return medianHz
        }

        val relDiff = abs(medianHz - current) / max(1e-6, current)
        if (relDiff > 0.32) {
            smoothedHz = medianHz
            return medianHz
        }

        val centsDiff = abs(1200.0 * ln(medianHz / current) / ln(2.0))
        if (centsDiff < deadbandCents) {
            return current
        }

        val clampedSmooth = smoothingMs.coerceIn(40, 400).toDouble()
        val alpha = (36.0 / clampedSmooth).coerceIn(0.08, 0.65)
        val next = ((current * (1.0 - alpha) + medianHz * alpha) * 100.0).roundToInt() / 100.0
        smoothedHz = next
        return next
    }

    fun reset() {
        buffer.clear()
        smoothedHz = null
        lastValidMs = 0L
    }
}

class SustainedNoteLocker(
    private val graceGapMs: Long = 130L,
    private val toleranceSemitones: Int = 1,
) {
    private var candidateMidi: Int? = null
    private var candidateStartMs: Long = 0L
    private var lastSampleMs: Long = 0L
    private val candidateSamples = mutableListOf<Double>()

    private var lockedHz: Double? = null
    private var lockedDurationMs: Long = 0L
    private val history = mutableListOf<SustainedHoldEntry>()

    fun update(
        stabilizedHz: Double?,
        nowMs: Long,
        sustainThresholdMs: Long = 450L,
        a4Ref: Double = 440.0,
    ): SustainedHoldSnapshot {
        if (stabilizedHz == null || !stabilizedHz.isFinite()) {
            if (candidateMidi == null || nowMs - lastSampleMs > graceGapMs) {
                candidateMidi = null
                candidateStartMs = 0L
                candidateSamples.clear()
            }
            val lockedInfo = NoteMapper.mapFrequency(lockedHz, a4Ref)
            return SustainedHoldSnapshot(
                lockedHz = lockedHz,
                lockedNoteLabel = lockedInfo.label,
                lockedDurationMs = lockedDurationMs,
                acquiringLabel = "—",
                progressPct = 0,
                isHolding = lockedHz != null,
                history = history.toList(),
            )
        }

        val noteInfo = NoteMapper.mapFrequency(stabilizedHz, a4Ref)
        val midi = noteInfo.midi ?: return snapshot(a4Ref)
        lastSampleMs = nowMs

        val matches = candidateMidi != null && abs(midi - (candidateMidi ?: midi)) <= toleranceSemitones
        if (matches) {
            candidateSamples.add(stabilizedHz)
            if (candidateSamples.size > 120) candidateSamples.removeAt(0)

            val elapsed = max(0L, nowMs - candidateStartMs)
            val progressPct = ((elapsed.toDouble() / sustainThresholdMs) * 100.0).roundToInt().coerceIn(0, 100)

            if (elapsed >= sustainThresholdMs) {
                val sorted = candidateSamples.sorted()
                val trim = (sorted.size * 0.15).toInt()
                val core = sorted.subList(trim, (sorted.size - trim).coerceAtLeast(trim + 1))
                val avgHz = ((core.average() * 100.0).roundToInt()) / 100.0

                val lockedInfo = NoteMapper.mapFrequency(avgHz, a4Ref)
                lockedHz = avgHz
                lockedDurationMs = elapsed

                val latest = history.firstOrNull()
                if (latest != null && latest.noteLabel == lockedInfo.label) {
                    history[0] = latest.copy(hz = avgHz, durationMs = elapsed)
                } else {
                    history.add(0, SustainedHoldEntry(lockedInfo.label, avgHz, elapsed))
                    if (history.size > 10) history.removeAt(history.lastIndex)
                }

                return SustainedHoldSnapshot(
                    lockedHz = avgHz,
                    lockedNoteLabel = lockedInfo.label,
                    lockedDurationMs = elapsed,
                    acquiringLabel = lockedInfo.label,
                    progressPct = 100,
                    isHolding = true,
                    history = history.toList(),
                )
            }

            val lockedInfo = NoteMapper.mapFrequency(lockedHz, a4Ref)
            return SustainedHoldSnapshot(
                lockedHz = lockedHz,
                lockedNoteLabel = lockedInfo.label,
                lockedDurationMs = lockedDurationMs,
                acquiringLabel = noteInfo.label,
                progressPct = progressPct,
                isHolding = lockedHz != null,
                history = history.toList(),
            )
        }

        candidateMidi = midi
        candidateStartMs = nowMs
        candidateSamples.clear()
        candidateSamples.add(stabilizedHz)

        val lockedInfo = NoteMapper.mapFrequency(lockedHz, a4Ref)
        return SustainedHoldSnapshot(
            lockedHz = lockedHz,
            lockedNoteLabel = lockedInfo.label,
            lockedDurationMs = lockedDurationMs,
            acquiringLabel = noteInfo.label,
            progressPct = 0,
            isHolding = lockedHz != null,
            history = history.toList(),
        )
    }

    fun snapshot(a4Ref: Double = 440.0): SustainedHoldSnapshot {
        val lockedInfo = NoteMapper.mapFrequency(lockedHz, a4Ref)
        return SustainedHoldSnapshot(
            lockedHz = lockedHz,
            lockedNoteLabel = lockedInfo.label,
            lockedDurationMs = lockedDurationMs,
            acquiringLabel = "—",
            progressPct = 0,
            isHolding = lockedHz != null,
            history = history.toList(),
        )
    }

    fun clearHold() {
        lockedHz = null
        lockedDurationMs = 0L
        candidateMidi = null
        candidateStartMs = 0L
        candidateSamples.clear()
    }
}
