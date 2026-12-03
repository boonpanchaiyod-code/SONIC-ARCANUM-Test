package com.sonicarcanum.pro.audio

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import androidx.core.content.ContextCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch

data class AudioCaptureSample(
    val samples: FloatArray,
    val sampleRate: Int,
)

/**
 * Safe Android AudioRecord capture engine probing 192 kHz / 96 kHz / 48 kHz / 44.1 kHz
 * with runtime permission verification and clean lifecycle cancellation.
 */
class AudioRecorderEngine(private val context: Context) {
    private var audioRecord: AudioRecord? = null
    private var captureJob: Job? = null

    fun hasRecordAudioPermission(): Boolean {
        return ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
    }

    fun start(
        scope: CoroutineScope,
        onFrame: (AudioCaptureSample) -> Unit,
        onError: (String) -> Unit,
    ): Int {
        stop()

        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (!granted) {
            onError("ยังไม่ได้รับสิทธิ์ใช้งานไมโครโฟน (RECORD_AUDIO)")
            return 0
        }

        val (record, selectedRate) = openBestRecorder(onError) ?: return 0
        audioRecord = record

        val readSizeShorts = if (selectedRate >= 96_000) 4096 else 2048
        val shortBuffer = ShortArray(readSizeShorts)
        val floatBuffer = FloatArray(readSizeShorts)

        try {
            record.startRecording()
        } catch (ex: IllegalStateException) {
            stop()
            onError(ex.message ?: "เริ่มบันทึกเสียงล้มเหลว")
            return 0
        }

        captureJob = scope.launch(Dispatchers.Default) {
            while (isActive) {
                val readCount = record.read(shortBuffer, 0, shortBuffer.size)
                if (readCount > 0) {
                    for (i in 0 until readCount) {
                        floatBuffer[i] = shortBuffer[i] / 32768f
                    }
                    val copy = if (readCount == floatBuffer.size) {
                        floatBuffer.copyOf()
                    } else {
                        floatBuffer.copyOf(readCount)
                    }
                    onFrame(AudioCaptureSample(copy, selectedRate))
                }
            }
        }

        return selectedRate
    }

    @SuppressLint("MissingPermission")
    private fun openBestRecorder(onError: (String) -> Unit): Pair<AudioRecord, Int>? {
        val candidateRates = listOf(192_000, 96_000, 48_000, 44_100)
        for (rate in candidateRates) {
            val minBytes = AudioRecord.getMinBufferSize(
                rate,
                AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT,
            )
            if (minBytes <= 0) continue

            val frameSamples = if (rate >= 96_000) 8192 else 4096
            val targetBytes = maxOf(minBytes * 2, frameSamples * 2)

            try {
                val candidate = AudioRecord(
                    MediaRecorder.AudioSource.MIC,
                    rate,
                    AudioFormat.CHANNEL_IN_MONO,
                    AudioFormat.ENCODING_PCM_16BIT,
                    targetBytes,
                )
                if (candidate.state == AudioRecord.STATE_INITIALIZED) {
                    return candidate to rate
                }
                candidate.release()
            } catch (_: SecurityException) {
                onError("สิทธิ์เข้าถึงไมโครโฟนถูกปฏิเสธ")
                return null
            } catch (_: IllegalArgumentException) {
                // Probe next lower supported sample rate
            }
        }
        onError("ไม่สามารถเปิดฮาร์ดแวร์ไมโครโฟนบนอุปกรณ์นี้ได้")
        return null
    }

    fun stop() {
        captureJob?.cancel()
        captureJob = null
        audioRecord?.let { rec ->
            try {
                if (rec.recordingState == AudioRecord.RECORDSTATE_RECORDING) {
                    rec.stop()
                }
            } catch (_: IllegalStateException) {
                // Ignore already-stopped AudioRecord
            } finally {
                rec.release()
            }
        }
        audioRecord = null
    }
}
