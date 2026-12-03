package com.example.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.OfflinePin
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.example.data.MdsAudioSettings
import com.example.domain.BlockGenderOption
import com.example.domain.LanguageBlockSpec
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.PastelThemeMds

/**
 * 3x3 Master LED Audio Deck (MasterLed9Deck) for B1..B9.
 * Provides instant tactile playback, live pulsing LED indicator, cached 0KB badge,
 * and per-block gender toggle right on the pad.
 */
@Composable
fun MasterLed9Deck(
    blocks: List<LanguageBlockSpec>,
    settings: MdsAudioSettings,
    activePlayingBlockId: String?,
    cachedBlockIds: Set<String>,
    onPlayBlock: (String) -> Unit,
    onToggleBlockGender: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val rows = blocks.chunked(3)
    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        rows.forEach { rowSpecs ->
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                rowSpecs.forEach { spec ->
                    val isSelected = settings.preferredBlockId == spec.blockId
                    val isPlaying = activePlayingBlockId == spec.blockId
                    val isCached = spec.blockId in cachedBlockIds
                    val gender = settings.genderFor(spec.blockId)
                    LedPadTile(
                        spec = spec,
                        gender = gender,
                        isSelected = isSelected,
                        isPlaying = isPlaying,
                        isCached = isCached,
                        onPlay = { onPlayBlock(spec.blockId) },
                        onToggleGender = { onToggleBlockGender(spec.blockId) },
                        modifier = Modifier.weight(1f)
                    )
                }
                // Fill remaining columns in partial filtered rows (e.g. 7 standard or 2 dialects)
                repeat(3 - rowSpecs.size) {
                    Spacer(modifier = Modifier.weight(1f))
                }
            }
        }
    }
}

@Composable
private fun LedPadTile(
    spec: LanguageBlockSpec,
    gender: BlockGenderOption,
    isSelected: Boolean,
    isPlaying: Boolean,
    isCached: Boolean,
    onPlay: () -> Unit,
    onToggleGender: () -> Unit,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    val pastel = Color(spec.pastelHex)
    val pulseTransition = rememberInfiniteTransition(label = "led_pulse_${spec.blockId}")
    val pulseAlpha by pulseTransition.animateFloat(
        initialValue = 0.45f,
        targetValue = 1.0f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 550),
            repeatMode = RepeatMode.Reverse
        ),
        label = "pulse_alpha"
    )

    val containerBg by animateColorAsState(
        targetValue = if (isPlaying) pastel else tokens.blendedCard(pastel),
        label = "pad_bg"
    )
    val contentInk = if (isPlaying) PastelThemeMds.PastelDarkInk else tokens.onCanvas
    val mutedInk = if (isPlaying) PastelThemeMds.PastelDarkInk.copy(alpha = 0.78f) else tokens.onCanvasMuted

    val genderSymbol = if (gender == BlockGenderOption.PRIMARY) {
        spec.primaryGenderSymbol
    } else {
        spec.secondaryGenderSymbol
    }

    Surface(
        color = containerBg,
        shape = RoundedCornerShape(16.dp),
        border = BorderStroke(
            width = if (isSelected || isPlaying) 2.dp else 1.dp,
            color = tokens.border(pastel, active = isSelected || isPlaying)
        ),
        modifier = modifier
            .heightIn(min = 96.dp)
            .clip(RoundedCornerShape(16.dp))
            .clickable(onClick = onPlay)
            .testTag("led_pad_${spec.blockId}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 9.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    // Tactile LED Pip
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .alpha(if (isPlaying) pulseAlpha else 1f)
                            .clip(CircleShape)
                            .background(
                                if (isPlaying) PastelThemeMds.PastelDarkInk
                                else if (isSelected) pastel
                                else pastel.copy(alpha = 0.65f)
                            )
                    )
                    Text(
                        text = spec.blockId,
                        style = MaterialTheme.typography.labelLarge.copy(fontSize = 12.sp),
                        color = contentInk,
                        fontWeight = FontWeight.Bold,
                        maxLines = 1,
                        softWrap = false
                    )
                }

                // Per-block Gender Switch pill (forced dark ink on pastel)
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(7.dp))
                        .background(pastel)
                        .clickable(onClick = onToggleGender)
                        .padding(horizontal = 6.dp, vertical = 2.dp)
                        .testTag("led_gender_${spec.blockId}"),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = genderSymbol,
                        style = MaterialTheme.typography.labelMedium.copy(fontSize = 11.sp),
                        color = PastelThemeMds.PastelDarkInk,
                        fontWeight = FontWeight.Bold
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))

            Text(
                text = spec.nameKo,
                style = MaterialTheme.typography.titleSmall.copy(
                    fontSize = 11.5.sp,
                    lineHeight = 14.5.sp,
                    letterSpacing = (-0.2).sp
                ),
                color = contentInk,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.fillMaxWidth()
            )

            Spacer(modifier = Modifier.height(2.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = spec.nativeSubtitle,
                    style = MaterialTheme.typography.labelSmall.copy(
                        fontSize = 9.5.sp,
                        lineHeight = 12.sp,
                        letterSpacing = (-0.15).sp
                    ),
                    color = mutedInk,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )

                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    if (isCached) {
                        Icon(
                            imageVector = Icons.Filled.OfflinePin,
                            contentDescription = "로컬 MP3 캐시됨 (0KB)",
                            tint = contentInk,
                            modifier = Modifier.size(12.dp)
                        )
                    }
                    Icon(
                        imageVector = if (isPlaying) Icons.Filled.GraphicEq else Icons.Filled.PlayArrow,
                        contentDescription = "${spec.nameKo} 재생",
                        tint = contentInk,
                        modifier = Modifier.size(14.dp)
                    )
                }
            }
        }
    }
}
