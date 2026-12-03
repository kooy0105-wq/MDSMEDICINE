package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.domain.GrammarTokenCapsule
import com.example.domain.MdsBlockRegistry
import com.example.domain.PosCategory
import com.example.ui.components.GrammarTierCard
import com.example.ui.components.SimplifiedChineseEdgeTtsBar
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.PastelThemeMds
import com.example.viewmodel.MdsAppTab
import com.example.viewmodel.MdsUiState

/**
 * Tab 3: Grammar Visualization Screen (grammar_viz, #F9D5E5).
 * Enforces immutable 3-Tier 9-Row structure with 10x Cross-Tab Concept Highlight,
 * B8/B9 automatic US-UK Contrast Pivot switching, Simplified Chinese Edge TTS Bar,
 * and Zero-Leak Guard.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun GrammarVizScreen(
    state: MdsUiState,
    onSelectBlock: (String) -> Unit,
    onSpeakTopEnglish: () -> Unit,
    onSpeakKorean: () -> Unit,
    onSpeakChineseBar: () -> Unit,
    onSpeakTargetBlock: (String) -> Unit,
    onTapCapsule: (GrammarTokenCapsule) -> Unit,
    onToggleFavoriteCapsule: (GrammarTokenCapsule) -> Unit,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    val tabPastel = Color(MdsAppTab.GRAMMAR_VIZ.activePastelHex)
    val viz = state.grammarViz
    val savedWordKeys = state.favoriteWords.map { it.surfaceWord.trim().lowercase() }.toSet()

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .testTag("screen_grammar_viz"),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Block Selector Strip (B1..B9)
        item(key = "viz_block_strip") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "3단 9줄 문법 시각화 · 10배 교차 하이라이트",
                        style = MaterialTheme.typography.titleSmall,
                        color = tokens.onCanvas
                    )
                    if (state.highlightedConceptKey != null) {
                        Surface(
                            color = tabPastel,
                            shape = RoundedCornerShape(8.dp)
                        ) {
                            Text(
                                text = "연동 키: ${state.highlightedConceptKey}",
                                style = MaterialTheme.typography.labelSmall,
                                color = PastelThemeMds.PastelDarkInk,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                            )
                        }
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    MdsBlockRegistry.allBlocks.forEach { spec ->
                        val active = spec.blockId == state.settings.preferredBlockId
                        val blockColor = Color(spec.pastelHex)
                        Surface(
                            color = if (active) blockColor else tokens.surfaceElevated,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(
                                width = if (active) 1.8.dp else 1.dp,
                                color = blockColor.copy(alpha = if (active) 1f else 0.5f)
                            ),
                            modifier = Modifier
                                .heightIn(min = 44.dp)
                                .clickable { onSelectBlock(spec.blockId) }
                                .testTag("viz_select_${spec.blockId}")
                        ) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 8.dp)
                            ) {
                                Text(
                                    text = "${spec.blockId} ${spec.nameKo}",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = if (active) PastelThemeMds.PastelDarkInk else tokens.onCanvas
                                )
                            }
                        }
                    }
                }
            }
        }

        if (viz != null) {
            // Tier 1 (Top): English Pivot / UK-US Contrast (#D6ECFF)
            item(key = "tier_top_english") {
                GrammarTierCard(
                    tier = viz.topEnglishTier,
                    highlightedConceptKey = state.highlightedConceptKey,
                    savedWordKeys = savedWordKeys,
                    onSpeakTierFull = onSpeakTopEnglish,
                    onTapCapsule = onTapCapsule,
                    onToggleFavoriteCapsule = onToggleFavoriteCapsule
                )
            }

            // Tier 2 (Middle): Korean Grammar Card (#FFE0EB) + Simplified Chinese Edge TTS Bar (#FFD6CC)
            item(key = "tier_middle_korean") {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    GrammarTierCard(
                        tier = viz.middleKoreanTier,
                        highlightedConceptKey = state.highlightedConceptKey,
                        savedWordKeys = savedWordKeys,
                        onSpeakTierFull = onSpeakKorean,
                        onTapCapsule = onTapCapsule,
                        onToggleFavoriteCapsule = onToggleFavoriteCapsule
                    )
                    SimplifiedChineseEdgeTtsBar(
                        chineseText = viz.chineseTtsBarText,
                        isPlaying = state.playback.activeBlockId == "ZH",
                        onSpeakChinese = onSpeakChineseBar
                    )
                }
            }

            // Tier 3 (Bottom): Selected Language / Dialect Block Card (B1..B9 Unique Pastel)
            item(key = "tier_bottom_target") {
                GrammarTierCard(
                    tier = viz.bottomTargetTier,
                    highlightedConceptKey = state.highlightedConceptKey,
                    savedWordKeys = savedWordKeys,
                    onSpeakTierFull = { onSpeakTargetBlock(viz.selectedBlockId) },
                    onTapCapsule = onTapCapsule,
                    onToggleFavoriteCapsule = onToggleFavoriteCapsule
                )
            }
        }

        // 15-Category POS Pastel Palette Legend (0% Hue Overlap)
        item(key = "pos_legend_card") {
            Surface(
                color = tokens.surface,
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, tabPastel.copy(alpha = 0.45f))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "15종 품사 파스텔 팔레트 (캡슐 터치: 단독 발음 + 3단 교차 연동 · 북마크: 단어장 저장)",
                        style = MaterialTheme.typography.labelMedium,
                        color = tokens.onCanvasMuted
                    )
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        PosCategory.entries.forEach { pos ->
                            Box(
                                modifier = Modifier
                                    .background(Color(pos.pastelHex), RoundedCornerShape(8.dp))
                                    .padding(horizontal = 8.dp, vertical = 4.dp)
                            ) {
                                Text(
                                    text = "${pos.code} ${pos.labelKo}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = PastelThemeMds.PastelDarkInk,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
