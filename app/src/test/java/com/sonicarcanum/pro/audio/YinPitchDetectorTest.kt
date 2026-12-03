package com.sonicarcanum.pro.audio

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin

class YinPitchDetectorTest {

    private fun generateHarmonicTone(freqHz: Double, sampleRate: Int, size: Int): FloatArray {
        val out = FloatArray(size)
        for (i in 0 until size) {
            val p = 2.0 * PI * freqHz * i / sampleRate
            out[i] = (0.35 * sin(p) + 0.14 * sin(p * 2.0) + 0.06 * sin(p * 3.0)).toFloat()
        }
        return out
    }

    @Test
    fun noteMapper_coversOctave0To94kHzAcrossAllNotes() {
        val c0 = NoteMapper.mapFrequency(16.3516)
        assertEquals("C0", c0.label)
        assertEquals(0, c0.octave)

        val a4 = NoteMapper.mapFrequency(440.0)
        assertEquals("A4", a4.label)
        assertEquals(0, a4.cents)

        val c7 = NoteMapper.mapFrequency(2093.0045)
        assertEquals("C7", c7.label)

        val ultra94k = NoteMapper.mapFrequency(94_000.0)
        assertEquals("F#11", ultra94k.label)
    }

    @Test
    fun yinDetector_tracksFundamentalWithoutOctaveErrors() {
        val sr = 48_000
        val targets = listOf(110.0, 440.0, 1046.5, 2093.0)
        for (target in targets) {
            val frame = generateHarmonicTone(target, sr, 4096)
            val result = YinPitchDetector.analyzeFrame(frame, sr)
            assertNotNull("Expected detection for $target Hz", result.f0Hz)
            val detected = result.f0Hz ?: 0.0
            val relError = abs(detected - target) / target
            assertTrue("Relative error too high for $target Hz: $detected", relError < 0.01)
            assertTrue(result.confidence > 0.75)
        }
    }

    @Test
    fun yinDetector_rejectsSharpTransientClicksViaCrestGuard() {
        val sr = 48_000
        val spike = FloatArray(2048) { 0.001f }
        spike[250] = 0.95f
        val result = YinPitchDetector.analyzeFrame(spike, sr, transientGuardEnabled = true)
        assertTrue(result.rejectedTransient)
        assertNull(result.f0Hz)
    }

    @Test
    fun pitchStabilizer_smoothsJitterAndRespectsDeadband() {
        val stabilizer = PitchStabilizer()
        val first = stabilizer.push(440.0, 100L, smoothingMs = 140)
        assertEquals(440.0, first ?: 0.0, 0.01)

        // Small jitter within deadband should hold steady
        val steady = stabilizer.push(440.5, 160L, smoothingMs = 140)
        assertEquals(440.0, steady ?: 0.0, 0.01)
    }

    @Test
    fun sustainedLocker_ignoresShortBurstsAndHoldsSustainedTones() {
        val locker = SustainedNoteLocker()

        locker.update(1046.5, 100L, sustainThresholdMs = 450L)
        val tooShort = locker.update(null, 400L, sustainThresholdMs = 450L)
        assertNull(tooShort.lockedHz)

        locker.update(2093.0, 1000L, sustainThresholdMs = 450L)
        locker.update(2092.5, 1250L, sustainThresholdMs = 450L)
        val locked = locker.update(2093.2, 1520L, sustainThresholdMs = 450L)
        assertEquals("C7", locked.lockedNoteLabel)
        assertTrue(locked.isHolding)

        val heldInSilence = locker.update(null, 2100L, sustainThresholdMs = 450L)
        assertEquals("C7", heldInSilence.lockedNoteLabel)
        assertTrue(heldInSilence.isHolding)
    }
}
