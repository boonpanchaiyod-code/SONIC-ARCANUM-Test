package com.sonicarcanum.pro.vocalheroes

import kotlin.math.abs
import kotlin.math.ln
import kotlin.math.roundToInt

enum class VocalHeroRoute {
    MAIN_HOME,
    UPLOAD_MUSIC,
    KARAOKE_PLAYER,
    VOICE_ANALYSIS,
    VOCAL_TRAINING,
    CHARACTER_MAGIC,
    LIBRARY_SETTINGS,
}

enum class AudioFileFormat {
    MP3,
    WAV,
    UNSUPPORTED,
}

data class AudioUploadValidation(
    val valid: Boolean,
    val format: AudioFileFormat,
    val sizeMb: Double,
    val errorMessage: String? = null,
)

data class VocalHeroSong(
    val id: String,
    val title: String,
    val artist: String,
    val durationSec: Int,
    val uriString: String? = null,
    val sizeMb: Double = 0.0,
    val format: AudioFileFormat = AudioFileFormat.MP3,
    val userLyrics: List<String> = emptyList(),
)

data class MeasuredVoiceTelemetry(
    val isMicActive: Boolean = false,
    val frequencyHz: Float = 0f,
    val noteLabel: String = "—",
    val octave: Int? = null,
    val centsDeviation: Int = 0,
    val dbFs: Float = -96f,
    val isStableLocked: Boolean = false,
)

data class CharacterMagicState(
    val heroName: String = "Lyris Bloom",
    val soundReactiveAuraPct: Int = 20,
    val lastCastTitle: String? = null,
)

data class TrainingSessionRecord(
    val id: String,
    val drillName: String,
    val targetNote: String,
    val accuracyPct: Int,
    val measuredRange: String,
)

object VocalHeroesAudioValidator {
    const val MAX_FILE_BYTES: Long = 100L * 1024L * 1024L

    fun validate(fileName: String, mimeType: String?, sizeBytes: Long): AudioUploadValidation {
        val lowerName = fileName.trim().lowercase()
        val lowerMime = (mimeType ?: "").trim().lowercase()
        val sizeMb = ((sizeBytes.toDouble() / (1024.0 * 1024.0)) * 100.0).roundToInt() / 100.0

        val isMp3 = lowerName.endsWith(".mp3") || lowerMime == "audio/mpeg" || lowerMime == "audio/mp3"
        val isWav = lowerName.endsWith(".wav") || lowerMime == "audio/wav" || lowerMime == "audio/x-wav"

        val format = when {
            isMp3 -> AudioFileFormat.MP3
            isWav -> AudioFileFormat.WAV
            else -> AudioFileFormat.UNSUPPORTED
        }

        if (format == AudioFileFormat.UNSUPPORTED) {
            return AudioUploadValidation(
                valid = false,
                format = AudioFileFormat.UNSUPPORTED,
                sizeMb = sizeMb,
                errorMessage = "Only MP3 and WAV audio files are supported.",
            )
        }
        if (sizeBytes <= 0L) {
            return AudioUploadValidation(
                valid = false,
                format = format,
                sizeMb = 0.0,
                errorMessage = "Selected audio file is empty (0 bytes).",
            )
        }
        if (sizeBytes > MAX_FILE_BYTES) {
            return AudioUploadValidation(
                valid = false,
                format = format,
                sizeMb = sizeMb,
                errorMessage = "File size $sizeMb MB exceeds the 100 MB limit.",
            )
        }
        return AudioUploadValidation(valid = true, format = format, sizeMb = sizeMb)
    }

    fun evaluateCents(targetMidi: Int, measuredHz: Float, a4Ref: Float = 440f): Int {
        if (measuredHz <= 0f) return 0
        val exactMidi = 69.0 + 12.0 * (ln((measuredHz / a4Ref).toDouble()) / ln(2.0))
        return ((exactMidi - targetMidi) * 100.0).roundToInt()
    }

    fun computeAccuracyPct(centsDiff: Int): Int {
        val absDiff = abs(centsDiff)
        return (100.0 - (absDiff / 200.0) * 100.0).roundToInt().coerceIn(0, 100)
    }
}
