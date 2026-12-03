package com.example.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CloudDone
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.LightMode
import androidx.compose.material.icons.filled.RecordVoiceOver
import androidx.compose.material.icons.filled.Speed
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.remember
import com.example.R
import com.example.data.MdsAudioSettings
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.PastelThemeMds
import java.io.File
import java.util.Locale

@Composable
fun MdsGlobalHeaderBar(
    settings: MdsAudioSettings,
    customBannerPath: String? = null,
    bannerRevision: Long = 0L,
    onToggleEdgeOnline: () -> Unit,
    onToggleBatchGender: () -> Unit,
    onOpenSpeedGapSheet: () -> Unit,
    onToggleTheme: () -> Unit,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    val gapCompact = String.format(Locale.US, "%.1fs", settings.interBlockSilenceMs / 1000f)
    val customThumbFile = remember(customBannerPath, bannerRevision) {
        customBannerPath?.let { File(it) }?.takeIf { it.exists() && it.length() > 64L }
    }

    Surface(
        color = tokens.surface,
        tonalElevation = 2.dp,
        modifier = modifier.fillMaxWidth()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 7.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            // Left Brand Slot: Synchronized Rat-Dragon Emblem/WEBP + 쥐룡기어 Badge (#DFD3FF)
            Row(
                modifier = Modifier
                    .heightIn(min = 38.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(PastelThemeMds.BadgeVersionPastel)
                    .padding(start = 5.dp, end = 9.dp, top = 4.dp, bottom = 4.dp)
                    .testTag("header_brand_badge"),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(Color(0xFF12151E))
                ) {
                    if (customThumbFile != null) {
                        NativeWebpBannerView(
                            file = customThumbFile,
                            revision = bannerRevision,
                            modifier = Modifier.size(28.dp)
                        )
                    } else {
                        Image(
                            painter = painterResource(id = R.drawable.mds_launcher_emblem),
                            contentDescription = "쥐룡기어 엠블럼",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.size(28.dp)
                        )
                    }
                }
                Text(
                    text = "쥐룡기어",
                    style = MaterialTheme.typography.labelLarge.copy(fontSize = 13.sp),
                    color = PastelThemeMds.PastelDarkInk,
                    fontWeight = FontWeight.ExtraBold,
                    maxLines = 1,
                    softWrap = false
                )
            }

            // Right Compact 4 Control Chips (fits narrow mobile width cleanly without squeezing)
            Row(
                modifier = Modifier
                    .weight(1f)
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(5.dp, Alignment.End),
                verticalAlignment = Alignment.CenterVertically
            ) {
                // 1. Edge TTS / Offline Cache Toggle (#C7F2E3 / #FFCBC1)
                PastelHeaderPill(
                    label = if (settings.edgeTtsEnabled) "Edge" else "오프",
                    fillColor = if (settings.edgeTtsEnabled) {
                        PastelThemeMds.EdgeActivePastel
                    } else {
                        PastelThemeMds.EdgeOfflinePastel
                    },
                    icon = if (settings.edgeTtsEnabled) Icons.Filled.CloudDone else Icons.Filled.CloudOff,
                    contentDescription = "Edge TTS 온라인 또는 오프라인 모드 전환",
                    testTag = "header_edge_toggle",
                    onClick = onToggleEdgeOnline
                )

                // 2. Batch Gender Switch (#D6E6F2)
                PastelHeaderPill(
                    label = if (settings.isBatchSecondaryGender()) "2순위" else "1순위",
                    fillColor = PastelThemeMds.GenderSwitchPastel,
                    icon = Icons.Filled.RecordVoiceOver,
                    contentDescription = "전체 블록 화자 성별 일괄 전환",
                    testTag = "header_gender_switch",
                    onClick = onToggleBatchGender
                )

                // 3. Speed & Inter-block Silence Setting (#FFF0C2)
                PastelHeaderPill(
                    label = gapCompact,
                    fillColor = PastelThemeMds.SpeedGapPastel,
                    icon = Icons.Filled.Speed,
                    contentDescription = "속도 및 블록 간격 설정 열기",
                    testTag = "header_speed_gap_button",
                    onClick = onOpenSpeedGapSheet
                )

                // 4. Dark / Light Theme Toggle (#FAD2E1)
                PastelHeaderPill(
                    label = if (settings.isDarkTheme) "다크" else "라이트",
                    fillColor = PastelThemeMds.ThemeTogglePastel,
                    icon = if (settings.isDarkTheme) Icons.Filled.DarkMode else Icons.Filled.LightMode,
                    contentDescription = "다크 또는 라이트 테마 전환",
                    testTag = "header_theme_toggle",
                    onClick = onToggleTheme
                )
            }
        }
    }
}

