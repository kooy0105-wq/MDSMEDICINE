package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AutoAwesome
import androidx.compose.material.icons.filled.BugReport
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.PlayCircle
import androidx.compose.material.icons.filled.StopCircle
import androidx.compose.material.icons.filled.Translate
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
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
import com.example.domain.BlockFilterMode
import com.example.domain.BlockGenderOption
import com.example.domain.LanguageBlockSpec
import com.example.domain.LanguageRenderPacket
import com.example.domain.MdsBlockRegistry
import com.example.ui.components.JiryongHeroBanner
import com.example.ui.components.MasterLed9Deck
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.PastelThemeMds
import com.example.viewmodel.MdsAppTab
import com.example.viewmodel.MdsUiState

@Composable
fun LanguageEngineScreen(
    state: MdsUiState,
    onInputChanged: (String) -> Unit,
    onTranslate: () -> Unit,
    onNextCatchphrase: () -> Unit,
    onFilterChanged: (BlockFilterMode) -> Unit,
    onToggleP2gDebug: () -> Unit,
    onPlayBlock: (String) -> Unit,
    onToggleBlockGender: (String) -> Unit,
    onPlayAllFiltered: () -> Unit,
    onStopPlayback: () -> Unit,
    onPickBannerUri: (Uri) -> Unit,
    onResetBannerDefault: () -> Unit,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    val tabPastel = Color(MdsAppTab.LANGUAGE_ENGINE.activePastelHex)
    val filteredBlocks = MdsBlockRegistry.filtered(state.filterMode)

    // Zero-permission Android Photo Picker (Google Play Policy compliant)
    val bannerPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) onPickBannerUri(uri)
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .testTag("screen_language_engine"),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Full-bleed MDMEDICINE V1.09-style Rat-Dragon WEBP Hero Banner + Status Strip
        item(key = "hero_banner") {
            JiryongHeroBanner(
                customBannerPath = state.customBannerPath,
                bannerRevision = state.bannerRevision,
                activeBlockCount = filteredBlocks.size,
                edgeConnected = state.settings.edgeTtsEnabled,
                cacheCount = state.cacheStats.fileCount,
                isPlaying = state.playback.isPlaying,
                activeLabel = state.playback.activeLabel,
                onPickCustomWebp = {
                    bannerPickerLauncher.launch(
                        PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                    )
                },
                onResetDefaultBanner = onResetBannerDefault
            )
        }

        // Input & Translation Deck Card
        item(key = "input_card") {
            Surface(
                color = tokens.blendedCard(tabPastel),
                shape = RoundedCornerShape(18.dp),
                border = BorderStroke(1.2.dp, tokens.border(tabPastel, active = false))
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
                            text = "한/영 문장 입력 → 9블록 P2G 변환",
                            style = MaterialTheme.typography.titleSmall,
                            color = tokens.onCanvas
                        )
                        Surface(
                            color = tabPastel,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier
                                .heightIn(min = 36.dp)
                                .clickable(onClick = onNextCatchphrase)
                                .testTag("next_catchphrase_button")
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.AutoAwesome,
                                    contentDescription = "대표 예문 전환",
                                    tint = PastelThemeMds.PastelDarkInk,
                                    modifier = Modifier.size(16.dp)
                                )
                                Text(
                                    text = "대표 예문",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = PastelThemeMds.PastelDarkInk
                                )
                            }
                        }
                    }

                    OutlinedTextField(
                        value = state.inputText,
                        onValueChange = onInputChanged,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("engine_source_input"),
                        placeholder = {
                            Text(
                                text = "한국어 또는 영어 문장을 입력하세요...",
                                color = tokens.onCanvasMuted
                            )
                        },
                        minLines = 2,
                        maxLines = 4,
                        shape = RoundedCornerShape(14.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = tabPastel,
                            unfocusedBorderColor = tokens.onCanvasMuted.copy(alpha = 0.35f),
                            focusedTextColor = tokens.onCanvas,
                            unfocusedTextColor = tokens.onCanvas,
                            cursorColor = tabPastel
                        )
                    )

                    if (state.translationError != null) {
                        Text(
                            text = state.translationError,
                            style = MaterialTheme.typography.bodySmall,
                            color = Color(0xFFFF8A8A)
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = onTranslate,
                            enabled = !state.isTranslating,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = tabPastel,
                                contentColor = PastelThemeMds.PastelDarkInk
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .testTag("translate_nine_blocks_button")
                        ) {
                            if (state.isTranslating) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp,
                                    color = PastelThemeMds.PastelDarkInk
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text("9블록 번역 중...")
                            } else {
                                Icon(
                                    imageVector = Icons.Filled.Translate,
                                    contentDescription = "9개 언어 블록 번역 실행",
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("9블록 즉시 번역", fontWeight = FontWeight.Bold)
                            }
                        }

                        if (state.playback.isPlaying) {
                            Button(
                                onClick = onStopPlayback,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = PastelThemeMds.EdgeOfflinePastel,
                                    contentColor = PastelThemeMds.PastelDarkInk
                                ),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .heightIn(min = 48.dp)
                                    .testTag("stop_playback_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.StopCircle,
                                    contentDescription = "재생 중지",
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("정지", fontWeight = FontWeight.Bold)
                            }
                        } else {
                            Button(
                                onClick = onPlayAllFiltered,
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = PastelThemeMds.EdgeActivePastel,
                                    contentColor = PastelThemeMds.PastelDarkInk
                                ),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .heightIn(min = 48.dp)
                                    .testTag("play_all_blocks_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.PlayCircle,
                                    contentDescription = "선택된 블록 연속 재생",
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("전체 연속", fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }
        }

        // Filter Chips + P2G Debug Toggle
        item(key = "filter_bar") {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                BlockFilterMode.entries.forEach { mode ->
                    val active = state.filterMode == mode
                    Surface(
                        color = if (active) tabPastel else tokens.surfaceElevated,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .heightIn(min = 42.dp)
                            .clickable { onFilterChanged(mode) }
                            .testTag("filter_${mode.name.lowercase()}")
                    ) {
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                        ) {
                            Text(
                                text = mode.labelKo,
                                style = MaterialTheme.typography.labelLarge,
                                color = if (active) PastelThemeMds.PastelDarkInk else tokens.onCanvas
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.weight(1f))

                Surface(
                    color = if (state.showP2gDebugPreview) PastelThemeMds.BadgeVersionPastel else tokens.surfaceElevated,
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .heightIn(min = 42.dp)
                        .clickable(onClick = onToggleP2gDebug)
                        .testTag("toggle_p2g_debug_button")
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.BugReport,
                            contentDescription = "B3 및 B5 P2G 디버그 미리보기 토글",
                            tint = if (state.showP2gDebugPreview) PastelThemeMds.PastelDarkInk else tokens.onCanvas,
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = "P2G",
                            style = MaterialTheme.typography.labelLarge,
                            color = if (state.showP2gDebugPreview) PastelThemeMds.PastelDarkInk else tokens.onCanvas
                        )
                    }
                }
            }
        }

        // 3x3 Master LED Audio Deck
        item(key = "master_led_9_deck") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "3×3 마스터 LED 오디오 데크 (단건 터치 즉시 발화)",
                    style = MaterialTheme.typography.titleSmall,
                    color = tokens.onCanvasMuted
                )
                MasterLed9Deck(
                    blocks = filteredBlocks,
                    settings = state.settings,
                    activePlayingBlockId = state.playback.activeBlockId,
                    cachedBlockIds = state.cachedBlockIds,
                    onPlayBlock = onPlayBlock,
                    onToggleBlockGender = onToggleBlockGender
                )
            }
        }

        // 9-Block Render Packet Detail Cards
        items(filteredBlocks, key = { it.blockId }) { spec ->
            val packet = state.packets[spec.blockId] ?: return@items
            val gender = state.settings.genderFor(spec.blockId)
            BlockRenderPacketCard(
                spec = spec,
                packet = packet,
                gender = gender,
                isPlaying = state.playback.activeBlockId == spec.blockId,
                isCached = spec.blockId in state.cachedBlockIds,
                showP2gDebug = state.showP2gDebugPreview && (spec.blockId == "B3" || spec.blockId == "B5"),
                onPlay = { onPlayBlock(spec.blockId) },
                onToggleGender = { onToggleBlockGender(spec.blockId) }
            )
        }
    }
}

