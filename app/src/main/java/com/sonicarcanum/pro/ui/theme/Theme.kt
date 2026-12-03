package com.sonicarcanum.pro.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val LabBg = Color(0xFF07090E)
val LabSurface = Color(0xFF0D1119)
val LabBorder = Color(0xFF1E293B)
val AmberPrimary = Color(0xFFFBBF24)
val CyanAccent = Color(0xFF22D3EE)
val EmeraldLock = Color(0xFF34D399)
val RoseAlert = Color(0xFFFB7185)
val TextPrimary = Color(0xFFF1F5F9)
val TextMuted = Color(0xFF94A3B8)

private val SonicDarkScheme = darkColorScheme(
    primary = AmberPrimary,
    onPrimary = Color(0xFF090D16),
    secondary = CyanAccent,
    onSecondary = Color(0xFF041019),
    tertiary = EmeraldLock,
    background = LabBg,
    onBackground = TextPrimary,
    surface = LabSurface,
    onSurface = TextPrimary,
    surfaceVariant = Color(0xFF131A26),
    onSurfaceVariant = TextMuted,
    error = RoseAlert,
    outline = LabBorder,
)

@Composable
fun SonicArcanumTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = SonicDarkScheme,
        content = content,
    )
}
