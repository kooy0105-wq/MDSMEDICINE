package com.example.ui

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CloudDownload
import androidx.compose.material.icons.filled.CompareArrows
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.ViewAgenda
import androidx.compose.material.icons.outlined.CloudDownload
import androidx.compose.material.icons.outlined.CompareArrows
import androidx.compose.material.icons.outlined.GraphicEq
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.outlined.ViewAgenda
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.example.ui.components.MdsGlobalHeaderBar
import com.example.ui.components.SpeedAndGapBottomSheet
import com.example.ui.screens.EdgeExportScreen
import com.example.ui.screens.GrammarCompareScreen
import com.example.ui.screens.GrammarVizScreen
import com.example.ui.screens.LanguageEngineScreen
import com.example.ui.screens.LiveVoiceScreen
import com.example.ui.screens.ReviewHistoryScreen
import com.example.ui.theme.LocalMdsTokens
import com.example.ui.theme.MdsMedicineTheme
import com.example.ui.theme.PastelThemeMds
import com.example.viewmodel.MdsAppTab
import com.example.viewmodel.MdsLanguageViewModel
import com.example.viewmodel.MdsUiState

@Composable
fun MdsMedicineApp(viewModel: MdsLanguageViewModel) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()

    MdsMedicineTheme(darkTheme = state.settings.isDarkTheme) {
        MdsAdaptiveScaffold(
            state = state,
            viewModel = viewModel
        )
    }
}

@Composable
private fun MdsAdaptiveScaffold(
    state: MdsUiState,
    viewModel: MdsLanguageViewModel
) {
    val tokens = LocalMdsTokens.current
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(state.snackbarMessage) {
        val msg = state.snackbarMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.consumeSnackbar()
        }
    }

    // BackHandler returns from any secondary tab cleanly back to Tab 1 (Language Engine)
    BackHandler(enabled = state.currentTab != MdsAppTab.LANGUAGE_ENGINE) {
        viewModel.selectTab(MdsAppTab.LANGUAGE_ENGINE)
    }

    BoxWithConstraints(
        modifier = Modifier
            .fillMaxSize()
            .background(tokens.canvas)
    ) {
        val useNavigationRail = maxWidth >= 680.dp

        Scaffold(
            containerColor = tokens.canvas,
            contentWindowInsets = WindowInsets.safeDrawing,
            snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
            topBar = {
                MdsGlobalHeaderBar(
                    settings = state.settings,
                    customBannerPath = state.customBannerPath,
                    bannerRevision = state.bannerRevision,
                    onToggleEdgeOnline = viewModel::toggleEdgeTtsOnlineMode,
                    onToggleBatchGender = viewModel::toggleGlobalBatchGender,
                    onOpenSpeedGapSheet = { viewModel.setShowSpeedGapSheet(true) },
                    onToggleTheme = viewModel::toggleDarkTheme
                )
            },
            bottomBar = {
                if (!useNavigationRail) {
                    MdsBottomNavigationBar(
                        currentTab = state.currentTab,
                        onSelectTab = viewModel::selectTab
                    )
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (useNavigationRail) {
                    MdsSideNavigationRail(
                        currentTab = state.currentTab,
                        onSelectTab = viewModel::selectTab
                    )
                }

                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight(),
                    contentAlignment = Alignment.TopCenter
                ) {
                    val constrainedModifier = Modifier
                        .fillMaxWidth()
                        .widthIn(max = 840.dp)
                        .fillMaxHeight()

                    when (state.currentTab) {
                        MdsAppTab.LANGUAGE_ENGINE -> LanguageEngineScreen(
                            state = state,
                            onInputChanged = viewModel::updateInputText,
                            onTranslate = viewModel::translateCurrentInput,
                            onNextCatchphrase = viewModel::loadNextCatchphrase,
                            onFilterChanged = viewModel::setFilterMode,
                            onToggleP2gDebug = viewModel::toggleP2gDebugPreview,
                            onPlayBlock = viewModel::playBlock,
                            onToggleBlockGender = viewModel::toggleBlockGender,
                            onPlayAllFiltered = viewModel::playAllFilteredBlocks,
                            onStopPlayback = viewModel::stopPlayback,
                            onPickBannerUri = viewModel::replaceHeroBannerFromUri,
                            onResetBannerDefault = viewModel::resetHeroBannerToDefault,
                            modifier = constrainedModifier
                        )

                        MdsAppTab.LIVE_VOICE -> LiveVoiceScreen(
                            state = state,
                            onSelectBlock = viewModel::selectPreferredBlock,
                            onStartRecording = viewModel::startMicrophoneCapture,
                            onStopRecording = viewModel::stopMicrophoneCapture,
                            onSpeechRecognized = viewModel::onLiveSpeechRecognized,
                            onPlayTargetBlock = viewModel::playBlock,
                            modifier = constrainedModifier
                        )

                        MdsAppTab.GRAMMAR_VIZ -> GrammarVizScreen(
                            state = state,
                            onSelectBlock = viewModel::selectPreferredBlock,
                            onSpeakTopEnglish = {
                                val enBlock = if (state.settings.preferredBlockId == "B8") "B9" else "B8"
                                viewModel.playBlock(enBlock)
                            },
                            onSpeakKorean = viewModel::playKoreanCard,
                            onSpeakChineseBar = viewModel::playChineseTtsBar,
                            onSpeakTargetBlock = viewModel::playBlock,
                            onTapCapsule = viewModel::onGrammarCapsuleTapped,
                            onToggleFavoriteCapsule = viewModel::toggleFavoriteCapsule,
                            modifier = constrainedModifier
                        )

                        MdsAppTab.GRAMMAR_COMPARE -> GrammarCompareScreen(
                            onPlayCompareExample = viewModel::playCustomExample,
                            modifier = constrainedModifier
                        )

                        MdsAppTab.REVIEW_HISTORY -> ReviewHistoryScreen(
                            state = state,
                            onReplayHistory = viewModel::replayHistoryEntry,
                            onRestoreHistory = viewModel::restoreFromHistory,
                            onDeleteHistory = viewModel::deleteReviewHistory,
                            onPlayFavorite = viewModel::playFavoriteEntry,
                            onDeleteFavorite = viewModel::deleteFavorite,
                            modifier = constrainedModifier
                        )

                        MdsAppTab.EDGE_EXPORT -> EdgeExportScreen(
                            state = state,
                            onWorkerUrlChanged = viewModel::setWorkerEndpointUrl,
                            onPingWorker = viewModel::pingWorkerEndpoint,
                            onToggleWifiOnly = viewModel::toggleWifiOnlyGuard,
                            onToggleSpbClassicShch = viewModel::toggleSpbClassicShch,
                            onToggleBlockGender = viewModel::toggleBlockGender,
                            onToggleExportBlock = viewModel::toggleBlockEnabledForExport,
                            onSelectExportFormat = viewModel::setExportFormat,
                            onSilenceMsChanged = viewModel::setInterBlockSilenceMs,
                            onTrimOldestCache = viewModel::trimOldestEdgeCache,
                            onClearAllCache = viewModel::clearAllEdgeCache,
                            onExportToUri = viewModel::exportMasterAudio,
                            modifier = constrainedModifier
                        )
                    }
                }
            }
        }

        if (state.showSpeedGapSheet) {
            SpeedAndGapBottomSheet(
                settings = state.settings,
                onSilenceChanged = viewModel::setInterBlockSilenceMs,
                onRateOffsetChanged = viewModel::setSpeechRateOffset,
                onDismiss = { viewModel.setShowSpeedGapSheet(false) }
            )
        }
    }
}