@Composable
private fun PastelHeaderPill(
    label: String,
    fillColor: Color,
    icon: ImageVector?,
    contentDescription: String,
    testTag: String,
    onClick: (() -> Unit)?
) {
    val ink = PastelThemeMds.PastelDarkInk
    val shape = RoundedCornerShape(10.dp)
    Box(
        modifier = Modifier
            .heightIn(min = 38.dp)
            .clip(shape)
            .background(fillColor)
            .then(
                if (onClick != null) {
                    Modifier.clickable(onClick = onClick)
                } else {
                    Modifier
                }
            )
            .padding(horizontal = 8.dp, vertical = 6.dp)
            .testTag(testTag),
        contentAlignment = Alignment.Center
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            if (icon != null) {
                Icon(
                    imageVector = icon,
                    contentDescription = contentDescription,
                    tint = ink,
                    modifier = Modifier.size(14.dp)
                )
            }
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium.copy(fontSize = 11.5.sp),
                color = ink,
                fontWeight = FontWeight.Bold,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SpeedAndGapBottomSheet(
    settings: MdsAudioSettings,
    onSilenceChanged: (Int) -> Unit,
    onRateOffsetChanged: (Int) -> Unit,
    onDismiss: () -> Unit
) {
    val tokens = LocalMdsTokens.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = tokens.surface
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp, vertical = 12.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = "음성 속도 · 블록 간 무음 간격",
                style = MaterialTheme.typography.headlineSmall,
                color = tokens.onCanvas
            )

            Surface(
                color = tokens.blendedCard(PastelThemeMds.SpeedGapPastel),
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, tokens.border(PastelThemeMds.SpeedGapPastel, true))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "블록 간 무음 간격 (연속 재생 · MP3 병합)",
                            style = MaterialTheme.typography.titleSmall,
                            color = tokens.onCanvas
                        )
                        Text(
                            text = String.format(Locale.US, "%.3fs", settings.interBlockSilenceMs / 1000f),
                            style = MaterialTheme.typography.labelLarge,
                            color = tokens.onCanvas
                        )
                    }
                    Slider(
                        value = settings.interBlockSilenceMs.toFloat(),
                        onValueChange = { onSilenceChanged((it.toInt() / 50) * 50) },
                        valueRange = 200f..3000f,
                        colors = SliderDefaults.colors(
                            thumbColor = PastelThemeMds.SpeedGapPastel,
                            activeTrackColor = PastelThemeMds.SpeedGapPastel
                        ),
                        modifier = Modifier.testTag("silence_gap_slider")
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        listOf(500 to "0.5s", 800 to "0.8s (3-Way)", 1000 to "1.0s (기본)", 2000 to "2.0s").forEach { (ms, lbl) ->
                            val selected = settings.interBlockSilenceMs == ms
                            Surface(
                                color = if (selected) PastelThemeMds.SpeedGapPastel else tokens.surfaceElevated,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 44.dp)
                                    .clickable { onSilenceChanged(ms) }
                                    .testTag("silence_preset_$ms")
                            ) {
                                Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(4.dp)) {
                                    Text(
                                        text = lbl,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (selected) PastelThemeMds.PastelDarkInk else tokens.onCanvas
                                    )
                                }
                            }
                        }
                    }
                }
            }

            Surface(
                color = tokens.blendedCard(PastelThemeMds.GenderSwitchPastel),
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, tokens.border(PastelThemeMds.GenderSwitchPastel, true))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val sign = if (settings.speechRateOffsetPercent >= 0) "+" else ""
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "전역 Edge TTS 속도 오프셋 (기본 Prosody에 합산)",
                            style = MaterialTheme.typography.titleSmall,
                            color = tokens.onCanvas
                        )
                        Text(
                            text = "$sign${settings.speechRateOffsetPercent}%",
                            style = MaterialTheme.typography.labelLarge,
                            color = tokens.onCanvas
                        )
                    }
                    Slider(
                        value = settings.speechRateOffsetPercent.toFloat(),
                        onValueChange = { onRateOffsetChanged((it.toInt() / 2) * 2) },
                        valueRange = -24f..24f,
                        colors = SliderDefaults.colors(
                            thumbColor = PastelThemeMds.GenderSwitchPastel,
                            activeTrackColor = PastelThemeMds.GenderSwitchPastel
                        ),
                        modifier = Modifier.testTag("speech_rate_slider")
                    )
                    Text(
                        text = "B3 구랄 기본(-3% / -2%) · B5 페테르부르크 기본(+7% / -2%) · B7 아랍어 기본(-4% / 0%)에 자동 합산됩니다.",
                        style = MaterialTheme.typography.bodySmall,
                        color = tokens.onCanvasMuted
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))
        }
    }
}
