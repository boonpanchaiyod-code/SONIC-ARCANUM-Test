package com.sonicarcanum.pro.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.LockOpen
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sonicarcanum.pro.ui.theme.AmberPrimary
import com.sonicarcanum.pro.ui.theme.CyanAccent
import com.sonicarcanum.pro.ui.theme.EmeraldLock
import com.sonicarcanum.pro.ui.theme.LabBg
import com.sonicarcanum.pro.ui.theme.LabBorder
import com.sonicarcanum.pro.ui.theme.LabSurface
import com.sonicarcanum.pro.ui.theme.RoseAlert
import com.sonicarcanum.pro.ui.theme.TextMuted
import com.sonicarcanum.pro.ui.theme.TextPrimary
import java.util.Locale
import kotlin.math.abs

@Composable
fun SonicArcanumScreen(
    state: SonicUiState,
    onRequestMicStart: () -> Unit,
    onStopMic: () -> Unit,
    onToggleSweepSim: () -> Unit,
    onToggleSustainedMode: () -> Unit,
    onClearHold: () -> Unit,
    onResetPeak: () -> Unit,
    onNoiseGateChange: (Double) -> Unit,
    onSmoothingChange: (Int) -> Unit,
    onToggleTransientGuard: () -> Unit,
    onOpenAppSettings: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(LabBg)
            .safeDrawingPadding()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        HeaderBar(
            state = state,
            onRequestMicStart = onRequestMicStart,
            onStopMic = onStopMic,
        )

        if (!state.hasMicPermission || state.errorMessage != null) {
            PermissionNoticeCard(
                state = state,
                onOpenAppSettings = onOpenAppSettings,
                onToggleSweepSim = onToggleSweepSim,
            )
        }

        PrimaryReadoutCard(
            state = state,
            onResetPeak = onResetPeak,
        )

        SustainedAutoHoldCard(
            state = state,
            onToggleSustainedMode = onToggleSustainedMode,
            onClearHold = onClearHold,
        )

        DspControlsCard(
            state = state,
            onNoiseGateChange = onNoiseGateChange,
            onSmoothingChange = onSmoothingChange,
            onToggleTransientGuard = onToggleTransientGuard,
            onToggleSweepSim = onToggleSweepSim,
        )
    }
}

@Composable
private fun HeaderBar(
    state: SonicUiState,
    onRequestMicStart: () -> Unit,
    onStopMic: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column {
            Text(
                text = "SONIC ARCANUM PRO",
                color = TextPrimary,
                fontSize = 18.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.6.sp,
            )
            Text(
                text = "${state.sampleRateHz / 1000} kHz · Nyquist ${state.nyquistHz / 1000} kHz · Oct 0–12 (94 kHz)",
                color = TextMuted,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace,
            )
        }

        Button(
            onClick = if (state.isMicRunning) onStopMic else onRequestMicStart,
            colors = ButtonDefaults.buttonColors(
                containerColor = if (state.isMicRunning) RoseAlert else AmberPrimary,
                contentColor = Color(0xFF07090E),
            ),
            shape = RoundedCornerShape(8.dp),
        ) {
            Icon(
                imageVector = if (state.isMicRunning) Icons.Rounded.Stop else Icons.Rounded.Mic,
                contentDescription = null,
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text(
                text = if (state.isMicRunning) "หยุดไมค์" else "เปิดไมค์",
                fontWeight = FontWeight.Bold,
                fontSize = 13.sp,
            )
        }
    }
}

@Composable
private fun PermissionNoticeCard(
    state: SonicUiState,
    onOpenAppSettings: () -> Unit,
    onToggleSweepSim: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(LabSurface, RoundedCornerShape(10.dp))
            .border(1.dp, AmberPrimary.copy(alpha = 0.45f), RoundedCornerShape(10.dp))
            .padding(12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(
            text = state.errorMessage
                ?: "ต้องการสิทธิ์ไมโครโฟน (RECORD_AUDIO) เพื่อวัดเสียงจริง หรือทดลองโหมดสวีปจำลองด้านล่าง",
            color = AmberPrimary,
            fontSize = 12.sp,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = onOpenAppSettings) {
                Text("ตั้งค่าสิทธิ์แอป", color = TextPrimary, fontSize = 12.sp)
            }
            OutlinedButton(onClick = onToggleSweepSim) {
                Text(
                    text = if (state.isSimulatingSweep) "หยุดโหมดสวีป" else "ทดลองสวีปเสียงหวีด",
                    color = CyanAccent,
                    fontSize = 12.sp,
                )
            }
        }
    }
}

