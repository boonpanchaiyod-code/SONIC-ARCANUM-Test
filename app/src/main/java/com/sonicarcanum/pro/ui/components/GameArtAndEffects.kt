package com.sonicarcanum.pro.ui.components

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sonicarcanum.pro.R
import com.sonicarcanum.pro.ui.theme.AmberPrimary
import com.sonicarcanum.pro.ui.theme.CyanAccent
import com.sonicarcanum.pro.ui.theme.LabBg
import com.sonicarcanum.pro.ui.theme.LabBorder
import com.sonicarcanum.pro.ui.theme.LabSurface
import com.sonicarcanum.pro.ui.theme.TextPrimary

fun heroDrawableFor(heroId: String): Int = when (heroId) {
    "aurelia" -> R.drawable.hero_aurelia_emblem
    "noctis" -> R.drawable.hero_noctis_emblem
    "lyris" -> R.drawable.hero_lyris_emblem
    else -> R.drawable.hero_ignis_emblem
}

fun bossDrawableFor(regionId: String): Int = when (regionId) {
    "R4" -> R.drawable.boss_abyssal_sovereign
    else -> R.drawable.boss_violet_colossus
}

@Composable
fun HeroAvatar(
    heroId: String,
    accentHex: Long,
    size: Dp = 48.dp,
) {
    Image(
        painter = painterResource(id = heroDrawableFor(heroId)),
        contentDescription = heroId,
        contentScale = ContentScale.Crop,
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .border(2.dp, Color(accentHex), CircleShape),
    )
}

@Composable
fun ScreenTopBar(
    title: String,
    gold: Int,
    gems: Int,
    onBack: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(LabSurface.copy(alpha = 0.92f), RoundedCornerShape(12.dp))
            .border(1.dp, LabBorder, RoundedCornerShape(12.dp))
            .padding(horizontal = 8.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(
                    imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                    contentDescription = "Back",
                    tint = AmberPrimary,
                )
            }
            Text(
                text = title,
                color = TextPrimary,
                fontSize = 15.sp,
                fontWeight = FontWeight.Bold,
                letterSpacing = 0.5.sp,
            )
        }
        CurrencyPills(gold = gold, gems = gems)
    }
}

@Composable
fun CurrencyPills(gold: Int, gems: Int) {
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(
            modifier = Modifier
                .background(Color(0xFF1A1506), RoundedCornerShape(8.dp))
                .border(1.dp, AmberPrimary.copy(alpha = 0.6f), RoundedCornerShape(8.dp))
                .padding(horizontal = 8.dp, vertical = 4.dp),
        ) {
            Text(
                text = "G $gold",
                color = AmberPrimary,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
            )
        }
        Box(
            modifier = Modifier
                .background(Color(0xFF071A26), RoundedCornerShape(8.dp))
                .border(1.dp, CyanAccent.copy(alpha = 0.6f), RoundedCornerShape(8.dp))
                .padding(horizontal = 8.dp, vertical = 4.dp),
        ) {
            Text(
                text = "GEM $gems",
                color = CyanAccent,
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
            )
        }
    }
}

@Composable
fun ArcanePortalOverlay(modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "portal")
    val pulse by transition.animateFloat(
        initialValue = 0.85f,
        targetValue = 1.12f,
        animationSpec = infiniteRepeatable(tween(2200, easing = LinearEasing), RepeatMode.Reverse),
        label = "pulse",
    )
    Canvas(modifier = modifier.fillMaxSize()) {
        val center = Offset(size.width * 0.5f, size.height * 0.44f)
        val radius = size.minDimension * 0.22f * pulse
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(CyanAccent.copy(alpha = 0.28f), Color.Transparent),
                center = center,
                radius = radius * 1.6f,
            ),
            radius = radius * 1.6f,
            center = center,
        )
        drawCircle(
            color = CyanAccent.copy(alpha = 0.42f),
            radius = radius,
            center = center,
            style = Stroke(width = 2.dp.toPx()),
        )
    }
}

@Composable
fun StanceCharacterCanvas(accentHex: Long, modifier: Modifier = Modifier) {
    val transition = rememberInfiniteTransition(label = "stance")
    val bob by transition.animateFloat(
        initialValue = -5f,
        targetValue = 5f,
        animationSpec = infiniteRepeatable(tween(1100, easing = LinearEasing), RepeatMode.Reverse),
        label = "bob",
    )
    val accent = Color(accentHex)
    Canvas(
        modifier = modifier
            .background(LabBg, RoundedCornerShape(12.dp))
            .border(1.dp, accent.copy(alpha = 0.45f), RoundedCornerShape(12.dp)),
    ) {
        val cx = size.width * 0.5f
        val cy = size.height * 0.68f + bob
        drawOval(
            color = CyanAccent.copy(alpha = 0.25f),
            topLeft = Offset(cx - 46f, size.height * 0.78f),
            size = androidx.compose.ui.geometry.Size(92f, 20f),
        )
        drawCircle(color = accent, radius = 20f, center = Offset(cx, cy - 34f))
        drawRect(
            color = accent.copy(alpha = 0.85f),
            topLeft = Offset(cx - 16f, cy - 12f),
            size = androidx.compose.ui.geometry.Size(32f, 34f),
        )
        drawLine(
            color = CyanAccent,
            start = Offset(cx + 14f, cy),
            end = Offset(cx + 46f, cy - 38f),
            strokeWidth = 5f,
        )
    }
}

@Composable
fun ToastBanner(message: String?, onDismiss: () -> Unit) {
    if (message == null) return
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(Color(0xFF0E2230), RoundedCornerShape(10.dp))
            .border(1.dp, CyanAccent, RoundedCornerShape(10.dp))
            .padding(horizontal = 12.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(text = message, color = TextPrimary, fontSize = 12.sp, modifier = Modifier.weight(1f))
        Spacer(modifier = Modifier.width(8.dp))
        androidx.compose.material3.TextButton(onClick = onDismiss) {
            Text("OK", color = AmberPrimary, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        }
    }
}
