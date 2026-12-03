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
import androidx.compose.material.icons.filled.Bookmark
import androidx.compose.material.icons.filled.DeleteOutline
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Restore
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.data.FavoriteWordEntry
import com.example.data.ReviewHistoryEntry
import com.example.domain.MdsBlockRegistry
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.PastelThemeMds
import com.example.viewmodel.MdsAppTab
import com.example.viewmodel.MdsUiState

@Composable
fun ReviewHistoryScreen(
    state: MdsUiState,
    onReplayHistory: (ReviewHistoryEntry) -> Unit,
    onRestoreHistory: (ReviewHistoryEntry) -> Unit,
    onDeleteHistory: (String) -> Unit,
    onPlayFavorite: (FavoriteWordEntry) -> Unit,
    onDeleteFavorite: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    val tabPastel = Color(MdsAppTab.REVIEW_HISTORY.activePastelHex)
    var activeSegment by remember { mutableIntStateOf(0) } // 0 = History, 1 = Favorites

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .testTag("screen_review_history"),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item(key = "review_segment_bar") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                SegmentPill(
                    label = "최근 번역 이력 (${state.reviewHistory.size})",
                    selected = activeSegment == 0,
                    pastel = tabPastel,
                    onClick = { activeSegment = 0 },
                    testTag = "review_segment_history",
                    modifier = Modifier.weight(1f)
                )
                SegmentPill(
                    label = "단어장 즐겨찾기 (${state.favoriteWords.size})",
                    selected = activeSegment == 1,
                    pastel = tabPastel,
                    onClick = { activeSegment = 1 },
                    testTag = "review_segment_favorites",
                    modifier = Modifier.weight(1f)
                )
            }
        }

        if (activeSegment == 0) {
            if (state.reviewHistory.isEmpty()) {
                item(key = "empty_history") {
                    EmptyReviewCard(
                        icon = Icons.Filled.History,
                        title = "아직 저장된 번역·합성 이력이 없습니다",
                        tip = "언어·사투리 엔진 탭에서 문장을 번역하거나 대표 예문을 불러오면 자동으로 복습 기록에 저장됩니다.",
                        pastel = tabPastel
                    )
                }
            } else {
                items(state.reviewHistory, key = { it.id }) { entry ->
                    val blockPastel = Color(MdsBlockRegistry.get(entry.selectedBlockId).pastelHex)
                    Surface(
                        color = tokens.blendedCard(blockPastel),
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, tokens.border(blockPastel, active = false)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("history_item_${entry.id}")
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Surface(
                                    color = blockPastel,
                                    shape = RoundedCornerShape(8.dp)
                                ) {
                                    Text(
                                        text = "${entry.selectedBlockId} · ${entry.edgeVoiceId}",
                                        style = MaterialTheme.typography.labelSmall,
                                        color = PastelThemeMds.PastelDarkInk,
                                        fontWeight = FontWeight.Bold,
                                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                                    )
                                }
                                Row {
                                    IconButton(
                                        onClick = { onReplayHistory(entry) },
                                        modifier = Modifier.size(44.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.VolumeUp,
                                            contentDescription = "캐시 오디오 즉시 재생",
                                            tint = tokens.onCanvas
                                        )
                                    }
                                    IconButton(
                                        onClick = { onRestoreHistory(entry) },
                                        modifier = Modifier.size(44.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.Restore,
                                            contentDescription = "엔진에 다시 불러오기",
                                            tint = tokens.onCanvas
                                        )
                                    }
                                    IconButton(
                                        onClick = { onDeleteHistory(entry.id) },
                                        modifier = Modifier.size(44.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Filled.DeleteOutline,
                                            contentDescription = "기록 삭제",
                                            tint = tokens.onCanvasMuted
                                        )
                                    }
                                }
                            }
                            Text(
                                text = entry.koreanText,
                                style = MaterialTheme.typography.bodyMedium,
                                color = tokens.onCanvas
                            )
                            Text(
                                text = entry.blockDisplayText,
                                style = MaterialTheme.typography.bodyLarge,
                                color = tokens.onCanvas,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }
        } else {
            if (state.favoriteWords.isEmpty()) {
                item(key = "empty_favorites") {
                    EmptyReviewCard(
                        icon = Icons.Filled.Bookmark,
                        title = "즐겨찾기한 단어가 아직 없습니다",
                        tip = "문법 시각화 탭에서 각 단어 캡슐 우측 상단의 북마크 아이콘을 누르면 나만의 다국어 단어장에 저장됩니다.",
                        pastel = tabPastel
                    )
                }
            } else {
                items(state.favoriteWords, key = { it.id }) { fav ->
                    val blockPastel = if (fav.blockId == "KO") {
                        PastelThemeMds.TierKoreanCard
                    } else {
                        Color(MdsBlockRegistry.get(fav.blockId).pastelHex)
                    }
                    Surface(
                        color = tokens.blendedCard(blockPastel),
                        shape = RoundedCornerShape(16.dp),
                        border = BorderStroke(1.dp, tokens.border(blockPastel, active = false)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("favorite_item_${fav.id}")
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Surface(color = blockPastel, shape = RoundedCornerShape(6.dp)) {
                                        Text(
                                            text = "${fav.blockId} · ${fav.posLabel}",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = PastelThemeMds.PastelDarkInk,
                                            fontWeight = FontWeight.Bold,
                                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                        )
                                    }
                                    Text(
                                        text = fav.glossMeaning,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = tokens.onCanvasMuted
                                    )
                                }
                                Spacer(modifier = Modifier.height(4.dp))
                                Text(
                                    text = fav.surfaceWord,
                                    style = MaterialTheme.typography.titleMedium,
                                    color = tokens.onCanvas,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            IconButton(
                                onClick = { onPlayFavorite(fav) },
                                modifier = Modifier
                                    .size(48.dp)
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(blockPastel)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.VolumeUp,
                                    contentDescription = "${fav.surfaceWord} 발음 듣기",
                                    tint = PastelThemeMds.PastelDarkInk
                                )
                            }
                            IconButton(
                                onClick = { onDeleteFavorite(fav.id) },
                                modifier = Modifier.size(44.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.DeleteOutline,
                                    contentDescription = "단어 삭제",
                                    tint = tokens.onCanvasMuted
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SegmentPill(
    label: String,
    selected: Boolean,
    pastel: Color,
    onClick: () -> Unit,
    testTag: String,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    Surface(
        color = if (selected) pastel else tokens.surfaceElevated,
        shape = RoundedCornerShape(14.dp),
        modifier = modifier
            .heightIn(min = 48.dp)
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .testTag(testTag)
    ) {
        Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(horizontal = 10.dp)) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelLarge,
                color = if (selected) PastelThemeMds.PastelDarkInk else tokens.onCanvas,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

@Composable
private fun EmptyReviewCard(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    title: String,
    tip: String,
    pastel: Color
) {
    val tokens = LocalMdsTokens.current
    Surface(
        color = tokens.blendedCard(pastel),
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.dp, tokens.border(pastel, active = false))
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .clip(RoundedCornerShape(16.dp))
                    .background(pastel),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = title,
                    tint = PastelThemeMds.PastelDarkInk,
                    modifier = Modifier.size(28.dp)
                )
            }
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = tokens.onCanvas
            )
            Text(
                text = tip,
                style = MaterialTheme.typography.bodySmall,
                color = tokens.onCanvasMuted
            )
        }
    }
}