@Composable
private fun BlockRenderPacketCard(
    spec: LanguageBlockSpec,
    packet: LanguageRenderPacket,
    gender: BlockGenderOption,
    isPlaying: Boolean,
    isCached: Boolean,
    showP2gDebug: Boolean,
    onPlay: () -> Unit,
    onToggleGender: () -> Unit
) {
    val tokens = LocalMdsTokens.current
    val pastel = Color(spec.pastelHex)
    val genderSymbol = if (gender == BlockGenderOption.PRIMARY) {
        spec.primaryGenderSymbol
    } else {
        spec.secondaryGenderSymbol
    }

    Surface(
        color = tokens.blendedCard(pastel),
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(
            width = if (isPlaying) 2.dp else 1.2.dp,
            color = tokens.border(pastel, active = isPlaying)
        ),
        modifier = Modifier
            .fillMaxWidth()
            .testTag("packet_card_${spec.blockId}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    modifier = Modifier.weight(1f)
                ) {
                    Surface(
                        color = pastel,
                        shape = RoundedCornerShape(8.dp)
                    ) {
                        Text(
                            text = spec.blockId,
                            style = MaterialTheme.typography.labelLarge,
                            color = PastelThemeMds.PastelDarkInk,
                            fontWeight = FontWeight.Bold,
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                        )
                    }
                    Column {
                        Text(
                            text = "${spec.nameKo} · ${spec.nativeSubtitle}",
                            style = MaterialTheme.typography.titleSmall,
                            color = tokens.onCanvas
                        )
                        Text(
                            text = "${packet.edgeVoiceId} (${packet.prosodyRate} / ${packet.prosodyPitch})${if (isCached) " · 0KB 캐시" else ""}",
                            style = MaterialTheme.typography.labelSmall,
                            color = tokens.onCanvasMuted
                        )
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Surface(
                        color = pastel,
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier
                            .size(44.dp)
                            .clickable(onClick = onToggleGender)
                            .testTag("card_gender_${spec.blockId}")
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text(
                                text = genderSymbol,
                                style = MaterialTheme.typography.titleMedium,
                                color = PastelThemeMds.PastelDarkInk,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    IconButton(
                        onClick = onPlay,
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(pastel)
                            .testTag("card_play_${spec.blockId}")
                    ) {
                        Icon(
                            imageVector = if (isPlaying) Icons.Filled.VolumeUp else Icons.Filled.PlayArrow,
                            contentDescription = "${spec.nameKo} 음성 재생",
                            tint = PastelThemeMds.PastelDarkInk
                        )
                    }
                }
            }

            // Display Text (strictly preserves native script; RTL for B7 Arabic MSA)
            val direction = if (packet.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr
            CompositionLocalProvider(LocalLayoutDirection provides direction) {
                Text(
                    text = packet.displayText,
                    style = MaterialTheme.typography.bodyLarge,
                    color = tokens.onCanvas,
                    fontWeight = FontWeight.SemiBold,
                    modifier = Modifier.fillMaxWidth()
                )
            }

            Text(
                text = "IPA: ${packet.ipaText}",
                style = MaterialTheme.typography.labelSmall,
                color = tokens.onCanvasMuted
            )

            // B3 / B5 Dual-Layer Display <-> P2G Debug Inspector
            if (showP2gDebug) {
                Surface(
                    color = tokens.surfaceElevated,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, pastel.copy(alpha = 0.55f))
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(10.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = if (spec.blockId == "B3") {
                                "P2G 이중 파이프라인 (UI 폴란드 문자 ↔ sk-SK Edge TTS 전용)"
                            } else {
                                "SPb 정서법 우회 패치 (UI 키릴 ↔ ru-RU-DmitryNeural 전용)"
                            },
                            style = MaterialTheme.typography.labelSmall,
                            color = pastel,
                            fontWeight = FontWeight.Bold
                        )
                        Text(
                            text = "Edge P2G → ${packet.edgeTtsInputText}",
                            style = MaterialTheme.typography.labelSmall,
                            color = tokens.onCanvas
                        )
                    }
                }
            }
        }
    }
}