@Composable
private fun PrimaryReadoutCard(
    state: SonicUiState,
    onResetPeak: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(LabSurface, RoundedCornerShape(12.dp))
            .border(1.dp, LabBorder, RoundedCornerShape(12.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = state.reading.registerLabel,
                color = if (state.isSustainedLocked) EmeraldLock else CyanAccent,
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
            )
            Text(
                text = "${state.reading.dbvtsCode} · ${state.reading.dbvtsName}",
                color = AmberPrimary,
                fontSize = 12.sp,
                fontFamily = FontFamily.Monospace,
            )
        }

        ReadoutNoteAndHzRow(state = state)
        WaveformCanvas(waveformPreview = state.waveformPreview)

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "Peak: ${
                    state.peakReachedHz?.let {
                        "${state.peakReachedLabel} (${String.format(Locale.US, "%.1f", it)} Hz)"
                    } ?: "—"
                }",
                color = AmberPrimary,
                fontSize = 12.sp,
                fontFamily = FontFamily.Monospace,
            )
            OutlinedButton(onClick = onResetPeak) {
                Icon(Icons.Rounded.Refresh, contentDescription = null, tint = TextMuted)
                Spacer(modifier = Modifier.width(4.dp))
                Text("รีเซ็ตพีค", color = TextPrimary, fontSize = 11.sp)
            }
        }
    }
}

@Composable
private fun ReadoutNoteAndHzRow(state: SonicUiState) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.Bottom,
    ) {
        Column {
            Text(
                text = "NOTE & OCTAVE",
                color = TextMuted,
                fontSize = 10.sp,
                fontFamily = FontFamily.Monospace,
            )
            Text(
                text = state.reading.label,
                color = if (state.isSustainedLocked) EmeraldLock else TextPrimary,
                fontSize = 44.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
            )
        }

        Column(horizontalAlignment = Alignment.End) {
            Text(
                text = String.format(Locale.US, "%.2f Hz", state.reading.hz),
                color = AmberPrimary,
                fontSize = 26.sp,
                fontWeight = FontWeight.Bold,
                fontFamily = FontFamily.Monospace,
            )
            val centsText = if (state.reading.note == "—") {
                "0¢"
            } else {
                val sign = if (state.reading.cents > 0) "+" else ""
                "$sign${state.reading.cents}¢"
            }
            val dbText = if (state.dbFs > -95.0) {
                String.format(Locale.US, "%.1f", state.dbFs)
            } else {
                "-∞"
            }
            val inTune = abs(state.reading.cents) <= 8 && state.reading.note != "—"
            Text(
                text = "Cents: $centsText · dBFS: $dbText",
                color = if (inTune) EmeraldLock else TextMuted,
                fontSize = 12.sp,
                fontFamily = FontFamily.Monospace,
            )
        }
    }
}

@Composable
private fun WaveformCanvas(waveformPreview: List<Float>) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(64.dp)
            .background(LabBg, RoundedCornerShape(8.dp))
            .border(1.dp, LabBorder, RoundedCornerShape(8.dp)),
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val midY = size.height / 2f
            drawLine(
                color = LabBorder,
                start = Offset(0f, midY),
                end = Offset(size.width, midY),
                strokeWidth = 1.dp.toPx(),
            )
            if (waveformPreview.size > 1) {
                val path = Path()
                val stepX = size.width / (waveformPreview.size - 1).coerceAtLeast(1)
                waveformPreview.forEachIndexed { idx, sample ->
                    val x = idx * stepX
                    val y = midY - (sample.coerceIn(-1f, 1f) * (size.height * 0.42f))
                    if (idx == 0) path.moveTo(x, y) else path.lineTo(x, y)
                }
                drawPath(
                    path = path,
                    color = CyanAccent,
                    style = Stroke(width = 2.dp.toPx()),
                )
            }
        }
    }
}

