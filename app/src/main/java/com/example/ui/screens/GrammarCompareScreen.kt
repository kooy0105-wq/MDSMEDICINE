package com.example.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CompareArrows
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.domain.GrammarCompareCard
import com.example.domain.GrammarCompareEngine
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.PastelThemeMds
import com.example.viewmodel.MdsAppTab

@Composable
fun GrammarCompareScreen(
    onPlayCompareExample: (blockId: String, rawText: String) -> Unit,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    val tabPastel = Color(MdsAppTab.GRAMMAR_COMPARE.activePastelHex)

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .testTag("screen_grammar_compare"),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item(key = "compare_intro") {
            Surface(
                color = tokens.blendedCard(tabPastel),
                shape = RoundedCornerShape(18.dp),
                border = BorderStroke(1.2.dp, tokens.border(tabPastel, active = false))
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .background(tabPastel),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = Icons.Filled.CompareArrows,
                            contentDescription = "6개 언어군 구조 병렬 대조",
                            tint = PastelThemeMds.PastelDarkInk
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "6개 언어군 문법 · 억양 · 정서법 병렬 대조",
                            style = MaterialTheme.typography.titleSmall,
                            color = tokens.onCanvas,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "각 대조 예문 카드를 터치하면 해당 블록의 단일 언어 Neural 화자로 즉시 비교 발화합니다.",
                            style = MaterialTheme.typography.bodySmall,
                            color = tokens.onCanvasMuted
                        )
                    }
                }
            }
        }

        items(GrammarCompareEngine.comparisonCards, key = { it.id }) { card ->
            LanguageFamilyCompareItem(
                card = card,
                onPlay = onPlayCompareExample
            )
        }
    }
}

@Composable
private fun LanguageFamilyCompareItem(
    card: GrammarCompareCard,
    onPlay: (String, String) -> Unit
) {
    val tokens = LocalMdsTokens.current
    val pastel = Color(card.pastelHex)

    Surface(
        color = tokens.blendedCard(pastel),
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.2.dp, tokens.border(pastel, active = false)),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("compare_card_${card.id}")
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
                Text(
                    text = card.familyTitle,
                    style = MaterialTheme.typography.titleMedium,
                    color = tokens.onCanvas,
                    modifier = Modifier.weight(1f)
                )
                Surface(
                    color = pastel,
                    shape = RoundedCornerShape(8.dp)
                ) {
                    Text(
                        text = card.blocksLabel,
                        style = MaterialTheme.typography.labelSmall,
                        color = PastelThemeMds.PastelDarkInk,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                card.structuralHighlights.forEach { bullet ->
                    Text(
                        text = "• $bullet",
                        style = MaterialTheme.typography.bodySmall,
                        color = tokens.onCanvas
                    )
                }
            }

            Spacer(modifier = Modifier.height(2.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                CompareAudioExampleTile(
                    label = card.contrastExampleALabel,
                    exampleText = card.contrastExampleA,
                    pastel = pastel,
                    onClick = { onPlay(card.contrastBlockA, card.contrastExampleA) },
                    testTag = "compare_play_${card.id}_a",
                    modifier = Modifier.weight(1f)
                )
                CompareAudioExampleTile(
                    label = card.contrastExampleBLabel,
                    exampleText = card.contrastExampleB,
                    pastel = pastel,
                    onClick = { onPlay(card.contrastBlockB, card.contrastExampleB) },
                    testTag = "compare_play_${card.id}_b",
                    modifier = Modifier.weight(1f)
                )
            }
        }
    }
}

@Composable
private fun CompareAudioExampleTile(
    label: String,
    exampleText: String,
    pastel: Color,
    onClick: () -> Unit,
    testTag: String,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    Surface(
        color = tokens.surfaceElevated,
        shape = RoundedCornerShape(14.dp),
        border = BorderStroke(1.dp, pastel.copy(alpha = 0.65f)),
        modifier = modifier
            .heightIn(min = 84.dp)
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .testTag(testTag)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelSmall,
                    color = pastel,
                    fontWeight = FontWeight.Bold
                )
                Icon(
                    imageVector = Icons.Filled.VolumeUp,
                    contentDescription = "$label 예문 발음 듣기",
                    tint = pastel,
                    modifier = Modifier.size(16.dp)
                )
            }
            Text(
                text = exampleText,
                style = MaterialTheme.typography.bodySmall,
                color = tokens.onCanvas
            )
        }
    }
}
