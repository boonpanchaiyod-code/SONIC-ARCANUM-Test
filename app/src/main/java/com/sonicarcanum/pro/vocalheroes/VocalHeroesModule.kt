package com.sonicarcanum.pro.vocalheroes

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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val CosmicBgTop = Color(0xFF0A0B24)
private val CosmicBgBottom = Color(0xFF140B2E)
private val NeonBlue = Color(0xFF22D3EE)
private val NeonPurple = Color(0xFFA855F7)
private val RadiantGold = Color(0xFFFBBF24)
private val CardBg = Color(0xFF0E122C)

/**
 * Self-contained 7-screen Jetpack Compose implementation of Vocal Heroes:
 * 1. MAIN_HOME
 * 2. UPLOAD_MUSIC (MP3/WAV <= 100MB validated)
 * 3. KARAOKE_PLAYER
 * 4. VOICE_ANALYSIS (Strictly measured acoustic telemetry)
 * 5. VOCAL_TRAINING
 * 6. CHARACTER_MAGIC (Fictional sound-reactive abilities clearly separated)
 * 7. LIBRARY_SETTINGS
 */
@Composable
fun VocalHeroesRootScreen(
    songs: List<VocalHeroSong>,
    recentlyPlayedIds: List<String>,
    telemetry: MeasuredVoiceTelemetry,
    trainingHistory: List<TrainingSessionRecord>,
    saveHistoryLocally: Boolean,
    micPermissionGranted: Boolean,
    onLaunchFilePicker: () -> Unit,
    onToggleMic: () -> Unit,
    onRequestMicPermission: () -> Unit,
    onTogglePlayPause: (VocalHeroSong) -> Unit,
    onSeekTrack: (Float) -> Unit,
    onToggleRepeat: () -> Unit,
    onDeleteSong: (String) -> Unit,
    onToggleSaveHistory: (Boolean) -> Unit,
    onClearPrivacyData: () -> Unit,
) {
    var route by remember { mutableStateOf(VocalHeroRoute.MAIN_HOME) }
    var selectedSong by remember(songs) { mutableStateOf(songs.firstOrNull()) }
    var magicState by remember(telemetry) {
        val aura = (((telemetry.dbFs + 72f) / 62f) * 100f).toInt().coerceIn(15, 100)
        mutableStateOf(CharacterMagicState(soundReactiveAuraPct = aura))
    }

    Scaffold(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(listOf(CosmicBgTop, CosmicBgBottom)))
            .safeDrawingPadding(),
        containerColor = Color.Transparent,
        bottomBar = {
            NavigationBar(containerColor = Color(0xFF08091C)) {
                val navItems = listOf(
                    VocalHeroRoute.MAIN_HOME to "Home",
                    VocalHeroRoute.UPLOAD_MUSIC to "Upload",
                    VocalHeroRoute.KARAOKE_PLAYER to "Karaoke",
                    VocalHeroRoute.VOICE_ANALYSIS to "Analyze",
                    VocalHeroRoute.CHARACTER_MAGIC to "Hero",
                )
                navItems.forEach { (target, label) ->
                    NavigationBarItem(
                        selected = route == target,
                        onClick = { route = target },
                        icon = { Text(label.take(1), color = if (route == target) RadiantGold else NeonBlue, fontWeight = FontWeight.Bold) },
                        label = { Text(label, fontSize = 10.sp, color = if (route == target) RadiantGold else Color.LightGray) },
                    )
                }
            }
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "VOCAL HEROES",
                    color = RadiantGold,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.ExtraBold,
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Train",
                        color = NeonBlue,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.clickable { route = VocalHeroRoute.VOCAL_TRAINING },
                    )
                    Text(
                        text = "Settings",
                        color = NeonPurple,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.clickable { route = VocalHeroRoute.LIBRARY_SETTINGS },
                    )
                }
            }

            when (route) {
                VocalHeroRoute.MAIN_HOME -> {
                    val recent = recentlyPlayedIds.mapNotNull { id -> songs.find { it.id == id } }
                    Text("Recently Played (${recent.size})", color = RadiantGold, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(songs, key = { it.id }) { song ->
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(CardBg)
                                    .border(1.dp, NeonBlue.copy(alpha = 0.4f), RoundedCornerShape(12.dp))
                                    .clickable {
                                        selectedSong = song
                                        onTogglePlayPause(song)
                                        route = VocalHeroRoute.KARAOKE_PLAYER
                                    }
                                    .padding(12.dp),
                            ) {
                                Text(song.title, color = Color.White, fontWeight = FontWeight.Bold)
                                Text("${song.artist} · ${song.format} · ${song.durationSec}s", color = NeonBlue, fontSize = 11.sp)
                            }
                        }
                    }
                }

                VocalHeroRoute.UPLOAD_MUSIC -> {
                    var titleInput by remember { mutableStateOf("") }
                    var artistInput by remember { mutableStateOf("") }
                    Text("Upload MP3 / WAV (Max 100 MB)", color = NeonPurple, fontWeight = FontWeight.Bold)
                    OutlinedTextField(value = titleInput, onValueChange = { titleInput = it }, label = { Text("Song Title") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = artistInput, onValueChange = { artistInput = it }, label = { Text("Artist") }, modifier = Modifier.fillMaxWidth())
                    Button(
                        onClick = onLaunchFilePicker,
                        colors = ButtonDefaults.buttonColors(containerColor = RadiantGold, contentColor = Color.Black),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Pick MP3 or WAV File", fontWeight = FontWeight.Black)
                    }
                }

                VocalHeroRoute.KARAOKE_PLAYER -> {
                    var seekPos by remember { mutableFloatStateOf(0f) }
                    val song = selectedSong ?: songs.firstOrNull()
                    if (song != null) {
                        Text(song.title, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                        Text(
                            text = if (song.userLyrics.isNotEmpty()) song.userLyrics.joinToString("\n") else "No user-provided lyrics attached.",
                            color = RadiantGold,
                            fontSize = 13.sp,
                        )
                        Slider(
                            value = seekPos,
                            onValueChange = {
                                seekPos = it
                                onSeekTrack(it)
                            },
                            valueRange = 0f..song.durationSec.coerceAtLeast(1).toFloat(),
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = { onTogglePlayPause(song) }) { Text("Play / Pause") }
                            Button(onClick = onToggleRepeat) { Text("Repeat") }
                            Button(onClick = onToggleMic) { Text(if (telemetry.isMicActive) "Mic ON" else "Mic OFF") }
                        }
                    }
                }

                VocalHeroRoute.VOICE_ANALYSIS -> {
                    Text("Measured Acoustic Telemetry", color = NeonBlue, fontWeight = FontWeight.Bold)
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(CardBg)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        Text("Note: ${telemetry.noteLabel} (Oct ${telemetry.octave ?: "—"})", color = RadiantGold, fontSize = 20.sp, fontWeight = FontWeight.Black)
                        Text("Frequency: ${telemetry.frequencyHz} Hz · Cents: ${telemetry.centsDeviation}c", color = Color.White)
                        Text("Stable Tracking: ${if (telemetry.isStableLocked) "LOCKED" else "TRACKING"}", color = NeonBlue)
                    }
                    Button(onClick = onToggleMic, modifier = Modifier.fillMaxWidth()) {
                        Text(if (telemetry.isMicActive) "Stop Microphone" else "Start Real-Time Analysis")
                    }
                }

                VocalHeroRoute.VOCAL_TRAINING -> {
                    Text("Vocal Training Drills & History (${trainingHistory.size})", color = RadiantGold, fontWeight = FontWeight.Bold)
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        items(trainingHistory, key = { it.id }) { item ->
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(CardBg)
                                    .padding(12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Column {
                                    Text(item.drillName, color = Color.White, fontWeight = FontWeight.Bold)
                                    Text("${item.targetNote} · Range ${item.measuredRange}", color = NeonBlue, fontSize = 11.sp)
                                }
                                Text("${item.accuracyPct}%", color = RadiantGold, fontWeight = FontWeight.Black)
                            }
                        }
                    }
                }

                VocalHeroRoute.CHARACTER_MAGIC -> {
                    Text("Original Hero & Sound-Reactive Magic", color = RadiantGold, fontWeight = FontWeight.Bold)
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(CardBg)
                            .border(1.dp, NeonBlue.copy(alpha = 0.45f), RoundedCornerShape(12.dp))
                            .padding(12.dp),
                    ) {
                        Text("Measured Voice Data: ${telemetry.noteLabel} · ${telemetry.frequencyHz} Hz", color = NeonBlue, fontSize = 12.sp)
                    }
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(CardBg)
                            .border(1.dp, NeonPurple.copy(alpha = 0.5f), RoundedCornerShape(12.dp))
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text("Fictional Game Resonance (Simulation Only)", color = NeonPurple, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        LinearProgressIndicator(progress = { magicState.soundReactiveAuraPct / 100f }, modifier = Modifier.fillMaxWidth())
                        Button(onClick = { magicState = magicState.copy(lastCastTitle = "${magicState.heroName} casts Harmonic Resonance!") }) {
                            Text("Trigger Voice-Reactive Magic VFX")
                        }
                        magicState.lastCastTitle?.let { Text(it, color = RadiantGold, fontSize = 12.sp) }
                    }
                }

                VocalHeroRoute.LIBRARY_SETTINGS -> {
                    Text("Library, Permissions & Privacy", color = NeonBlue, fontWeight = FontWeight.Bold)
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("Mic Permission: ${if (micPermissionGranted) "Granted" else "Required"}", color = Color.White)
                        Button(onClick = onRequestMicPermission) { Text("Verify Mic") }
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Text("Save Practice History", color = Color.White)
                        Switch(checked = saveHistoryLocally, onCheckedChange = onToggleSaveHistory)
                    }
                    Spacer(Modifier.height(4.dp))
                    Button(
                        onClick = onClearPrivacyData,
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF9F1239)),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Text("Clear Practice & Recent Plays")
                    }
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(songs, key = { it.id }) { s ->
                            Row(
                                modifier = Modifier.fillMaxWidth().clip(RoundedCornerShape(8.dp)).background(CardBg).padding(10.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text("${s.title} (${s.sizeMb} MB)", color = Color.White, fontSize = 12.sp)
                                Text("Delete", color = Color(0xFFFB7185), fontSize = 12.sp, modifier = Modifier.clickable { onDeleteSong(s.id) })
                            }
                        }
                    }
                }
            }
        }
    }
}
