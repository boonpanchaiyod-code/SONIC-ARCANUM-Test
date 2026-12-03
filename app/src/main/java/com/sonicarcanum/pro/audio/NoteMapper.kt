package com.sonicarcanum.pro.audio

import kotlin.math.log2
import kotlin.math.pow
import kotlin.math.roundToInt

data class NoteReading(
    val hz: Double,
    val note: String,
    val octave: Int?,
    val label: String,
    val midi: Int?,
    val cents: Int,
    val targetHz: Double?,
    val registerLabel: String,
    val dbvtsCode: String,
    val dbvtsName: String,
)

object NoteMapper {
    const val MAX_FREQUENCY_HZ = 94_000.0
    const val MIN_FREQUENCY_HZ = 12.0

    val NOTE_NAMES = listOf(
        "C", "C#", "D", "D#", "E", "F",
        "F#", "G", "G#", "A", "A#", "B"
    )

    fun mapFrequency(hz: Double?, a4Ref: Double = 440.0): NoteReading {
        if (hz == null || !hz.isFinite() || hz < MIN_FREQUENCY_HZ || hz > MAX_FREQUENCY_HZ * 1.25) {
            return NoteReading(
                hz = 0.0,
                note = "—",
                octave = null,
                label = "—",
                midi = null,
                cents = 0,
                targetHz = null,
                registerLabel = "รอสัญญาณเสียง (Standby)",
                dbvtsCode = "P-01",
                dbvtsName = "Standby",
            )
        }

        val exactMidi = 69.0 + 12.0 * log2(hz / a4Ref)
        val nearestMidi = exactMidi.roundToInt()
        val cents = ((exactMidi - nearestMidi) * 100.0).roundToInt()
        val noteIdx = ((nearestMidi % 12) + 12) % 12
        val note = NOTE_NAMES[noteIdx]
        val octave = kotlin.math.floor(nearestMidi / 12.0).toInt() - 1
        val targetHz = a4Ref * 2.0.pow((nearestMidi - 69) / 12.0)

        val register = when {
            hz < 65.0 -> "Sub-Bass / Octave 0–1"
            hz < 261.63 -> "Chest Voice / เสียงอก"
            hz < 523.25 -> "Mix / Bridge Register"
            hz < 1046.5 -> "Head Voice / Falsetto"
            hz < 4186.01 -> "Whistle Mode (Oct 6–7)"
            hz <= 20000.0 -> "Extreme Whistle (Oct 8–9)"
            else -> "Ultrasonic Band (20k–94k Hz)"
        }

        val (code, formName) = when {
            hz < 165.0 -> "P-01" to "Base Form"
            hz < 250.0 -> "P-04" to "Kaioken"
            hz < 380.0 -> "P-06" to "Super Saiyan"
            hz < 520.0 -> "P-12" to "SSJ2 Electric"
            hz < 780.0 -> "P-19" to "SSJ Blue"
            hz < 1050.0 -> "P-26" to "Ultra Instinct"
            hz < 4200.0 -> "W-15" to "Whistle Resonance"
            else -> "A-XII" to "Omega Chimera"
        }

        return NoteReading(
            hz = hz,
            note = note,
            octave = octave,
            label = "$note$octave",
            midi = nearestMidi,
            cents = cents,
            targetHz = targetHz,
            registerLabel = register,
            dbvtsCode = code,
            dbvtsName = formName,
        )
    }
}
