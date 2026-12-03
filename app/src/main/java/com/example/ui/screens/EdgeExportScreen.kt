package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CleaningServices
import androidx.compose.material.icons.filled.CloudQueue
import androidx.compose.material.icons.filled.DeleteSweep
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.NetworkCheck
import androidx.compose.material.icons.filled.Storage
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Slider
import androidx.compose.material3.SliderDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.audio.MasterExportFormat
import com.example.data.DEFAULT_EDGE_TTS_WORKER_URL
import com.example.domain.BlockGenderOption
import com.example.domain.MdsBlockRegistry
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.PastelThemeMds
import com.example.viewmodel.MdsAppTab
import com.example.viewmodel.MdsUiState
import java.util.Locale

/**
 * Tab 6: Edge Diagnostics, Worker Proxy, Local SHA-256 MP3 Cache & Master MP3/WAV Exporter (SAF).
 * Fully replaces legacy onnx_export.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun EdgeExportScreen(
    state: MdsUiState,
    onWorkerUrlChanged: (String) -> Unit,
    onPingWorker: () -> Unit,
    onToggleWifiOnly: () -> Unit,
    onToggleSpbClassicShch: () -> Unit,
    onToggleBlockGender: (String) -> Unit,
    onToggleExportBlock: (String) -> Unit,
    onSelectExportFormat: (MasterExportFormat) -> Unit,
    onSilenceMsChanged: (Int) -> Unit,
    onTrimOldestCache: () -> Unit,
    onClearAllCache: () -> Unit,
    onExportToUri: (Uri) -> Unit,
    modifier: Modifier = Modifier
) {
    val tokens = LocalMdsTokens.current
    val tabPastel = Color(MdsAppTab.EDGE_EXPORT.activePastelHex)
    val settings = state.settings

    val createDocumentLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.CreateDocument(state.selectedExportFormat.mimeType)
    ) { uri ->
        if (uri != null) {
            onExportToUri(uri)
        }
    }

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .testTag("screen_edge_export"),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // 1. Multi-Block Master MP3 / WAV Exporter (SAF CreateDocument)
        item(key = "master_exporter_card") {
            Surface(
                color = tokens.blendedCard(tabPastel),
                shape = RoundedCornerShape(18.dp),
                border = BorderStroke(1.5.dp, tokens.border(tabPastel, active = true))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Download,
                            contentDescription = "마스터 MP3/WAV 일괄 추출",
                            tint = tabPastel
                        )
                        Text(
                            text = "마스터 MP3 / WAV 일괄 내보내기 (SAF)",
                            style = MaterialTheme.typography.titleMedium,
                            color = tokens.onCanvas
                        )
                    }
                    Text(
                        text = "선택된 블록 오디오 사이에 정확한 무음 간격(${settings.interBlockSilenceMs}ms)을 삽입해 단일 파일로 저장합니다.",
                        style = MaterialTheme.typography.bodySmall,
                        color = tokens.onCanvasMuted
                    )

                    // Block selection chips
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        MdsBlockRegistry.allBlocks.forEach { spec ->
                            val enabled = spec.blockId in settings.enabledBlockIds
                            val blockColor = Color(spec.pastelHex)
                            Surface(
                                color = if (enabled) blockColor else tokens.surfaceElevated,
                                shape = RoundedCornerShape(10.dp),
                                border = BorderStroke(1.dp, blockColor.copy(alpha = 0.6f)),
                                modifier = Modifier
                                    .heightIn(min = 40.dp)
                                    .clickable { onToggleExportBlock(spec.blockId) }
                                    .testTag("export_block_chip_${spec.blockId}")
                            ) {
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                ) {
                                    Text(
                                        text = "${if (enabled) "✓ " else ""}${spec.blockId} ${spec.nameKo.take(5)}",
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (enabled) PastelThemeMds.PastelDarkInk else tokens.onCanvasMuted,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }
                    }

                    // Format Selector
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        MasterExportFormat.entries.forEach { fmt ->
                            val active = state.selectedExportFormat == fmt
                            Surface(
                                color = if (active) tabPastel else tokens.surfaceElevated,
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .weight(1f)
                                    .heightIn(min = 44.dp)
                                    .clickable { onSelectExportFormat(fmt) }
                                    .testTag("export_format_${fmt.extension}")
                            ) {
                                Box(contentAlignment = Alignment.Center, modifier = Modifier.padding(6.dp)) {
                                    Text(
                                        text = fmt.label,
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (active) PastelThemeMds.PastelDarkInk else tokens.onCanvas,
                                        fontWeight = FontWeight.Bold
                                    )
                                }
                            }
                        }
                    }

                    // Silence Gap Slider
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "블록 간 무음 간격",
                            style = MaterialTheme.typography.bodySmall,
                            color = tokens.onCanvasMuted
                        )
                        Text(
                            text = String.format(Locale.US, "%.3fs (%dms)", settings.interBlockSilenceMs / 1000f, settings.interBlockSilenceMs),
                            style = MaterialTheme.typography.labelLarge,
                            color = tokens.onCanvas
                        )
                    }
                    Slider(
                        value = settings.interBlockSilenceMs.toFloat(),
                        onValueChange = { onSilenceMsChanged((it.toInt() / 50) * 50) },
                        valueRange = 200f..3000f,
                        colors = SliderDefaults.colors(
                            thumbColor = tabPastel,
                            activeTrackColor = tabPastel
                        )
                    )

                    Button(
                        onClick = {
                            val ext = state.selectedExportFormat.extension
                            createDocumentLauncher.launch("쥐룡기어_master.$ext")
                        },
                        enabled = !state.isExportingMaster,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = tabPastel,
                            contentColor = PastelThemeMds.PastelDarkInk
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                            .testTag("export_master_audio_button")
                    ) {
                        if (state.isExportingMaster) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(18.dp),
                                strokeWidth = 2.dp,
                                color = PastelThemeMds.PastelDarkInk
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("마스터 오디오 병합 중...")
                        } else {
                            Icon(
                                imageVector = Icons.Filled.Download,
                                contentDescription = "마스터 오디오 저장"
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "선택된 ${settings.enabledBlockIds.size}블록 ${state.selectedExportFormat.extension.uppercase()} 저장",
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }

                    state.lastExportOutcome?.let { outcome ->
                        Text(
                            text = outcome.message,
                            style = MaterialTheme.typography.bodySmall,
                            color = if (outcome.success) PastelThemeMds.EdgeActivePastel else Color(0xFFFF8A8A)
                        )
                    }
                }
            }
        }

        // 2. Cloudflare Worker Proxy & Network Guard
        item(key = "worker_proxy_card") {
            Surface(
                color = tokens.surface,
                shape = RoundedCornerShape(18.dp),
                border = BorderStroke(1.dp, PastelThemeMds.EdgeActivePastel.copy(alpha = 0.55f))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.CloudQueue,
                            contentDescription = "Cloudflare Worker 프록시 설정",
                            tint = PastelThemeMds.EdgeActivePastel
                        )
                        Text(
                            text = "Cloudflare Worker 프록시 · 연결 가드",
                            style = MaterialTheme.typography.titleSmall,
                            color = tokens.onCanvas
                        )
                    }
                    Text(
                        text = "기본 워커($DEFAULT_EDGE_TTS_WORKER_URL)로 POST /tts { text, voice } 규격으로 호출합니다. 속도 조절은 클라이언트 재생 측에서 처리됩니다.",
                        style = MaterialTheme.typography.bodySmall,
                        color = tokens.onCanvasMuted
                    )

                    OutlinedTextField(
                        value = settings.edgeWorkerEndpointUrl,
                        onValueChange = onWorkerUrlChanged,
                        placeholder = {
                            Text(DEFAULT_EDGE_TTS_WORKER_URL, color = tokens.onCanvasMuted)
                        },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = PastelThemeMds.EdgeActivePastel,
                            unfocusedBorderColor = tokens.onCanvasMuted.copy(alpha = 0.35f),
                            focusedTextColor = tokens.onCanvas,
                            unfocusedTextColor = tokens.onCanvas
                        ),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("worker_url_input")
                    )

                    Button(
                        onClick = onPingWorker,
                        enabled = !state.isPingingWorker,
                        colors = ButtonDefaults.buttonColors(
                            containerColor = PastelThemeMds.EdgeActivePastel,
                            contentColor = PastelThemeMds.PastelDarkInk
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                            .testTag("ping_worker_button")
                    ) {
                        Icon(
                            imageVector = Icons.Filled.NetworkCheck,
                            contentDescription = "Worker Ping 테스트",
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text(
                            text = if (state.isPingingWorker) "Ping 측정 중..." else "Worker 엔드포인트 Ping 테스트",
                            fontWeight = FontWeight.Bold
                        )
                    }

                    state.workerPingResult?.let { ping ->
                        Text(
                            text = ping.message,
                            style = MaterialTheme.typography.bodySmall,
                            color = if (ping.reachable) PastelThemeMds.EdgeActivePastel else tokens.onCanvasMuted
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "Wi-Fi 전용 Edge TTS 가드",
                                style = MaterialTheme.typography.titleSmall,
                                color = tokens.onCanvas
                            )
                            Text(
                                text = "명시적 셀룰러 망에서만 네트워크 합성을 차단 (불명확 전송망 오차단 방지)",
                                style = MaterialTheme.typography.bodySmall,
                                color = tokens.onCanvasMuted
                            )
                        }
                        Switch(
                            checked = settings.wifiOnlyEdgeTts,
                            onCheckedChange = { onToggleWifiOnly() },
                            modifier = Modifier.testTag("wifi_only_switch")
                        )
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "B5 고전 레닌그라드 옵션 (щ → шчь)",
                                style = MaterialTheme.typography.titleSmall,
                                color = tokens.onCanvas
                            )
                            Text(
                                text = "상트페테르부르크 고전 경음 발음 패치 (기본 OFF, 오카니예 금지)",
                                style = MaterialTheme.typography.bodySmall,
                                color = tokens.onCanvasMuted
                            )
                        }
                        Switch(
                            checked = settings.spbClassicShchEnabled,
                            onCheckedChange = { onToggleSpbClassicShch() },
                            modifier = Modifier.testTag("spb_classic_shch_switch")
                        )
                    }
                }
            }
        }

        // 3. Local SHA-256 Permanent MP3 Cache Manager
        item(key = "disk_cache_card") {
            val stats = state.cacheStats
            Surface(
                color = tokens.surface,
                shape = RoundedCornerShape(18.dp),
                border = BorderStroke(1.dp, PastelThemeMds.SpeedGapPastel.copy(alpha = 0.55f))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Filled.Storage,
                            contentDescription = "로컬 영구 MP3 캐시",
                            tint = PastelThemeMds.SpeedGapPastel
                        )
                        Text(
                            text = "로컬 SHA-256 MP3 캐시 (50MB LRU · 재재생 0KB)",
                            style = MaterialTheme.typography.titleSmall,
                            color = tokens.onCanvas
                        )
                    }

                    Text(
                        text = String.format(
                            Locale.US,
                            "저장된 문장: %d개 · 사용량: %.2f MB / %.0f MB (filesDir/edge_tts_cache/)",
                            stats.fileCount,
                            stats.usedMb,
                            stats.maxMb
                        ),
                        style = MaterialTheme.typography.bodySmall,
                        color = tokens.onCanvasMuted
                    )

                    LinearProgressIndicator(
                        progress = { stats.usageFraction },
                        color = PastelThemeMds.SpeedGapPastel,
                        trackColor = tokens.surfaceElevated,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(8.dp)
                            .clip(RoundedCornerShape(4.dp))
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Button(
                            onClick = onTrimOldestCache,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = PastelThemeMds.SpeedGapPastel,
                                contentColor = PastelThemeMds.PastelDarkInk
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .testTag("trim_cache_button")
                        ) {
                            Icon(Icons.Filled.CleaningServices, contentDescription = "오래된 캐시 절반 정리", modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("선택 정리", fontWeight = FontWeight.Bold)
                        }
                        Button(
                            onClick = onClearAllCache,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = PastelThemeMds.EdgeOfflinePastel,
                                contentColor = PastelThemeMds.PastelDarkInk
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .weight(1f)
                                .heightIn(min = 48.dp)
                                .testTag("clear_cache_button")
                        ) {
                            Icon(Icons.Filled.DeleteSweep, contentDescription = "전체 캐시 비우기", modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(4.dp))
                            Text("전체 비우기", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }

        // 4. 9-Block Monolingual Voice ID & Prosody Matrix Inspector
        item(key = "voice_matrix_inspector") {
            Surface(
                color = tokens.surface,
                shape = RoundedCornerShape(18.dp),
                border = BorderStroke(1.dp, PastelThemeMds.BadgeVersionPastel.copy(alpha = 0.55f))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "9블록 단일 언어(Monolingual) Neural 화자 점검표",
                        style = MaterialTheme.typography.titleSmall,
                        color = tokens.onCanvas
                    )
                    Text(
                        text = "MultilingualNeural 화자는 사투리·P2G 억양 붕괴 방지를 위해 런타임 가드로 원천 차단됩니다.",
                        style = MaterialTheme.typography.bodySmall,
                        color = tokens.onCanvasMuted
                    )

                    MdsBlockRegistry.allBlocks.forEach { spec ->
                        val gender = settings.genderFor(spec.blockId)
                        val activeVoice = spec.resolveVoiceId(gender)
                        val pastel = Color(spec.pastelHex)
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(tokens.blendedCard(pastel))
                                .clickable { onToggleBlockGender(spec.blockId) }
                                .padding(horizontal = 10.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = "${spec.blockId} ${spec.nameKo}",
                                    style = MaterialTheme.typography.labelLarge,
                                    color = tokens.onCanvas
                                )
                                Text(
                                    text = "$activeVoice · ${spec.formatProsodyRate(settings.speechRateOffsetPercent)} / ${spec.formatProsodyPitch()}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = tokens.onCanvasMuted
                                )
                            }
                            Surface(color = pastel, shape = RoundedCornerShape(8.dp)) {
                                Text(
                                    text = if (gender == BlockGenderOption.PRIMARY) "1순위 ${spec.primaryGenderSymbol}" else "2순위 ${spec.secondaryGenderSymbol}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = PastelThemeMds.PastelDarkInk,
                                    fontWeight = FontWeight.Bold,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