@Composable
private fun SustainedAutoHoldCard(
    state: SonicUiState,
    onToggleSustainedMode: () -> Unit,
    onClearHold: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(LabSurface, RoundedCornerShape(12.dp))
            .border(1.dp, LabBorder, RoundedCornerShape(12.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(
                    imageVector = if (state.isSustainedLocked) Icons.Rounded.Lock else Icons.Rounded.LockOpen,
                    contentDescription = null,
                    tint = if (state.isSustainedLocked) EmeraldLock else AmberPrimary,
                )
                Spacer(modifier = Modifier.width(8.dp))
                Column {
                    Text(
                        text = "จับเฉพาะเสียงค้าง + บล็อกอัตโนมัติ",
                        color = TextPrimary,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.SemiBold,
                    )
                    val subtitle = when {
                        state.isSustainedLocked -> "ล็อกค้าง ${state.reading.label} (${state.lockedDurationMs} ms)"
                        state.acquiringPct > 0 -> "กำลังจับ ${state.acquiringLabel} (${state.acquiringPct}%)"
                        else -> "เสียงกระแทกสั้นกว่า ${state.sustainThresholdMs} ms จะถูกตัดออก"
                    }
                    Text(text = subtitle, color = TextMuted, fontSize = 11.sp)
                }
            }
            Switch(
                checked = state.sustainedOnlyMode,
                onCheckedChange = { onToggleSustainedMode() },
                colors = SwitchDefaults.colors(checkedThumbColor = EmeraldLock),
            )
        }

        if (state.acquiringPct in 1..99) {
            LinearProgressIndicator(
                progress = { state.acquiringPct / 100f },
                modifier = Modifier.fillMaxWidth(),
                color = AmberPrimary,
                trackColor = LabBg,
            )
        }

        if (state.isSustainedLocked) {
            OutlinedButton(onClick = onClearHold, modifier = Modifier.fillMaxWidth()) {
                Text("ปลดล็อกค่าที่ค้างไว้", color = AmberPrimary, fontSize = 12.sp)
            }
        }

        if (state.lockHistory.isNotEmpty()) {
            HorizontalDivider(color = LabBorder)
            state.lockHistory.take(4).forEach { entry ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = entry.noteLabel,
                        color = EmeraldLock,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp,
                    )
                    Text(
                        text = String.format(Locale.US, "%.1f Hz · %.2fs", entry.hz, entry.durationMs / 1000.0),
                        color = TextMuted,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 12.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun DspControlsCard(
    state: SonicUiState,
    onNoiseGateChange: (Double) -> Unit,
    onSmoothingChange: (Int) -> Unit,
    onToggleTransientGuard: () -> Unit,
    onToggleSweepSim: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(LabSurface, RoundedCornerShape(12.dp))
            .border(1.dp, LabBorder, RoundedCornerShape(12.dp))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Text(
            text = "DSP & NOISE STABILIZER",
            color = TextPrimary,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            fontFamily = FontFamily.Monospace,
        )

        Text(
            text = "Noise Gate: ${state.noiseGateDb.toInt()} dBFS",
            color = TextMuted,
            fontSize = 12.sp,
            fontFamily = FontFamily.Monospace,
        )
        Slider(
            value = state.noiseGateDb.toFloat(),
            onValueChange = { onNoiseGateChange(it.toDouble()) },
            valueRange = -76f..-24f,
            colors = SliderDefaults.colors(thumbColor = AmberPrimary, activeTrackColor = AmberPrimary),
        )

        Text(
            text = "Pitch Smoothing: ${state.smoothingMs} ms",
            color = TextMuted,
            fontSize = 12.sp,
            fontFamily = FontFamily.Monospace,
        )
        Slider(
            value = state.smoothingMs.toFloat(),
            onValueChange = { onSmoothingChange(it.toInt()) },
            valueRange = 40f..400f,
            colors = SliderDefaults.colors(thumbColor = CyanAccent, activeTrackColor = CyanAccent),
        )

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = "Transient Crest Guard (กันเสียงกระแทก)",
                color = TextPrimary,
                fontSize = 12.sp,
            )
            Switch(
                checked = state.transientGuardEnabled,
                onCheckedChange = { onToggleTransientGuard() },
                colors = SwitchDefaults.colors(checkedThumbColor = CyanAccent),
            )
        }

        OutlinedButton(onClick = onToggleSweepSim, modifier = Modifier.fillMaxWidth()) {
            Text(
                text = if (state.isSimulatingSweep) "หยุดจำลองสวีปเสียงหวีด" else "จำลองสวีปเสียงหวีด (C5–C9)",
                color = CyanAccent,
                fontSize = 12.sp,
            )
        }
    }
}
