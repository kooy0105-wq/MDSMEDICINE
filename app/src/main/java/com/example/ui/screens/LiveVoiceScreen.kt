package com.example.ui.screens

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.speech.RecognizerIntent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.RecordVoiceOver
import androidx.compose.material.icons.filled.Stop
import androidx.compose.material.icons.filled.VolumeUp
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.example.domain.MdsBlockRegistry
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.PastelThemeMds
import com.example.viewmodel.MdsAppTab
import com.example.viewmodel.MdsUiState

@Composable
fun LiveVoiceScreen(
    state: MdsUiState,
    onSelectBlock: (String) -> Unit,
    onStartRecording: () -> Unit,
    onStopRecording: () -> Unit,
    onSpeechRecognized: (String, String) -> Unit,
    onPlayTargetBlock: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val tokens = LocalMdsTokens.current
    val tabPastel = Color(MdsAppTab.LIVE_VOICE.activePastelHex)
    val selectedSpec = MdsBlockRegistry.get(state.settings.preferredBlockId)
    val selectedPacket = state.packets[selectedSpec.blockId]

    var hasAudioPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
                PackageManager.PERMISSION_GRANTED
        )
    }
    var permissionDeniedNotice by remember { mutableStateOf(false) }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasAudioPermission = granted
        permissionDeniedNotice = !granted
        if (granted) {
            onStartRecording()
        }
    }

    val speechRecognizerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val matches = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            val best = matches?.firstOrNull()
            if (!best.isNullOrBlank()) {
                onSpeechRecognized(best, "Android STT")
            }
        }
    }

    val smoothLevel by animateFloatAsState(
        targetValue = state.liveMicLevel,
        label = "mic_rms_level"
    )

    LazyColumn(
        modifier = modifier
            .fillMaxSize()
            .testTag("screen_live_voice"),
        contentPadding = PaddingValues(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item(key = "target_block_selector") {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    text = "실시간 번역·발화 대상 블록 선택",
                    style = MaterialTheme.typography.titleSmall,
                    color = tokens.onCanvas
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    MdsBlockRegistry.allBlocks.forEach { spec ->
                        val active = spec.blockId == selectedSpec.blockId
                        val blockColor = Color(spec.pastelHex)
                        Surface(
                            color = if (active) blockColor else tokens.surfaceElevated,
                            shape = RoundedCornerShape(12.dp),
                            border = BorderStroke(
                                1.dp,
                                if (active) PastelThemeMds.PastelDarkInk.copy(alpha = 0.4f) else blockColor.copy(alpha = 0.5f)
                            ),
                            modifier = Modifier
                                .heightIn(min = 44.dp)
                                .clickable { onSelectBlock(spec.blockId) }
                                .testTag("live_select_${spec.blockId}")
                        ) {
                            Box(
                                contentAlignment = Alignment.Center,
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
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

        // Main Microphone Capture & Voice Conversation Deck
        item(key = "mic_capture_card") {
            Surface(
                color = tokens.blendedCard(tabPastel),
                shape = RoundedCornerShape(22.dp),
                border = BorderStroke(1.5.dp, tokens.border(tabPastel, active = state.isRecordingVoice))
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(18.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text(
                        text = "실시간 음성 전사 · 즉시 Edge TTS 발화",
                        style = MaterialTheme.typography.titleMedium,
                        color = tokens.onCanvas
                    )
                    Text(
                        text = "마이크로 말씀하시면 전사 → ${selectedSpec.blockId} ${selectedSpec.nameKo} 번역 → 자동 음성 합성과 발음 코칭을 제공합니다.",
                        style = MaterialTheme.typography.bodySmall,
                        color = tokens.onCanvasMuted
                    )

                    // Big Circular Mic Trigger
                    Box(
                        modifier = Modifier
                            .size(92.dp)
                            .clip(CircleShape)
                            .background(
                                if (state.isRecordingVoice) PastelThemeMds.EdgeOfflinePastel else tabPastel
                            )
                            .clickable {
                                if (state.isRecordingVoice) {
                                    onStopRecording()
                                } else if (hasAudioPermission) {
                                    onStartRecording()
                                } else {
                                    permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                                }
                            }
                            .testTag("live_mic_record_button"),
                        contentAlignment = Alignment.Center
                    ) {
                        if (state.isTranscribingAudio) {
                            CircularProgressIndicator(
                                color = PastelThemeMds.PastelDarkInk,
                                strokeWidth = 3.dp,
                                modifier = Modifier.size(34.dp)
                            )
                        } else {
                            Icon(
                                imageVector = if (state.isRecordingVoice) Icons.Filled.Stop else Icons.Filled.Mic,
                                contentDescription = if (state.isRecordingVoice) "녹음 정지 및 전사" else "실시간 마이크 녹음 시작",
                                tint = PastelThemeMds.PastelDarkInk,
                                modifier = Modifier.size(40.dp)
                            )
                        }
                    }

                    Text(
                        text = when {
                            state.isRecordingVoice -> "녹음 중... 완료하려면 정지 버튼을 누르세요"
                            state.isTranscribingAudio -> "오디오 전사 및 9블록 번역 중..."
                            else -> "마이크 버튼을 눌러 녹음 시작 (AudioRecord + Gemini STT)"
                        },
                        style = MaterialTheme.typography.labelLarge,
                        color = tokens.onCanvas
                    )

                    if (state.isRecordingVoice) {
                        LinearProgressIndicator(
                            progress = { smoothLevel.coerceIn(0.05f, 1f) },
                            color = tabPastel,
                            trackColor = tokens.surfaceElevated,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(8.dp)
                                .clip(RoundedCornerShape(4.dp))
                        )
                    }

                    if (permissionDeniedNotice) {
                        Text(
                            text = "마이크 권한(RECORD_AUDIO)이 거부되었습니다. 실시간 음성 전사를 위해 권한을 허용해 주세요.",
                            style = MaterialTheme.typography.bodySmall,
                            color = Color(0xFFFF8A8A)
                        )
                    }

                    if (state.liveVoiceError != null) {
                        Text(
                            text = state.liveVoiceError,
                            style = MaterialTheme.typography.bodySmall,
                            color = Color(0xFFFF8A8A)
                        )
                    }

                    // Secondary Android System SpeechRecognizer Trigger
                    Button(
                        onClick = {
                            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                                putExtra(
                                    RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                                    RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
                                )
                                putExtra(RecognizerIntent.EXTRA_PROMPT, "한국어 또는 영어로 말씀해 주세요")
                            }
                            try {
                                speechRecognizerLauncher.launch(intent)
                            } catch (_: Exception) {
                                if (hasAudioPermission) onStartRecording()
                                else permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            }
                        },
                        colors = ButtonDefaults.buttonColors(
                            containerColor = PastelThemeMds.GenderSwitchPastel,
                            contentColor = PastelThemeMds.PastelDarkInk
                        ),
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 48.dp)
                            .testTag("android_stt_launcher_button")
                    ) {
                        Icon(
                            imageVector = Icons.Filled.RecordVoiceOver,
                            contentDescription = "시스템 음성인식 STT 시작",
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Android 시스템 음성인식(STT) 바로 실행", fontWeight = FontWeight.Bold)
                    }
                }
            }
        }

        // Live Transcription + Target Block Translation Output Card
        if (state.liveTranscript.isNotBlank() || selectedPacket != null) {
            item(key = "live_result_card") {
                val blockColor = Color(selectedSpec.pastelHex)
                Surface(
                    color = tokens.blendedCard(blockColor),
                    shape = RoundedCornerShape(18.dp),
                    border = BorderStroke(1.2.dp, tokens.border(blockColor, active = true))
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Text(
                            text = "실시간 전사 · ${selectedSpec.blockId} ${selectedSpec.nameKo} 결과",
                            style = MaterialTheme.typography.titleSmall,
                            color = tokens.onCanvas
                        )
                        if (state.liveTranscript.isNotBlank()) {
                            Text(
                                text = "전사: ${state.liveTranscript}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = tokens.onCanvasMuted
                            )
                        }
                        if (selectedPacket != null) {
                            Text(
                                text = selectedPacket.displayText,
                                style = MaterialTheme.typography.bodyLarge,
                                color = tokens.onCanvas,
                                fontWeight = FontWeight.Bold
                            )
                            Text(
                                text = "화자: ${selectedPacket.edgeVoiceId} · ${selectedPacket.ipaText}",
                                style = MaterialTheme.typography.labelSmall,
                                color = tokens.onCanvasMuted
                            )
                            Button(
                                onClick = { onPlayTargetBlock(selectedSpec.blockId) },
                                colors = ButtonDefaults.buttonColors(
                                    containerColor = blockColor,
                                    contentColor = PastelThemeMds.PastelDarkInk
                                ),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .heightIn(min = 48.dp)
                                    .testTag("live_play_translated_button")
                            ) {
                                Icon(
                                    imageVector = Icons.Filled.VolumeUp,
                                    contentDescription = "번역 결과 다시 듣기"
                                )
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("${selectedSpec.blockId} Edge TTS 다시 발화", fontWeight = FontWeight.Bold)
                            }
                        }

                        if (state.liveCoachReply.isNotBlank()) {
                            Surface(
                                color = tokens.surfaceElevated,
                                shape = RoundedCornerShape(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(10.dp),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.Top
                                ) {
                                    Icon(
                                        imageVector = Icons.Filled.GraphicEq,
                                        contentDescription = "발음 코치 피드백",
                                        tint = tabPastel,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Text(
                                        text = state.liveCoachReply,
                                        style = MaterialTheme.typography.bodySmall,
                                        color = tokens.onCanvas
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Transcription History Log
        if (state.transcriptionHistory.isNotEmpty()) {
            item(key = "transcription_log_header") {
                Text(
                    text = "최근 실시간 음성 전사 기록 (${state.transcriptionHistory.size})",
                    style = MaterialTheme.typography.titleSmall,
                    color = tokens.onCanvasMuted
                )
            }
            items(state.transcriptionHistory, key = { it.id }) { entry ->
                Surface(
                    color = tokens.surface,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, tabPastel.copy(alpha = 0.45f))
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "${entry.targetBlockId} · ${entry.detectedMode}",
                                style = MaterialTheme.typography.labelSmall,
                                color = tabPastel
                            )
                        }
                        Text(
                            text = entry.transcriptText,
                            style = MaterialTheme.typography.bodyMedium,
                            color = tokens.onCanvas
                        )
                        Text(
                            text = "→ ${entry.translatedDisplayText}",
                            style = MaterialTheme.typography.bodySmall,
                            color = tokens.onCanvasMuted
                        )
                    }
                }
            }
        }
    }
}