@Composable
private fun MdsBottomNavigationBar(
    currentTab: MdsAppTab,
    onSelectTab: (MdsAppTab) -> Unit
) {
    val tokens = LocalMdsTokens.current
    NavigationBar(
        containerColor = tokens.surface,
        tonalElevation = 4.dp
    ) {
        MdsAppTab.entries.forEach { tab ->
            val selected = tab == currentTab
            val activePastel = Color(tab.activePastelHex)
            NavigationBarItem(
                selected = selected,
                onClick = { onSelectTab(tab) },
                icon = {
                    Icon(
                        imageVector = tabIcon(tab, selected),
                        contentDescription = tab.labelKo
                    )
                },
                label = {
                    Text(
                        text = tab.shortLabelKo,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = PastelThemeMds.PastelDarkInk,
                    selectedTextColor = activePastel,
                    indicatorColor = activePastel,
                    unselectedIconColor = tokens.onCanvasMuted,
                    unselectedTextColor = tokens.onCanvasMuted
                ),
                modifier = Modifier.testTag("nav_tab_${tab.routeId}")
            )
        }
    }
}

@Composable
private fun MdsSideNavigationRail(
    currentTab: MdsAppTab,
    onSelectTab: (MdsAppTab) -> Unit
) {
    val tokens = LocalMdsTokens.current
    NavigationRail(
        containerColor = tokens.surface
    ) {
        MdsAppTab.entries.forEach { tab ->
            val selected = tab == currentTab
            val activePastel = Color(tab.activePastelHex)
            NavigationRailItem(
                selected = selected,
                onClick = { onSelectTab(tab) },
                icon = {
                    Icon(
                        imageVector = tabIcon(tab, selected),
                        contentDescription = tab.labelKo
                    )
                },
                label = {
                    Text(
                        text = tab.shortLabelKo,
                        style = MaterialTheme.typography.labelSmall,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium
                    )
                },
                colors = NavigationRailItemDefaults.colors(
                    selectedIconColor = PastelThemeMds.PastelDarkInk,
                    selectedTextColor = activePastel,
                    indicatorColor = activePastel,
                    unselectedIconColor = tokens.onCanvasMuted,
                    unselectedTextColor = tokens.onCanvasMuted
                ),
                modifier = Modifier.testTag("rail_tab_${tab.routeId}")
            )
        }
    }
}

private fun tabIcon(tab: MdsAppTab, selected: Boolean): ImageVector = when (tab) {
    MdsAppTab.LANGUAGE_ENGINE -> if (selected) Icons.Filled.GraphicEq else Icons.Outlined.GraphicEq
    MdsAppTab.LIVE_VOICE -> if (selected) Icons.Filled.Mic else Icons.Outlined.Mic
    MdsAppTab.GRAMMAR_VIZ -> if (selected) Icons.Filled.ViewAgenda else Icons.Outlined.ViewAgenda
    MdsAppTab.GRAMMAR_COMPARE -> if (selected) Icons.Filled.CompareArrows else Icons.Outlined.CompareArrows
    MdsAppTab.REVIEW_HISTORY -> if (selected) Icons.Filled.History else Icons.Outlined.History
    MdsAppTab.EDGE_EXPORT -> if (selected) Icons.Filled.CloudDownload else Icons.Outlined.CloudDownload
}
