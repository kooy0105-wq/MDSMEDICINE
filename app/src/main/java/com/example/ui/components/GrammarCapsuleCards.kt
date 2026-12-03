package com.example.ui.components

import androidx.compose.animation.animateContentSize
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.BookmarkAdd
import androidx.compose.material.icons.filled.BookmarkAdded
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.example.domain.GrammarCardTier
import com.example.domain.GrammarTokenCapsule
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.PastelThemeMds

/**
 * Immutable 3-Row Capsule Card Tier for 3-Tier 9-Row Grammar Visualization.
 * Enforces:
 * - 3-Row Visual Hierarchy Blending (Row 1 +18% white, Row 2 +35% white, Row 3 100% pure pastel)
 * - Forced Dark Ink (#1A1D24) on all pastel capsules
 * - 10x Cross-Highlight ring when conceptKey matches across all 3 tiers
 * - RTL LayoutDirection for B7 Arabic MSA
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun GrammarTierCard(
    tier: GrammarCardTier,
    highlightedConceptKey: String?,
    savedWordKeys: Set<String>,
    onSpeakTierFull: () -> Unit,
    onTapCapsule: (GrammarTokenCapsule) -> Unit,
    onToggleFavoriteCapsule: (GrammarTokenCapsule) -> Unit,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    val cardPastel = Color(tier.cardPastelHex)

    Surface(
        color = tokens.blendedCard(cardPastel),
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.5.dp, tokens.border(cardPastel, active = false)),
        modifier = modifier
            .fillMaxWidth()
            .animateContentSize()
            .testTag("grammar_tier_${tier.tierId}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = tier.title,
                        style = MaterialTheme.typography.titleSmall,
                        color = tokens.onCanvas,
                        fontWeight = FontWeight.Bold
                    )
                    Text(
                        text = tier.subtitle,
                        style = MaterialTheme.typography.bodySmall,
                        color = tokens.onCanvasMuted
                    )
                }

                IconButton(
                    onClick = onSpeakTierFull,
                    modifier = Modifier
                        .size(48.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(cardPastel)
                        .testTag("speak_tier_${tier.tierId}")
                ) {
                    Icon(
                        imageVector = Icons.Filled.VolumeUp,
                        contentDescription = "${tier.title} 전체 발음 듣기",
                        tint = PastelThemeMds.PastelDarkInk
                    )
                }
            }

            val direction = if (tier.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                FlowRow(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    tier.tokens.forEach { capsule ->
                        val isSynced = highlightedConceptKey != null &&
                            highlightedConceptKey == capsule.conceptKey
                        val isSaved = capsule.row3Surface.trim().lowercase() in savedWordKeys
                        GrammarThreeRowCapsule(
                            capsule = capsule,
                            isSyncedHighlight = isSynced,
                            isSaved = isSaved,
                            onTap = { onTapCapsule(capsule) },
                            onToggleFavorite = { onToggleFavoriteCapsule(capsule) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun GrammarThreeRowCapsule(
    capsule: GrammarTokenCapsule,
    isSyncedHighlight: Boolean,
    isSaved: Boolean,
    onTap: () -> Unit,
    onToggleFavorite: () -> Unit
) {
    val basePastel = Color(capsule.pos.pastelHex)
    val row1Bg = PastelThemeMds.row1PosFill(basePastel)
    val row2Bg = PastelThemeMds.row2GlossFill(basePastel)
    val row3Bg = PastelThemeMds.row3SurfaceFill(basePastel)
    val ink = PastelThemeMds.PastelDarkInk
    val shape = RoundedCornerShape(12.dp)

    Column(
        modifier = Modifier
            .clip(shape)
            .border(
                width = if (isSyncedHighlight) 3.dp else 1.dp,
                color = if (isSyncedHighlight) Color(0xFFFF6B9D) else ink.copy(alpha = 0.22f),
                shape = shape
            )
            .clickable(onClick = onTap)
            .testTag("capsule_${capsule.tierId}_${capsule.conceptKey}"),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Row 1: POS / Case Pivot (+18% white blend)
        Row(
            modifier = Modifier
                .background(row1Bg)
                .padding(horizontal = 8.dp, vertical = 3.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Text(
                text = capsule.row1Label,
                style = MaterialTheme.typography.labelSmall,
                color = ink,
                fontWeight = FontWeight.Bold
            )
            Icon(
                imageVector = if (isSaved) Icons.Filled.BookmarkAdded else Icons.Filled.BookmarkAdd,
                contentDescription = "단어장 즐겨찾기 토글",
                tint = ink.copy(alpha = if (isSaved) 1f else 0.55f),
                modifier = Modifier
                    .size(13.dp)
                    .clickable(onClick = onToggleFavorite)
            )
        }

        // Row 2: Contextual Gloss (+35% white blend)
        Box(
            modifier = Modifier
                .background(row2Bg)
                .padding(horizontal = 8.dp, vertical = 3.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = capsule.row2Gloss,
                style = MaterialTheme.typography.bodySmall,
                color = ink,
                fontWeight = FontWeight.Medium
            )
        }

        // Row 3: Surface Original Text (100% Pure Pastel)
        Box(
            modifier = Modifier
                .background(row3Bg)
                .padding(horizontal = 10.dp, vertical = 6.dp),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = capsule.row3Surface,
                style = MaterialTheme.typography.titleSmall,
                color = ink,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

/**
 * Simplified Chinese Edge TTS Bar (#FFD6CC) attached directly below the Middle Korean card.
 * Touching immediately speaks natural zh-CN via zh-CN-XiaoxiaoNeural / YunxiNeural.
 */
@Composable
fun SimplifiedChineseEdgeTtsBar(
    chineseText: String,
    isPlaying: Boolean,
    onSpeakChinese: () -> Unit,
    modifier: Modifier = Modifier
) {
    val barColor = PastelThemeMds.TierChineseTtsBar
    val ink = PastelThemeMds.PastelDarkInk

    Surface(
        color = barColor,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(
            width = if (isPlaying) 2.dp else 1.dp,
            color = ink.copy(alpha = if (isPlaying) 0.7f else 0.25f)
        ),
        modifier = modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onSpeakChinese)
            .testTag("chinese_edge_tts_bar")
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Icon(
                imageVector = Icons.Filled.VolumeUp,
                contentDescription = "간체중국어 Edge TTS 듣기",
                tint = ink,
                modifier = Modifier.size(22.dp)
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "간체중국어 Edge TTS 바 · zh-CN-XiaoxiaoNeural",
                    style = MaterialTheme.typography.labelSmall,
                    color = ink.copy(alpha = 0.78f),
                    fontWeight = FontWeight.Bold
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = chineseText,
                    style = MaterialTheme.typography.bodyLarge,
                    color = ink,
                    fontWeight = FontWeight.SemiBold
                )
            }
        }
    }
}
