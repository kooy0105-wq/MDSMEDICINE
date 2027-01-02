import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APP_VERSION,
  AUX_VOICES,
  CATCHPHRASE_BANK,
  MDS_BLOCKS,
  MDS_TABS,
  getBlockSpec,
  normalizeLegacyBlockId,
  type BlockFilterMode,
  type FavoriteWordEntry,
  type GenderSlot,
  type LiveTranscriptEntry,
  type MdsTabId,
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
  type ReviewHistoryEntry,
} from './engine/mdsSpecs';
import { buildAllPackets, convertTextForBlockP2g } from './engine/p2gEngines';
import type { SpbEraMode } from './engine/spbEkanyeP2gEngine';
import type { LatinPronunciationMode } from './engine/latinItalianP2gEngine';
import {
  buildSpbSafeFallbackP2gText,
  DEFAULT_SPB_COMPILER_OPTIONS,
  SPB_ERA_META,
  type SpbCompilerOptions,
} from './engines/spb/spbStressDrivenP2gCompiler';
import { resolveB07EdgeVoice } from './engines/spb/spbVoiceGenderResolver';
import {
  assertPurePolishGoralUi,
  buildGoralAsciiSafeRetryText,
} from './engines/goral/podhaleGoralCompiler';
import {
  DEFAULT_LIMBURG_FLAGS,
  DEFAULT_NORTH_HOLLAND_FLAGS,
  type LimburgFlags,
  type NorthHollandFlags,
} from './engines/dutch/dutchDialectCompiler';
import {
  compileExpandedDialectInteractive,
  createDefaultExpandedDialectFlagsMap,
  getExpandedDialectPanelSpec,
  isExpandedDialectEngineId,
  type ExpandedDialectEngineId,
  type ExpandedDialectFlags,
  type ExpandedDialectFlagsMap,
} from './engines/regional/expandedDialectPanelsCompiler';
import {
  cancelPomorSynthesis,
  derivePomorTierFromFlags,
  getPomorVoiceConfigForEngine,
  POMOR_BG_BORISLAV_VOICE,
  POMOR_BG_KALINA_VOICE,
  POMOR_TIER_SYNTH_PARAMS,
  POMOR_UK_OSTAP_VOICE,
  POMOR_UK_POLINA_VOICE,
  resolvePomorEngine,
  speakPomorSynthesisAsync,
  speakPomorSynthesisV105,
  toPomorBulgarianSpeechUniversal,
  toPomorPureOkanyeSpeech,
  unlockPomorAudioContext,
} from './engines/regional/pomorOkanyeSynthEngine';
import {
  SCRIPT_MISMATCH_ERROR_MESSAGE,
  beginTrackedFetchAbortController,
  build3StepCycleMasterMp3Blob,
  build3StepCycleMasterWavBlob,
  buildMergedMasterMp3Blob,
  buildMergedMasterWavBlob,
  cacheKeyForPacket,
  fetchEdgeTtsBytes,
  getCurrentPlaybackGeneration,
  isScriptMismatchForVoice,
  makeEdgeCacheKey,
  playAudioUrlWithGeneration,
  resolveWorkerUrl,
  saveWorkerUrl,
  setActiveB07BoostLevelForCache,
  setActiveB07EraModeForCache,
  triggerBlobDownload,
  type CachedAudioEntry,
  type PolyglotCycleAudioTrackPair,
} from './engine/edgeAudioService';
import { playZeroFallbackEdgeTts } from './services/universalZeroFallbackEdgeTts';
import type { SemanticChunk } from './engines/polyglotChunker';
import {
  IDLE_SHADOWING_PROGRESS,
  runChunkAutoShadowing,
  runPolyglot3StepCycle,
  stopPolyglotTraining,
  type EchoSilenceMs,
  type ShadowingProgress,
} from './services/polyglotTrainingRunner';
import { translateAll25Blocks } from './engines/fastParallelTranslator';
import { translateSingleLanguageResilient } from './services/universal36FastTranslator';
import { buildTajikUzIpaPacket } from './engines/new_dialects/newDialectsP2gCompiler';
import { GlobalHeaderBar } from './components/GlobalHeaderBar';
import { HeroBanner } from './components/HeroBanner';
import { SpeedGapModal } from './components/SpeedGapModal';
import { LanguageEngineTab } from './tabs/LanguageEngineTab';
import { LiveVoiceTab } from './tabs/LiveVoiceTab';
import { GrammarVizTab } from './tabs/GrammarVizTab';
import { GrammarCompareTab } from './tabs/GrammarCompareTab';
import { ReviewHistoryTab } from './tabs/ReviewHistoryTab';
import { EdgeExportTab } from './tabs/EdgeExportTab';
import { VocabEtymologyScreen } from './screens/VocabEtymologyScreen';
import {
  copyTextToClipboardSafe,
  formatAll25BlocksForClipboard,
  formatCompact28LinesForClipboard,
} from './utils/clipboardExporter';
import {
  A35_OBJECT_URL_LRU_MAX,
  A35ObjectUrlLruCache,
  playStreamingTtsWithA35Guard,
} from './engines/a35StreamingTtsGuard';
import { speakWithFiveLayerDspPipeline } from './engines/voiceDsp/edgeFiveLayerPipeline';
import { VoiceAudioCoordinator } from './engines/voiceDsp/mdmedicineVoiceDsp';
import {
  safeLocalStorageSetItem,
  safeReadJsonStorage,
  safeReadStorage,
} from './utils/a35StorageLruGuard';
import { A35ErrorBoundary } from './components/A35ErrorBoundary';

const HISTORY_KEY = 'mdsmedicine_review_history_v101';
const FAVORITES_KEY = 'mdsmedicine_favorite_words_v101';
const THEME_KEY = 'mdsmedicine_theme_v101';
const LATIN_MODE_KEY = 'mdsmedicine_latin_mode_v101';
const SPB_ERA_KEY = 'mdsmedicine_spb_era_v101';
const SPB_EKANYE_KEY = 'mdsmedicine_spb_ekanye_v101';

const VALID_BLOCK_ID_SET = new Set<string>(MDS_BLOCKS.map((b) => b.id));

function resolveSafeBlockId(candidate: string | null | undefined, fallbackId = 'B01'): string {
  if (typeof candidate === 'string' && candidate.trim()) {
    const normalized = normalizeLegacyBlockId(candidate.trim());
    if (VALID_BLOCK_ID_SET.has(normalized)) return normalized;
  }
  return VALID_BLOCK_ID_SET.has(fallbackId) ? fallbackId : (MDS_BLOCKS[0]?.id ?? 'B01');
}

function isValidReviewHistoryArray(value: unknown): value is ReviewHistoryEntry[] {
  if (!Array.isArray(value)) return false;
  return value.every(
    (entry) =>
      entry &&
      typeof entry === 'object' &&
      typeof (entry as ReviewHistoryEntry).id === 'string' &&
      typeof (entry as ReviewHistoryEntry).selectedBlockId === 'string' &&
      Boolean((entry as ReviewHistoryEntry).bundle) &&
      typeof (entry as ReviewHistoryEntry).bundle === 'object' &&
      Boolean((entry as ReviewHistoryEntry).bundle.rawBlockTexts) &&
      typeof (entry as ReviewHistoryEntry).bundle.rawBlockTexts === 'object',
  );
}

function isValidFavoriteWordsArray(value: unknown): value is FavoriteWordEntry[] {
  if (!Array.isArray(value)) return false;
  return value.every(
    (entry) =>
      entry &&
      typeof entry === 'object' &&
      typeof (entry as FavoriteWordEntry).id === 'string' &&
      typeof (entry as FavoriteWordEntry).blockId === 'string' &&
      typeof (entry as FavoriteWordEntry).word === 'string',
  );
}

function initialGenderMap(): Record<string, GenderSlot> {
  const map: Record<string, GenderSlot> = {};
  for (const b of MDS_BLOCKS) map[b.id] = 'primary';
  return map;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<MdsTabId>('language_engine');
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(
    () => safeReadStorage(THEME_KEY, 'dark') !== 'light',
  );
  const [edgeEnabled, setEdgeEnabled] = useState<boolean>(true);
  const [genders, setGenders] = useState<Record<string, GenderSlot>>(initialGenderMap);
  const [interBlockSilenceMs, setInterBlockSilenceMs] = useState<number>(1000);
  const [rateOffsetPercent, setRateOffsetPercent] = useState<number>(0);
  const [spbEraMode, setSpbEraMode] = useState<SpbEraMode>(() =>
    safeReadStorage(SPB_ERA_KEY, 'modernSpb') === 'classic1920' ? 'classic1920' : 'modernSpb',
  );
  const [spbClassicShchEnabled, setSpbClassicShchEnabled] = useState<boolean>(true);
  const [spbEkanyeEnabled, setSpbEkanyeEnabled] = useState<boolean>(
    () => safeReadStorage(SPB_EKANYE_KEY, 'on') !== 'off',
  );
  const [spbCompilerOptions, setSpbCompilerOptions] = useState<SpbCompilerOptions>(() => ({
    ...DEFAULT_SPB_COMPILER_OPTIONS,
  }));
  const [n38Flags, setN38Flags] = useState<LimburgFlags>(() => ({
    ...DEFAULT_LIMBURG_FLAGS,
  }));
  const [n39Flags, setN39Flags] = useState<NorthHollandFlags>(() => ({
    ...DEFAULT_NORTH_HOLLAND_FLAGS,
  }));
  const [allDialectCoachesCollapsed, setAllDialectCoachesCollapsed] = useState<boolean>(false);
  const [expandedDialectFlags, setExpandedDialectFlags] = useState<ExpandedDialectFlagsMap>(() =>
    createDefaultExpandedDialectFlagsMap(),
  );
  const [uzbekTajikEnabled, setUzbekTajikEnabled] = useState<boolean>(false);
  const [isLoadingTajikCompanion, setIsLoadingTajikCompanion] = useState<boolean>(false);
  const [latinMode, setLatinMode] = useState<LatinPronunciationMode>(() =>
    safeReadStorage(LATIN_MODE_KEY, 'classical') === 'ecclesiastical'
      ? 'ecclesiastical'
      : 'classical',
  );
  const [workerUrl, setWorkerUrl] = useState<string>(() => resolveWorkerUrl());

  const [currentBundle, setCurrentBundle] = useState<MultilingualSentenceBundle>(
    CATCHPHRASE_BANK[0],
  );
  const [inputText, setInputText] = useState<string>(CATCHPHRASE_BANK[0].sourceInput);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [selectedBlockId, setSelectedBlockId] = useState<string>(() =>
    resolveSafeBlockId('B07', 'B01'),
  );
  const [filterMode, setFilterMode] = useState<BlockFilterMode>('all');
  const [showP2gDebug, setShowP2gDebug] = useState<boolean>(false);

  const [playingBlockId, setPlayingBlockId] = useState<string | null>(null);
  const [activePlayingLabel, setActivePlayingLabel] = useState<string | null>(null);
  const [echoSilenceMs, setEchoSilenceMs] = useState<EchoSilenceMs>(1500);
  const [trainingProgress, setTrainingProgress] = useState<ShadowingProgress>(
    IDLE_SHADOWING_PROGRESS,
  );
  const [activeShadowChunk, setActiveShadowChunk] = useState<SemanticChunk | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>('49블록 7×7 Edge TTS 준비 완료');
  const [bottomToast, setBottomToast] = useState<string | null>(null);
  const [copiedAllBlocks, setCopiedAllBlocks] = useState<boolean>(false);
  const [copiedCompact28, setCopiedCompact28] = useState<boolean>(false);
  const [showSpeedGapModal, setShowSpeedGapModal] = useState<boolean>(false);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgressText, setExportProgressText] = useState<string>('');

  const [reviewHistory, setReviewHistory] = useState<ReviewHistoryEntry[]>(() =>
    safeReadJsonStorage<ReviewHistoryEntry[]>(HISTORY_KEY, [], isValidReviewHistoryArray).map(
      (entry) => ({
        ...entry,
        selectedBlockId: resolveSafeBlockId(entry.selectedBlockId, 'B07'),
      }),
    ),
  );
  const [favoriteWords, setFavoriteWords] = useState<FavoriteWordEntry[]>(() =>
    safeReadJsonStorage<FavoriteWordEntry[]>(FAVORITES_KEY, [], isValidFavoriteWordsArray).map(
      (fav) => ({
        ...fav,
        blockId: fav.blockId === 'KO' ? 'KO' : resolveSafeBlockId(fav.blockId, 'B01'),
      }),
    ),
  );
  const [liveHistory, setLiveHistory] = useState<LiveTranscriptEntry[]>([]);

  const audioCacheRef = useRef<A35ObjectUrlLruCache>(
    new A35ObjectUrlLruCache(A35_OBJECT_URL_LRU_MAX),
  );
  const [cacheVersion, setCacheVersion] = useState<number>(0);
  const playbackSeqRef = useRef<number>(0);

  useEffect(() => {
    document.documentElement.dataset.theme = isDarkTheme ? 'dark' : 'light';
    safeLocalStorageSetItem(THEME_KEY, isDarkTheme ? 'dark' : 'light');
  }, [isDarkTheme]);

  useEffect(() => {
    safeLocalStorageSetItem(LATIN_MODE_KEY, latinMode);
  }, [latinMode]);

  useEffect(() => {
    safeLocalStorageSetItem(HISTORY_KEY, JSON.stringify(reviewHistory.slice(0, 40)));
  }, [reviewHistory]);

  useEffect(() => {
    safeLocalStorageSetItem(FAVORITES_KEY, JSON.stringify(favoriteWords.slice(0, 80)));
  }, [favoriteWords]);

  const toastTimerRef = useRef<number | null>(null);

  const showBottomToast = useCallback((message: string) => {
    setBottomToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setBottomToast(null);
      toastTimerRef.current = null;
    }, 5500);
  }, []);

  useEffect(() => {
    safeLocalStorageSetItem(SPB_ERA_KEY, spbEraMode);
  }, [spbEraMode]);

  useEffect(() => {
    safeLocalStorageSetItem(SPB_EKANYE_KEY, spbEkanyeEnabled ? 'on' : 'off');
  }, [spbEkanyeEnabled]);

  const copyTimerRef = useRef<number | null>(null);
  const compactCopyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      if (compactCopyTimerRef.current) window.clearTimeout(compactCopyTimerRef.current);
      stopPolyglotTraining();
      audioCacheRef.current.clear();
    };
  }, []);

  const packets = useMemo(
    () =>
      buildAllPackets(
        currentBundle,
        genders,
        rateOffsetPercent,
        spbClassicShchEnabled,
        latinMode,
        spbEraMode,
        spbEkanyeEnabled,
        spbCompilerOptions,
        n38Flags,
        n39Flags,
        expandedDialectFlags.B02,
        expandedDialectFlags.B04,
        expandedDialectFlags.FY,
        expandedDialectFlags.N43,
      ),
    [
      currentBundle,
      expandedDialectFlags.B02,
      expandedDialectFlags.B04,
      expandedDialectFlags.FY,
      expandedDialectFlags.N43,
      genders,
      rateOffsetPercent,
      spbClassicShchEnabled,
      latinMode,
      spbEraMode,
      spbEkanyeEnabled,
      spbCompilerOptions,
      n38Flags,
      n39Flags,
    ],
  );

  const isBatchSecondary = useMemo(
    () => MDS_BLOCKS.every((b) => genders[b.id] === 'secondary'),
    [genders],
  );

  const cacheStats = useMemo(() => {
    let totalBytes = 0;
    const cachedBlocks = new Set<string>();
    for (const entry of audioCacheRef.current.values()) {
      totalBytes += entry.bytes.byteLength;
    }
    for (const b of MDS_BLOCKS) {
      const pkt = packets[b.id];
      if (pkt && audioCacheRef.current.has(cacheKeyForPacket(pkt))) {
        cachedBlocks.add(b.id);
      }
    }
    return {
      count: audioCacheRef.current.size,
      totalBytes,
      cachedBlocks,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packets, cacheVersion]);

  const stopPlayback = useCallback(() => {
    VoiceAudioCoordinator.getInstance().stopAll();
    stopPolyglotTraining();
    cancelPomorSynthesis();
    playbackSeqRef.current = getCurrentPlaybackGeneration();
    setPlayingBlockId(null);
    setActivePlayingLabel(null);
    setActiveShadowChunk(null);
    setTrainingProgress(IDLE_SHADOWING_PROGRESS);
  }, []);

  const handleCycleEchoSilence = useCallback(() => {
    setEchoSilenceMs((prev) => {
      const next: EchoSilenceMs = prev === 1000 ? 1500 : prev === 1500 ? 2000 : 1000;
      setStatusNotice(`따라 말하기 에코 무음: ${(next / 1000).toFixed(1)}s`);
      return next;
    });
  }, []);

  const handleChangeActiveTab = useCallback(
    (nextTab: MdsTabId) => {
      if (nextTab !== activeTab) {
        stopPlayback();
        setActiveTab(nextTab);
      }
    },
    [activeTab, stopPlayback],
  );

  const getOrFetchEdgeEntry = useCallback(
    async (
      text: string,
      voice: string,
      trackAbort = false,
      blockId?: string,
    ): Promise<CachedAudioEntry> => {
      const key = makeEdgeCacheKey(voice, text, blockId);
      const existing = audioCacheRef.current.get(key);
      if (existing) return existing;

      const signal = trackAbort ? beginTrackedFetchAbortController().signal : undefined;
      const bytes = await fetchEdgeTtsBytes(workerUrl, text, voice, signal);
      const blob = new Blob([bytes as BlobPart], { type: 'audio/mpeg' });
      const objectUrl = URL.createObjectURL(blob);
      const created: CachedAudioEntry = { key, voice, text, bytes, objectUrl };
      audioCacheRef.current.set(key, created);
      setCacheVersion((v) => v + 1);
      return created;
    },
    [workerUrl],
  );

  const playAudioUrl = useCallback(
    (
      objectUrl: string,
      rate: number,
      seqId: number,
      useSharpCrispEq = false,
      polishDialectBlockId?: string,
    ): Promise<void> =>
      playAudioUrlWithGeneration(
        objectUrl,
        rate,
        seqId,
        useSharpCrispEq,
        false,
        polishDialectBlockId,
      ),
    [],
  );

  const pushReviewHistory = useCallback(
    (bundle: MultilingualSentenceBundle, blockId: string, previewText: string) => {
      setReviewHistory((prev) => {
        const entry: ReviewHistoryEntry = {
          id: `hist_${Date.now()}_${blockId}`,
          timestampMs: Date.now(),
          bundle,
          selectedBlockId: blockId,
          previewText,
        };
        const deduped = prev.filter(
          (x) =>
            !(x.bundle.sourceInput === bundle.sourceInput && x.selectedBlockId === blockId),
        );
        return [entry, ...deduped].slice(0, 40);
      });
    },
    [],
  );

  /**
   * Galaxy A35 제2보호층 스트리밍 TTS + B07 무음 0% 3단계 2.5초 워치독 복구 체인:
   * - 85자 초과 장문(B06/B07 등): 문장 분할 후 1번 문장 ~1초 즉시 재생 + 2·3번 문장 백그라운드 프리페치
   * - B07: 1차 SPb P2G(강제 '—' 제거) → 2.5초 워치독/502 시 300ms 후 하이픈 제거 안전 P2G → 3차 원문 강제 발화 + 안전모드 토스트
   * - 모든 단계에서 세대 토큰(seqId) 검증 + 싱글톤 HTMLAudioElement + LRU-12 ObjectURL 캐시 보호
   */
  const speakPacketInternal = useCallback(
    async (packet: RenderedBlockPacket, seqId: number, recordHistory: boolean) => {
      if (playbackSeqRef.current !== seqId) return;

      // 문자계 불일치(Script Mismatch) 선제 차단: 외국어 블록에 한글이 남아있으면 Edge TTS(502) 및 시스템 TTS 발화 차단
      if (
        !packet.displayText.trim() ||
        isScriptMismatchForVoice(packet.voice, packet.edgeTtsInputText) ||
        isScriptMismatchForVoice(packet.voice, packet.displayText)
      ) {
        setStatusNotice(SCRIPT_MISMATCH_ERROR_MESSAGE);
        showBottomToast(SCRIPT_MISMATCH_ERROR_MESSAGE);
        return;
      }

      setPlayingBlockId(packet.spec.id);
      setActivePlayingLabel(`${packet.spec.gridSlot} ${packet.spec.nameKo}`);

      if (recordHistory) {
        pushReviewHistory(currentBundle, packet.spec.id, packet.displayText);
      }

      try {
        await playStreamingTtsWithA35Guard({
          blockId: packet.spec.id,
          blockNameKo: packet.spec.nameKo,
          voice: packet.voice,
          fallbackLang: packet.voice.startsWith('bg-BG')
            ? 'bg-BG'
            : packet.voice.startsWith('uk-UA')
              ? 'uk-UA'
              : packet.spec.fallbackLang,
          playbackRate: packet.playbackRate,
          useSharpCrispEq: Boolean(packet.spec.useSharpCrispEq),
          edgeEnabled,
          workerUrl,
          primaryText: packet.edgeTtsInputText,
          safeFallbackText: packet.safeFallbackP2gText,
          displayText: packet.displayText,
          seqId,
          getCurrentSeqId: () => playbackSeqRef.current,
          fetchEntry: getOrFetchEdgeEntry,
          playUrl: playAudioUrl,
          onStatusNotice: setStatusNotice,
          onToast: showBottomToast,
        });
      } catch (err) {
        if (
          playbackSeqRef.current !== seqId ||
          (err instanceof Error && err.name === 'AbortError')
        ) {
          return;
        }
        if (err instanceof Error && err.name === 'ScriptMismatchError') {
          setStatusNotice(SCRIPT_MISMATCH_ERROR_MESSAGE);
          showBottomToast(SCRIPT_MISMATCH_ERROR_MESSAGE);
          return;
        }
        const msg = err instanceof Error ? err.message : String(err);
        setStatusNotice(`[${packet.spec.gridSlot}] Edge TTS 일시 오류(${msg})`);
        showBottomToast(`[${packet.spec.gridSlot}] ${msg}`);
      }
    },
    [
      currentBundle,
      edgeEnabled,
      workerUrl,
      getOrFetchEdgeEntry,
      playAudioUrl,
      pushReviewHistory,
      showBottomToast,
    ],
  );

  const handlePlayPacket = useCallback(
    (blockId: string) => {
      const pkt = packets[blockId];
      if (!pkt) return;
      stopPlayback();
      const seqId = playbackSeqRef.current;

      // N42(N43) 포모르 전용: 🎛️ 신떼사이즈 ON 시 덱 카드 클릭도 불가리아(bg-BG) / 우크라이나(uk-UA) / Svetlana 신떼사이즈 엔진으로 직결
      if (blockId === 'N43' && expandedDialectFlags.N43?.pomorSynthEnabled) {
        unlockPomorAudioContext();
        const pomorFlags = expandedDialectFlags.N43;
        const pomorEngine = resolvePomorEngine(pomorFlags);
        const pomorUseFemale = genders.N43 === 'secondary';
        const pomorSource =
          currentBundle.rawBlockTexts.B06 ??
          currentBundle.rawBlockTexts.N43 ??
          pkt.displayText;
        const pomorCompiled = compileExpandedDialectInteractive('N43', pomorSource, pomorFlags);
        const pomorTier = derivePomorTierFromFlags(pomorFlags);
        const synthParams = POMOR_TIER_SYNTH_PARAMS[pomorTier];
        const voiceCfg = getPomorVoiceConfigForEngine(pomorEngine, pomorTier, true, pomorUseFemale);
        setPlayingBlockId('N43');
        setActivePlayingLabel(
          pomorEngine === 'bg'
            ? `🇧🇬 N42 불가리아 bg-BG 신떼 (${pomorUseFemale ? 'Kalina' : 'Borislav'} · ${voiceCfg.playbackRate.toFixed(2)}x)`
            : pomorEngine === 'uk'
              ? `🇺🇦 N42 완전오까니예 신떼 (${pomorUseFemale ? 'Polina' : 'Ostap'} · ${voiceCfg.playbackRate.toFixed(2)}x)`
              : `🎛️ N42 포모르 신떼사이즈 (${synthParams.label})`,
        );
        pushReviewHistory(currentBundle, 'N43', pomorCompiled.displayText || pkt.displayText);
        void speakPomorSynthesisV105(pomorCompiled.speechText || pkt.edgeTtsInputText, {
          tier: pomorTier,
          engine: pomorEngine,
          pureOkanye: pomorEngine === 'uk',
          useFemale: pomorUseFemale,
          rateMultiplier: 1 + rateOffsetPercent / 100,
          workerUrl,
          onStatusNotice: (msg) => {
            setStatusNotice(msg);
            showBottomToast(msg);
          },
        }).finally(() => {
          if (playbackSeqRef.current === seqId) {
            setPlayingBlockId(null);
            setActivePlayingLabel(null);
          }
        });
        return;
      }

      void speakPacketInternal(pkt, seqId, true).finally(() => {
        if (playbackSeqRef.current === seqId) {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        }
      });
    },
    [
      currentBundle,
      expandedDialectFlags.N43,
      genders.N43,
      packets,
      pushReviewHistory,
      rateOffsetPercent,
      showBottomToast,
      speakPacketInternal,
      stopPlayback,
      workerUrl,
    ],
  );

  const handleSelectAndPlay = useCallback(
    (blockId: string) => {
      setSelectedBlockId(blockId);
      handlePlayPacket(blockId);
    },
    [handlePlayPacket],
  );

  const handleSpeakB07CustomText = useCallback(
    async (p2gText: string, displayText: string, explicitVoiceId?: string) => {
      const b07Pkt = packets.B07;
      if (!b07Pkt) return;
      const cleanP2g = p2gText.trim();
      const cleanDisplay = displayText.trim() || cleanP2g;
      if (!cleanP2g) return;
      const resolvedB07Voice = resolveB07EdgeVoice(
        explicitVoiceId
          ? explicitVoiceId.toLowerCase().includes('dmitr')
            ? 'male'
            : 'female'
          : genders.B07 === 'secondary'
            ? 'male'
            : 'female',
      ).voiceId;
      setSelectedBlockId('B07');
      stopPlayback();
      const seqId = playbackSeqRef.current;
      const customPacket: RenderedBlockPacket = {
        ...b07Pkt,
        voice: resolvedB07Voice,
        displayText: cleanDisplay,
        edgeTtsInputText: cleanP2g,
        safeFallbackP2gText: buildSpbSafeFallbackP2gText(cleanP2g),
      };
      await speakPacketInternal(customPacket, seqId, cleanDisplay === b07Pkt.displayText).finally(
        () => {
          if (playbackSeqRef.current === seqId) {
            setPlayingBlockId(null);
            setActivePlayingLabel(null);
          }
        },
      );
    },
    [genders.B07, packets, speakPacketInternal, stopPlayback],
  );

  const handleCompareMoscowVsSpb = useCallback(
    async (explicitSpbVoiceId?: string) => {
      const moscowPkt = packets.B06;
      const spbPkt = packets.B07;
      if (!moscowPkt || !spbPkt) return;
      const resolvedSpbVoice = resolveB07EdgeVoice(
        explicitSpbVoiceId
          ? explicitSpbVoiceId.toLowerCase().includes('dmitr')
            ? 'male'
            : 'female'
          : genders.B07 === 'secondary'
            ? 'male'
            : 'female',
      ).voiceId;
      const syncedSpbPkt: RenderedBlockPacket = {
        ...spbPkt,
        voice: resolvedSpbVoice,
      };
      setSelectedBlockId('B07');
      stopPlayback();
      const seqId = playbackSeqRef.current;
      try {
        setStatusNotice('⚖️ 귀비교 1/2: G08 모스크바 표준어 재생 중...');
        await speakPacketInternal(moscowPkt, seqId, false);
        if (playbackSeqRef.current !== seqId) return;
        await new Promise<void>((resolve) => window.setTimeout(resolve, 450));
        if (playbackSeqRef.current !== seqId) return;
        setStatusNotice(`⚖️ 귀비교 2/2: G09 상트페테르부르크 사투리 재생 중 (${resolvedSpbVoice})...`);
        await speakPacketInternal(syncedSpbPkt, seqId, true);
      } finally {
        if (playbackSeqRef.current === seqId) {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        }
      }
    },
    [genders.B07, packets, speakPacketInternal, stopPlayback],
  );

  const handleSpeakDutchCustomText = useCallback(
    async (blockId: 'N38' | 'N39', ttsText: string, displayText: string) => {
      const dutchPkt = packets[blockId];
      if (!dutchPkt) return;
      const cleanTts = ttsText.trim();
      const cleanDisplay = displayText.trim() || cleanTts;
      if (!cleanTts) return;
      setSelectedBlockId(blockId);
      stopPlayback();
      const seqId = playbackSeqRef.current;
      const customPacket: RenderedBlockPacket = {
        ...dutchPkt,
        displayText: cleanDisplay,
        edgeTtsInputText: cleanTts,
        safeFallbackP2gText: cleanTts,
      };
      await speakPacketInternal(customPacket, seqId, cleanDisplay === dutchPkt.displayText).finally(
        () => {
          if (playbackSeqRef.current === seqId) {
            setPlayingBlockId(null);
            setActivePlayingLabel(null);
          }
        },
      );
    },
    [packets, speakPacketInternal, stopPlayback],
  );

  const handleSpeakExpandedDialectText = useCallback(
    async (
      engineId: ExpandedDialectEngineId,
      ttsText: string,
      displayText: string,
      rateOverride?: number,
      meta?: { isWordChip?: boolean; chipLabel?: string; bypassStandardDict?: boolean },
    ) => {
      const dialectPkt = packets[engineId];
      if (!dialectPkt) return;
      // [버그 1 완치] 핸들러 최상단 N42/N43 판별: 표준 러시아어 예외 사전(Сейча́с · 0.97x) 100% bypass
      const isPomorBlock =
        engineId === 'N43' || (engineId as string) === 'N42' || Boolean(meta?.bypassStandardDict);
      const pomorEngine = isPomorBlock ? resolvePomorEngine(expandedDialectFlags.N43) : null;
      const pomorBgSoftenAdj = expandedDialectFlags.N43?.pomorBgSoftenAdjEnding ?? true;
      const pomorUseFemale = genders.N43 === 'secondary';
      const rawDisplay = displayText.trim() || ttsText.trim();
      const cleanTts =
        pomorEngine === 'bg'
          ? (
              ttsText.trim() ||
              toPomorBulgarianSpeechUniversal(rawDisplay, {
                softenBgAdjectiveEnding: pomorBgSoftenAdj,
              })
            ).trim()
          : pomorEngine === 'uk'
            ? (ttsText.trim() || toPomorPureOkanyeSpeech(rawDisplay)).trim()
            : ttsText.trim() || displayText.trim();
      const cleanDisplay =
        engineId === 'B05' ? assertPurePolishGoralUi(rawDisplay) : rawDisplay;
      if (!cleanTts) return;
      setSelectedBlockId(engineId);
      if (engineId === 'N43' && expandedDialectFlags.N43?.pomorSynthEnabled) {
        unlockPomorAudioContext();
      }
      stopPlayback();
      const seqId = playbackSeqRef.current;

      // N42(N43) 포모르 탭 단독: 🎛️ 신떼사이즈 ON 시 불가리아(bg-BG) / 우크라이나(uk-UA) / Svetlana 저음 합성 실행
      if (engineId === 'N43' && pomorEngine && expandedDialectFlags.N43?.pomorSynthEnabled) {
        const pomorTier = derivePomorTierFromFlags(expandedDialectFlags.N43);
        const synthParams = POMOR_TIER_SYNTH_PARAMS[pomorTier];
        const voiceCfg = getPomorVoiceConfigForEngine(pomorEngine, pomorTier, true, pomorUseFemale);
        const chipTag = meta?.isWordChip ? (meta.chipLabel || cleanDisplay) : undefined;
        setPlayingBlockId('N43');
        setActivePlayingLabel(
          chipTag
            ? `${pomorEngine === 'bg' ? '🇧🇬' : pomorEngine === 'uk' ? '🇺🇦' : '🎛️'} ${chipTag} → Synth TTS`
            : pomorEngine === 'bg'
              ? `🇧🇬 N42 불가리아 bg-BG 신떼 (${pomorUseFemale ? 'Kalina' : 'Borislav'} · ${voiceCfg.playbackRate.toFixed(2)}x)`
              : pomorEngine === 'uk'
                ? `🇺🇦 N42 완전오까니예 신떼 (${pomorUseFemale ? 'Polina' : 'Ostap'} · ${voiceCfg.playbackRate.toFixed(2)}x)`
                : `🎛️ N42 포모르 신떼사이즈 (${synthParams.label})`,
        );
        try {
          await speakPomorSynthesisV105(cleanTts, {
            tier: pomorTier,
            engine: pomorEngine,
            pureOkanye: pomorEngine === 'uk',
            useFemale: pomorUseFemale,
            rateMultiplier: 1 + rateOffsetPercent / 100,
            workerUrl,
            chipLabel: chipTag,
            onStatusNotice: (msg) => {
              setStatusNotice(msg);
              showBottomToast(msg);
            },
          });
        } finally {
          if (playbackSeqRef.current === seqId) {
            setPlayingBlockId(null);
            setActivePlayingLabel(null);
          }
        }
        return;
      }

      if (engineId === 'N43' && pomorEngine && meta?.isWordChip) {
        const voiceTag =
          pomorEngine === 'bg'
            ? `불가리아 bg-BG (${pomorUseFemale ? 'Kalina' : 'Borislav'} · 0.95x)`
            : pomorEngine === 'uk'
              ? `우크라이나 uk-UA (${pomorUseFemale ? 'Polina' : 'Ostap'} · 0.95x)`
              : 'ru-RU Edge TTS';
        const badge = pomorEngine === 'bg' ? '🇧🇬' : pomorEngine === 'uk' ? '🇺🇦' : '🇷🇺';
        const chipNotice = `${badge} N42 포모르 단어: ${meta.chipLabel || cleanDisplay} (${cleanTts}) → ${voiceTag}`;
        setStatusNotice(chipNotice);
      }

      const effectivePomorVoice =
        pomorEngine === 'bg'
          ? pomorUseFemale
            ? POMOR_BG_KALINA_VOICE
            : POMOR_BG_BORISLAV_VOICE
          : pomorEngine === 'uk'
            ? pomorUseFemale
              ? POMOR_UK_POLINA_VOICE
              : POMOR_UK_OSTAP_VOICE
            : dialectPkt.voice;
      const baseRateForEdge =
        pomorEngine === 'bg' || pomorEngine === 'uk'
          ? 0.95
          : typeof rateOverride === 'number'
            ? rateOverride
            : dialectPkt.playbackRate;
      const adjustedRate = Math.min(
        1.15,
        Math.max(0.75, Number((baseRateForEdge * (1 + rateOffsetPercent / 100)).toFixed(2))),
      );
      if (pomorEngine === 'bg' && !meta?.isWordChip) {
        setStatusNotice(
          `🇧🇬 N42 불가리아 bg-BG (${pomorUseFemale ? 'Kalina' : 'Borislav'} · ${adjustedRate.toFixed(2)}x · Edge) 재생 중...`,
        );
      }
      const customPacket: RenderedBlockPacket = {
        ...dialectPkt,
        voice: effectivePomorVoice,
        playbackRate: adjustedRate,
        displayText: cleanDisplay,
        edgeTtsInputText: cleanTts,
        safeFallbackP2gText:
          engineId === 'B05' ? buildGoralAsciiSafeRetryText(cleanTts) : cleanTts,
      };
      await speakPacketInternal(customPacket, seqId, cleanDisplay === dialectPkt.displayText).finally(
        () => {
          if (playbackSeqRef.current === seqId) {
            setPlayingBlockId(null);
            setActivePlayingLabel(null);
          }
        },
      );
    },
    [
      expandedDialectFlags.N43,
      genders.N43,
      packets,
      rateOffsetPercent,
      showBottomToast,
      speakPacketInternal,
      stopPlayback,
      workerUrl,
    ],
  );

  const handleCompareStandardVsExpandedDialect = useCallback(
    async (
      engineId: ExpandedDialectEngineId,
      ttsText: string,
      displayText: string,
      rateOverride?: number,
    ) => {
      const panelSpec = getExpandedDialectPanelSpec(engineId);
      const standardPkt = packets[panelSpec.standardRefId];
      const dialectPkt = packets[engineId];
      if (!standardPkt || !dialectPkt) return;
      const cleanTts = ttsText.trim() || dialectPkt.edgeTtsInputText;
      const rawDisplay = displayText.trim() || dialectPkt.displayText;
      const cleanDisplay =
        engineId === 'B05' ? assertPurePolishGoralUi(rawDisplay) : rawDisplay;
      const adjustedRate =
        typeof rateOverride === 'number'
          ? Math.min(
              1.15,
              Math.max(0.75, Number((rateOverride * (1 + rateOffsetPercent / 100)).toFixed(2))),
            )
          : dialectPkt.playbackRate;
      const customDialectPkt: RenderedBlockPacket = {
        ...dialectPkt,
        playbackRate: adjustedRate,
        displayText: cleanDisplay,
        edgeTtsInputText: cleanTts,
        safeFallbackP2gText:
          engineId === 'B05' ? buildGoralAsciiSafeRetryText(cleanTts) : cleanTts,
      };
      setSelectedBlockId(engineId);
      if (engineId === 'N43' && expandedDialectFlags.N43?.pomorSynthEnabled) {
        unlockPomorAudioContext();
      }
      stopPlayback();
      const seqId = playbackSeqRef.current;
      try {
        setStatusNotice(
          `⚖️ 귀비교 1/2: ${standardPkt.spec.gridSlot} ${standardPkt.spec.nameKo} 재생 중...`,
        );
        await speakPacketInternal(standardPkt, seqId, false);
        if (playbackSeqRef.current !== seqId) return;
        await new Promise<void>((resolve) => window.setTimeout(resolve, 450));
        if (playbackSeqRef.current !== seqId) return;
        const activeDialectLabel =
          engineId === 'B04' && expandedDialectFlags.B04?.kuyaviaMode
            ? '폴란드 쿠야비 사투리 (Gwara kujawska)'
            : engineId === 'B02' && expandedDialectFlags.B02?.savoMode
              ? '핀란드 사보 사투리 (Savolaismurteet)'
              : panelSpec.name;

        const comparePomorEngine =
          engineId === 'N43' ? resolvePomorEngine(expandedDialectFlags.N43) : null;
        if (engineId === 'N43' && comparePomorEngine && expandedDialectFlags.N43?.pomorSynthEnabled) {
          const pomorTier = derivePomorTierFromFlags(expandedDialectFlags.N43);
          const pomorUseFemale = genders.N43 === 'secondary';
          const synthParams = POMOR_TIER_SYNTH_PARAMS[pomorTier];
          const voiceCfg = getPomorVoiceConfigForEngine(
            comparePomorEngine,
            pomorTier,
            true,
            pomorUseFemale,
          );
          setPlayingBlockId('N43');
          setActivePlayingLabel(
            comparePomorEngine === 'bg'
              ? `🇧🇬 N42 불가리아 bg-BG 신떼 (${pomorUseFemale ? 'Kalina' : 'Borislav'} · ${voiceCfg.playbackRate.toFixed(2)}x)`
              : comparePomorEngine === 'uk'
                ? `🇺🇦 N42 완전오까니예 신떼 (${pomorUseFemale ? 'Polina' : 'Ostap'} · ${voiceCfg.playbackRate.toFixed(2)}x)`
                : `🎛️ N42 포모르 신떼사이즈 (${synthParams.label})`,
          );
          await speakPomorSynthesisV105(cleanTts, {
            tier: pomorTier,
            engine: comparePomorEngine,
            pureOkanye: comparePomorEngine === 'uk',
            useFemale: pomorUseFemale,
            rateMultiplier: 1 + rateOffsetPercent / 100,
            workerUrl,
            onStatusNotice: (msg) => {
              setStatusNotice(`⚖️ 귀비교 2/2: ${msg}`);
              showBottomToast(msg);
            },
          });
          return;
        }

        const compareEdgeVoice =
          comparePomorEngine === 'bg'
            ? genders.N43 === 'secondary'
              ? POMOR_BG_KALINA_VOICE
              : POMOR_BG_BORISLAV_VOICE
            : comparePomorEngine === 'uk'
              ? genders.N43 === 'secondary'
                ? POMOR_UK_POLINA_VOICE
                : POMOR_UK_OSTAP_VOICE
              : customDialectPkt.voice;
        const compareEdgeRate =
          comparePomorEngine === 'bg' || comparePomorEngine === 'uk'
            ? Math.min(1.15, Math.max(0.75, Number((0.95 * (1 + rateOffsetPercent / 100)).toFixed(2))))
            : adjustedRate;
        const finalComparePkt: RenderedBlockPacket = {
          ...customDialectPkt,
          voice: compareEdgeVoice,
          playbackRate: compareEdgeRate,
        };
        setStatusNotice(
          `⚖️ 귀비교 2/2: ${panelSpec.blockId} ${activeDialectLabel} 재생 중 (${compareEdgeVoice} · ${compareEdgeRate.toFixed(2)}x)...`,
        );
        await speakPacketInternal(finalComparePkt, seqId, true);
      } finally {
        if (playbackSeqRef.current === seqId) {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        }
      }
    },
    [
      expandedDialectFlags.B02?.savoMode,
      expandedDialectFlags.B04?.kuyaviaMode,
      expandedDialectFlags.N43,
      genders.N43,
      packets,
      rateOffsetPercent,
      showBottomToast,
      speakPacketInternal,
      stopPlayback,
      workerUrl,
    ],
  );

  const handleToggleAllDialectCoachesCollapsed = useCallback(() => {
    setAllDialectCoachesCollapsed((prev) => {
      const next = !prev;
      setStatusNotice(
        next
          ? '📦 10개 사투리·조지아어·서프리슬란트 코치 패널 일괄 접기 완료 (헤더·미리보기·빠른재생 유지)'
          : '📂 10개 사투리·조지아어·서프리슬란트 코치 패널 일괄 펼치기 완료',
      );
      return next;
    });
  }, []);

  const handleChangeExpandedDialectFlags = useCallback(
    (engineId: ExpandedDialectEngineId, next: ExpandedDialectFlags) => {
      const panelSpec = getExpandedDialectPanelSpec(engineId);
      setExpandedDialectFlags((prev) => {
        if (engineId === 'B02' && prev.B02?.savoMode !== next.savoMode) {
          setStatusNotice(
            next.savoMode
              ? 'G02 핀란드 🌲 사보 사투리(Savolaismurteet · 0.95x) 모드 ON 전환 완료'
              : 'G02 핀란드 패레호올레나(Perho · 0.92x) 기본 모드 복귀 완료',
          );
        } else if (engineId === 'B04' && prev.B04?.kuyaviaMode !== next.kuyaviaMode) {
          setStatusNotice(
            next.kuyaviaMode
              ? 'G04 폴란드 🌾 쿠야비 사투리(Gwara kujawska · Zofia 0.94x · Łoj!) ON 전환 완료'
              : 'G04 폴란드 비엘코폴스카(Poznań · Marek 1.05x · Tej!) 기본 모드 복귀 완료',
          );
        } else if (
          engineId === 'N43' &&
          resolvePomorEngine(prev.N43) !== resolvePomorEngine(next)
        ) {
          const nextEngine = resolvePomorEngine(next);
          const pomorTier = derivePomorTierFromFlags(next);
          const useFemale = genders.N43 === 'secondary';
          const cfg = getPomorVoiceConfigForEngine(
            nextEngine,
            pomorTier,
            Boolean(next.pomorSynthEnabled),
            useFemale,
          );
          const modeLabel = next.pomorSynthEnabled ? '🎛️ 신떼저음' : 'Edge';
          const engineNotice =
            nextEngine === 'bg'
              ? `N42 포모르 🇧🇬 불가리아 bg-BG (${useFemale ? 'Kalina' : 'Borislav'} · ${cfg.playbackRate.toFixed(2)}x · ${modeLabel} · 파열음 г[ɡ] 100% · 범용 8단계)`
              : nextEngine === 'uk'
                ? `N42 포모르 🇺🇦 우크라이나 uk-UA (${useFemale ? 'Polina' : 'Ostap'} · ${cfg.playbackRate.toFixed(2)}x · ${modeLabel} · 완전 오까니예)`
                : `N42 포모르 🇷🇺 러시아 ru-RU (${next.pomorSynthEnabled ? `Svetlana 신떼 ${cfg.playbackRate.toFixed(2)}x` : 'Svetlana/Dmitry Edge 0.95x'})`;
          setStatusNotice(engineNotice);
        } else if (
          engineId === 'N43' &&
          prev.N43?.pomorSynthEnabled !== next.pomorSynthEnabled
        ) {
          const nextEngine = resolvePomorEngine(next);
          const pomorTier = derivePomorTierFromFlags(next);
          const useFemale = genders.N43 === 'secondary';
          const synthParams = POMOR_TIER_SYNTH_PARAMS[pomorTier];
          const cfg = getPomorVoiceConfigForEngine(
            nextEngine,
            pomorTier,
            Boolean(next.pomorSynthEnabled),
            useFemale,
          );
          setStatusNotice(
            next.pomorSynthEnabled
              ? nextEngine === 'bg'
                ? `N42 포모르 🎛️ 신떼사이즈 ON (🇧🇬 불가리아 bg-BG · ${useFemale ? 'Kalina' : 'Borislav'} · ${cfg.playbackRate.toFixed(2)}x · preservesPitch=false)`
                : nextEngine === 'uk'
                  ? `N42 포모르 🎛️ 신떼사이즈 ON (🇺🇦 우크라이나 uk-UA · ${useFemale ? 'Polina' : 'Ostap'} · ${cfg.playbackRate.toFixed(2)}x)`
                  : `N42 포모르 🎛️ 신떼사이즈 ON (🇷🇺 Svetlana 즉시 직행 · Pitch/Rate ${synthParams.rate.toFixed(2)}x)`
              : nextEngine === 'bg'
                ? `N42 포모르 🎛️ 신떼사이즈 OFF — 🇧🇬 불가리아 bg-BG (${useFemale ? 'Kalina' : 'Borislav'} · 0.95x · Edge) 복귀`
                : nextEngine === 'uk'
                  ? `N42 포모르 🎛️ 신떼사이즈 OFF — 🇺🇦 우크라이나 uk-UA (${useFemale ? 'Polina' : 'Ostap'} · 0.95x · Edge) 복귀`
                  : 'N42 포모르 🎛️ 신떼사이즈 OFF — 기존 Edge TTS(ru-RU-SvetlanaNeural · 0.95x) 복귀',
          );
        } else if (
          engineId === 'N43' &&
          prev.N43?.pomorForcedStressEnabled !== next.pomorForcedStressEnabled
        ) {
          setStatusNotice(
            next.pomorForcedStressEnabled
              ? 'N42 포모르 ⚡ 매핑강세강화 (о→о́ 표기) ON'
              : 'N42 포모르 ⚡ 매핑강세강화 (о→о́ 표기) OFF',
          );
        } else if (engineId === 'N43' && prev.N43?.rule2 !== next.rule2) {
          setStatusNotice(
            next.rule2
              ? 'N42 포모르 초카니예 (ч→ц · чтобы→цобы) ON — Display·Speech 동시 동기화'
              : 'N42 포모르 초카니예 (ч→ц) OFF',
          );
        } else {
          setStatusNotice(`${panelSpec.blockId} ${panelSpec.name} 음운 매핑 실시간 반영 완료`);
        }
        return {
          ...prev,
          [engineId]: next,
        };
      });
    },
    [genders.N43],
  );

  const handleSpeakGeorgianCustomText = useCallback(
    async (ttsText: string, displayText: string) => {
      const kaPkt = packets.KA;
      if (!kaPkt) return;
      const cleanTts = ttsText.trim();
      const cleanDisplay = displayText.trim() || cleanTts;
      if (!cleanTts) return;
      setSelectedBlockId('KA');
      stopPlayback();
      const seqId = playbackSeqRef.current;
      const customPacket: RenderedBlockPacket = {
        ...kaPkt,
        displayText: cleanDisplay,
        edgeTtsInputText: cleanTts,
        safeFallbackP2gText: cleanTts,
      };
      await speakPacketInternal(customPacket, seqId, cleanDisplay === kaPkt.displayText).finally(
        () => {
          if (playbackSeqRef.current === seqId) {
            setPlayingBlockId(null);
            setActivePlayingLabel(null);
          }
        },
      );
    },
    [packets, speakPacketInternal, stopPlayback],
  );

  const handleToggleUzbekTajik = useCallback(() => {
    setUzbekTajikEnabled((prev) => {
      const next = !prev;
      setStatusNotice(
        next
          ? '🇹🇯 우즈벡어(G35) 슬롯 타지키스탄어 대조 ON (우즈벡어 100% 보존)'
          : '🇺🇿 우즈벡어(G35) 기본 모드 복귀 (타지키스탄어 OFF)',
      );
      if (next && !currentBundle.tajikCompanionText?.trim() && currentBundle.sourceInput.trim()) {
        setIsLoadingTajikCompanion(true);
        void translateSingleLanguageResilient(currentBundle.sourceInput, 'auto', 'tg')
          .then((tgText) => {
            const cleanTg = tgText.trim();
            if (cleanTg) {
              setCurrentBundle((prevBundle) =>
                prevBundle.id === currentBundle.id
                  ? { ...prevBundle, tajikCompanionText: cleanTg }
                  : prevBundle,
              );
            }
          })
          .finally(() => {
            setIsLoadingTajikCompanion(false);
          });
      }
      return next;
    });
  }, [currentBundle.id, currentBundle.sourceInput, currentBundle.tajikCompanionText]);

  const handleSpeakTajikCompanion = useCallback(
    async (tajikText: string) => {
      const cleanTg = tajikText.trim();
      if (!cleanTg) return;
      const tg = buildTajikUzIpaPacket(cleanTg);
      const voice =
        genders.B24 === 'secondary' ? 'uz-UZ-SardorNeural' : 'uz-UZ-MadinaNeural';
      const rate = Math.min(
        1.0,
        Math.max(0.75, Number((0.94 * (1 + rateOffsetPercent / 100)).toFixed(2))),
      );
      setSelectedBlockId('B24');
      stopPlayback();
      const seqId = playbackSeqRef.current;
      setPlayingBlockId('B24');
      setActivePlayingLabel('🇹🇯 타지키스탄어 (우즈벡 슬롯 대조)');
      try {
        await playStreamingTtsWithA35Guard({
          blockId: 'TAJIK_COMPANION',
          blockNameKo: '타지키스탄어 (Тоҷикӣ)',
          voice,
          fallbackLang: 'uz-UZ',
          playbackRate: rate,
          useSharpCrispEq: false,
          edgeEnabled,
          workerUrl,
          primaryText: tg.edgeTtsInputText,
          safeFallbackText: tg.safeFallbackP2gText,
          displayText: tg.displayText,
          seqId,
          getCurrentSeqId: () => playbackSeqRef.current,
          fetchEntry: getOrFetchEdgeEntry,
          playUrl: playAudioUrl,
          onStatusNotice: setStatusNotice,
          onToast: showBottomToast,
        });
      } finally {
        if (playbackSeqRef.current === seqId) {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        }
      }
    },
    [
      edgeEnabled,
      genders.B24,
      getOrFetchEdgeEntry,
      playAudioUrl,
      rateOffsetPercent,
      showBottomToast,
      stopPlayback,
      workerUrl,
    ],
  );

  const handleCompareUzbekVsTajik = useCallback(
    async (tajikText: string) => {
      const uzbekPkt = packets.B24;
      const cleanTg = tajikText.trim();
      if (!uzbekPkt || !cleanTg) return;
      const tg = buildTajikUzIpaPacket(cleanTg);
      const tajikVoice =
        genders.B24 === 'secondary' ? 'uz-UZ-SardorNeural' : 'uz-UZ-MadinaNeural';
      const tajikRate = Math.min(
        1.0,
        Math.max(0.75, Number((0.94 * (1 + rateOffsetPercent / 100)).toFixed(2))),
      );
      setSelectedBlockId('B24');
      stopPlayback();
      const seqId = playbackSeqRef.current;
      try {
        setStatusNotice('⚖️ 귀비교 1/2: G35 우즈벡어 (Ўзбек тили) 재생 중...');
        await speakPacketInternal(uzbekPkt, seqId, false);
        if (playbackSeqRef.current !== seqId) return;
        await new Promise<void>((resolve) => window.setTimeout(resolve, 450));
        if (playbackSeqRef.current !== seqId) return;
        setPlayingBlockId('B24');
        setActivePlayingLabel('🇹🇯 타지키스탄어 (우즈벡 슬롯 대조)');
        setStatusNotice(`⚖️ 귀비교 2/2: 🇹🇯 타지키스탄어 (Тоҷикӣ) 재생 중 (${tajikVoice})...`);
        await playStreamingTtsWithA35Guard({
          blockId: 'TAJIK_COMPANION',
          blockNameKo: '타지키스탄어 (Тоҷикӣ)',
          voice: tajikVoice,
          fallbackLang: 'uz-UZ',
          playbackRate: tajikRate,
          useSharpCrispEq: false,
          edgeEnabled,
          workerUrl,
          primaryText: tg.edgeTtsInputText,
          safeFallbackText: tg.safeFallbackP2gText,
          displayText: tg.displayText,
          seqId,
          getCurrentSeqId: () => playbackSeqRef.current,
          fetchEntry: getOrFetchEdgeEntry,
          playUrl: playAudioUrl,
          onStatusNotice: setStatusNotice,
          onToast: showBottomToast,
        });
      } finally {
        if (playbackSeqRef.current === seqId) {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        }
      }
    },
    [
      edgeEnabled,
      genders.B24,
      getOrFetchEdgeEntry,
      packets,
      playAudioUrl,
      rateOffsetPercent,
      showBottomToast,
      speakPacketInternal,
      stopPlayback,
      workerUrl,
    ],
  );

  const handleCompareDutchStandardVsDialect = useCallback(
    async (blockId: 'N38' | 'N39') => {
      const standardNlPkt = packets.N37;
      const dialectPkt = packets[blockId];
      if (!standardNlPkt || !dialectPkt) return;
      setSelectedBlockId(blockId);
      stopPlayback();
      const seqId = playbackSeqRef.current;
      try {
        setStatusNotice('⚖️ 귀비교 1/2: N37 네덜란드 표준어(ABN) 재생 중...');
        await speakPacketInternal(standardNlPkt, seqId, false);
        if (playbackSeqRef.current !== seqId) return;
        await new Promise<void>((resolve) => window.setTimeout(resolve, 450));
        if (playbackSeqRef.current !== seqId) return;
        setStatusNotice(
          `⚖️ 귀비교 2/2: ${blockId} ${dialectPkt.spec.nameKo} 재생 중 (${dialectPkt.voice})...`,
        );
        await speakPacketInternal(dialectPkt, seqId, true);
      } finally {
        if (playbackSeqRef.current === seqId) {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        }
      }
    },
    [packets, speakPacketInternal, stopPlayback],
  );

  const handlePlayAllFiltered = useCallback(() => {
    stopPlayback();
    const seqId = playbackSeqRef.current;
    const queue = MDS_BLOCKS.filter((b) => filterMode === 'all' || b.group === filterMode);

    void (async () => {
      for (let i = 0; i < queue.length; i++) {
        if (playbackSeqRef.current !== seqId) break;
        const spec = queue[i];
        const pkt = packets[spec.id];
        if (!pkt) continue;
        setSelectedBlockId(spec.id);
        await speakPacketInternal(pkt, seqId, i === 0);
        if (i < queue.length - 1 && playbackSeqRef.current === seqId && interBlockSilenceMs > 0) {
          setStatusNotice(`블록 간 무음 대기 ${(interBlockSilenceMs / 1000).toFixed(3)}s...`);
          await new Promise((r) => setTimeout(r, interBlockSilenceMs));
        }
      }
      if (playbackSeqRef.current === seqId) {
        setPlayingBlockId(null);
        setActivePlayingLabel(null);
        setStatusNotice(`순차 재생 완료 (${queue.length}블록)`);
      }
    })();
  }, [filterMode, interBlockSilenceMs, packets, speakPacketInternal, stopPlayback]);

  const handlePlayAuxiliaryText = useCallback(
    (
      label: string,
      text: string,
      voice: string,
      _fallbackLang: string,
      rate: number,
      useSharpCrispEq = false,
    ) => {
      stopPlayback();
      const seqId = playbackSeqRef.current;
      const adjustedRate = Math.min(
        1.0,
        Math.max(0.75, Number((rate * (1 + rateOffsetPercent / 100)).toFixed(2))),
      );
      setActivePlayingLabel(label);

      void (async () => {
        const abortCtrl = beginTrackedFetchAbortController();
        try {
          await playZeroFallbackEdgeTts({
            text,
            voice,
            workerUrl,
            playbackRate: adjustedRate,
            preservesPitch: true,
            signal: abortCtrl.signal,
            onChunkProgress: (cur, tot) => {
              if (playbackSeqRef.current !== seqId) {
                abortCtrl.abort();
                return;
              }
              setStatusNotice(
                tot > 1
                  ? `${label} Edge TTS (${cur}/${tot}청크 · ${adjustedRate.toFixed(2)}x${
                      useSharpCrispEq ? ' · ⚡ EQ' : ''
                    })`
                  : `${label} Edge TTS 재생 중 (${adjustedRate.toFixed(2)}x${
                      useSharpCrispEq ? ' · ⚡ EQ' : ''
                    })`,
              );
            },
            onStatusNotice: setStatusNotice,
            customPlayUrl: async (objectUrl) => {
              if (playbackSeqRef.current !== seqId) {
                abortCtrl.abort();
                return;
              }
              await playAudioUrl(objectUrl, adjustedRate, seqId, useSharpCrispEq);
            },
          });
        } catch (err) {
          if (
            playbackSeqRef.current !== seqId ||
            (err instanceof Error && err.name === 'AbortError')
          ) {
            return;
          }
          if (err instanceof Error && err.name === 'ScriptMismatchError') {
            setStatusNotice(SCRIPT_MISMATCH_ERROR_MESSAGE);
            showBottomToast(SCRIPT_MISMATCH_ERROR_MESSAGE);
            return;
          }
          const msg = err instanceof Error ? err.message : String(err);
          const failNote = `${label} Edge TTS 일시 오류(${msg})`;
          setStatusNotice(failNote);
          showBottomToast(failNote);
        }
      })().finally(() => {
        if (playbackSeqRef.current === seqId) {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        }
      });
    },
    [
      workerUrl,
      playAudioUrl,
      rateOffsetPercent,
      showBottomToast,
      stopPlayback,
    ],
  );

  const handleTranslateSubmit = useCallback(async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setIsTranslating(true);
    setStatusNotice('⚡ 모든 언어 자동 번역 (sl=auto) · 27개 기준언어 초고속 병렬 번역 시작...');
    try {
      const result = await translateAll25Blocks(trimmed, {
        onPartialBundle: (partialBundle, completedCount) => {
          setCurrentBundle(partialBundle);
          setStatusNotice(
            `⚡ 49블록 실시간 스트리밍 번역 중 (${completedCount}/49블록 완료 · sl=auto · 로컬 방언 P2G 즉시 반영)`,
          );
        },
      });
      const translated = result.bundle;
      setCurrentBundle(translated);
      const newPackets = buildAllPackets(
        translated,
        genders,
        rateOffsetPercent,
        spbClassicShchEnabled,
        latinMode,
        spbEraMode,
        spbEkanyeEnabled,
        spbCompilerOptions,
        n38Flags,
        n39Flags,
        expandedDialectFlags.B02,
        expandedDialectFlags.B04,
        expandedDialectFlags.FY,
      );
      const preview = newPackets[selectedBlockId]?.displayText ?? translated.englishUsText;
      pushReviewHistory(translated, selectedBlockId, preview);
      if (result.allNetworkFailed) {
        setStatusNotice('⚠️ 네트워크 일시 지연 — 안전 백업 텍스트로 49블록을 유지했습니다.');
        showBottomToast('⚠️ 네트워크 연결을 확인한 뒤 다시 번역해 주세요.');
      } else {
        setStatusNotice(
          '🌐 모든 언어 자동 번역 (sl=auto) · 49블록 빈칸 0% 완주 완료',
        );
      }
    } catch {
      setStatusNotice(SCRIPT_MISMATCH_ERROR_MESSAGE);
      showBottomToast(SCRIPT_MISMATCH_ERROR_MESSAGE);
    } finally {
      setIsTranslating(false);
    }
  }, [
    expandedDialectFlags.B02,
    expandedDialectFlags.B04,
    expandedDialectFlags.FY,
    genders,
    inputText,
    latinMode,
    n38Flags,
    n39Flags,
    pushReviewHistory,
    rateOffsetPercent,
    selectedBlockId,
    showBottomToast,
    spbClassicShchEnabled,
    spbCompilerOptions,
    spbEkanyeEnabled,
    spbEraMode,
  ]);

  const handleSpeakWithFiveLayerDsp = useCallback(
    async (
      blockId: string,
      ttsText: string,
      voiceId: string,
      rate = 1.0,
      label?: string,
    ) => {
      const cleanText = ttsText.trim();
      if (!cleanText) return;
      stopPlayback();
      const resolvedId = normalizeLegacyBlockId(blockId);
      const activePomorEngine =
        resolvedId === 'N43' ? resolvePomorEngine(expandedDialectFlags.N43) : undefined;
      const effectiveRate = Math.min(
        1.12,
        Math.max(0.9, Number((rate * (1 + rateOffsetPercent / 100)).toFixed(2))),
      );
      setPlayingBlockId(resolvedId);
      setActivePlayingLabel(label ? `🔊 ${label} (7-Stage DSP)` : `🔊 ${resolvedId} (7-Stage DSP)`);
      try {
        await speakWithFiveLayerDspPipeline({
          text: cleanText,
          voice: voiceId,
          blockId: resolvedId,
          rateMultiplier: effectiveRate,
          workerUrl,
          pomorEngine: activePomorEngine,
          onStatusNotice: (msg) => setStatusNotice(msg),
        });
      } finally {
        setPlayingBlockId(null);
        setActivePlayingLabel(null);
      }
    },
    [expandedDialectFlags.N43, rateOffsetPercent, stopPlayback, workerUrl],
  );

  const handleTranslateAndSpeakLive = useCallback(
    async (transcript: string, targetBlockId: string) => {
      const cleanTranscript = transcript.trim();
      if (!cleanTranscript) return;
      const resolvedTargetId = normalizeLegacyBlockId(targetBlockId);
      setIsTranslating(true);
      setSelectedBlockId(resolvedTargetId);
      setInputText(cleanTranscript);
      setStatusNotice(`"${cleanTranscript}" → 49블록 실시간 병렬 번역 중...`);
      try {
        const result = await translateAll25Blocks(cleanTranscript);
        if (result.allNetworkFailed) {
          setStatusNotice(SCRIPT_MISMATCH_ERROR_MESSAGE);
          showBottomToast(SCRIPT_MISMATCH_ERROR_MESSAGE);
          return;
        }
        const translated = result.bundle;
        setCurrentBundle(translated);
        const newPackets = buildAllPackets(
          translated,
          genders,
          rateOffsetPercent,
          spbClassicShchEnabled,
          latinMode,
          spbEraMode,
          spbEkanyeEnabled,
          spbCompilerOptions,
          n38Flags,
          n39Flags,
          expandedDialectFlags.B02,
          expandedDialectFlags.B04,
          expandedDialectFlags.FY,
          expandedDialectFlags.N43,
        );
        const targetPkt = newPackets[resolvedTargetId];
        if (
          !targetPkt ||
          !targetPkt.displayText.trim() ||
          isScriptMismatchForVoice(targetPkt.voice, targetPkt.displayText) ||
          isScriptMismatchForVoice(targetPkt.voice, targetPkt.edgeTtsInputText)
        ) {
          setStatusNotice(SCRIPT_MISMATCH_ERROR_MESSAGE);
          showBottomToast(SCRIPT_MISMATCH_ERROR_MESSAGE);
          return;
        }

        const activePomorEngine =
          resolvedTargetId === 'N43' ? resolvePomorEngine(expandedDialectFlags.N43) : undefined;
        const voiceShort = targetPkt.voice.replace(/Neural$/i, '');
        const engineBadge =
          resolvedTargetId === 'N43'
            ? `${activePomorEngine === 'bg' ? '🇧🇬 bg-BG' : activePomorEngine === 'uk' ? '🇺🇦 uk-UA' : '🇷🇺 ru-RU'} · ${voiceShort} · 7-Stage DSP`
            : `${voiceShort} · 7-Stage DSP`;

        setLiveHistory((prev) => [
          {
            id: `live_${Date.now()}`,
            timestampMs: Date.now(),
            transcript: cleanTranscript,
            targetBlockId: resolvedTargetId,
            translatedDisplay: targetPkt.displayText,
            respellText: targetPkt.edgeTtsInputText,
            voiceId: targetPkt.voice,
            engineBadge,
            playbackRate: targetPkt.playbackRate,
          },
          ...prev.slice(0, 29),
        ]);
        pushReviewHistory(translated, resolvedTargetId, targetPkt.displayText);

        stopPlayback();
        setPlayingBlockId(resolvedTargetId);
        setActivePlayingLabel(
          `🔊 ${targetPkt.spec.gridSlot} ${targetPkt.spec.nameKo} (Dry DSP)`,
        );
        await speakWithFiveLayerDspPipeline({
          text: targetPkt.edgeTtsInputText,
          voice: targetPkt.voice,
          blockId: resolvedTargetId,
          rateMultiplier: targetPkt.playbackRate,
          workerUrl,
          pomorEngine: activePomorEngine,
          onStatusNotice: (msg) => setStatusNotice(`${targetPkt.spec.gridSlot} · ${msg}`),
        }).finally(() => {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        });
      } catch {
        setStatusNotice(SCRIPT_MISMATCH_ERROR_MESSAGE);
        showBottomToast(SCRIPT_MISMATCH_ERROR_MESSAGE);
      } finally {
        setIsTranslating(false);
      }
    },
    [
      expandedDialectFlags.B02,
      expandedDialectFlags.B04,
      expandedDialectFlags.FY,
      expandedDialectFlags.N43,
      genders,
      latinMode,
      n38Flags,
      n39Flags,
      pushReviewHistory,
      rateOffsetPercent,
      showBottomToast,
      spbClassicShchEnabled,
      spbCompilerOptions,
      spbEkanyeEnabled,
      spbEraMode,
      stopPlayback,
      workerUrl,
    ],
  );

  const handleToggleGender = useCallback(
    (blockId: string) => {
      const spec = getBlockSpec(blockId);
      if (spec.genderLocked === 'female') {
        setStatusNotice(
          `${spec.gridSlot} ${spec.nameKo}는 여성 화자(${spec.primaryVoice} ♀)로 고정되어 있습니다.`,
        );
        return;
      }
      if (
        blockId === 'B07' ||
        blockId === 'N38' ||
        blockId === 'N39' ||
        isExpandedDialectEngineId(blockId)
      ) {
        // 성별 전환 시 진행 중이던 오디오·AbortController를 즉시 중단해 전환 직후 남성/여성 재생 보장
        stopPlayback();
      }
      setGenders((prev) => {
        const nextSlot: GenderSlot = prev[blockId] === 'primary' ? 'secondary' : 'primary';
        if (blockId === 'B07') {
          const voiceMeta = resolveB07EdgeVoice(nextSlot === 'secondary' ? 'male' : 'female');
          setStatusNotice(`G09 화자 전환: ${voiceMeta.badgeLabel} (${voiceMeta.voiceId})`);
        } else if (blockId === 'N38' || blockId === 'N39') {
          const nextVoice = nextSlot === 'primary' ? spec.primaryVoice : spec.secondaryVoice;
          const nextSymbol = nextSlot === 'primary' ? spec.primarySymbol : spec.secondarySymbol;
          setStatusNotice(`${spec.gridSlot} 화자 전환: ${nextSymbol} (${nextVoice})`);
        }
        return {
          ...prev,
          [blockId]: nextSlot,
        };
      });
    },
    [stopPlayback],
  );

  const handleToggleBatchGender = useCallback(() => {
    stopPlayback();
    const nextSlot: GenderSlot = isBatchSecondary ? 'primary' : 'secondary';
    const nextMap: Record<string, GenderSlot> = {};
    for (const b of MDS_BLOCKS) {
      nextMap[b.id] = b.genderLocked === 'female' ? 'primary' : nextSlot;
    }
    setGenders(nextMap);
    setStatusNotice(
      nextSlot === 'primary'
        ? '전 49블록 1순위 화자로 일괄 전환 (N48 ♀ 고정 유지)'
        : '전 49블록 2순위 화자로 일괄 전환 (N48 ♀ 고정 유지)',
    );
  }, [isBatchSecondary, stopPlayback]);

  const handleToggleLatinMode = useCallback(() => {
    setLatinMode((prev) => {
      const next: LatinPronunciationMode = prev === 'classical' ? 'ecclesiastical' : 'classical';
      setStatusNotice(
        next === 'classical'
          ? 'G27 라틴어: 고전 라틴어(Classical Restored) P2G 모드'
          : 'G27 라틴어: 교회 라틴어(Ecclesiastical) P2G 모드',
      );
      return next;
    });
  }, []);

  const handleChangeSpbCompilerOptions = useCallback((next: SpbCompilerOptions) => {
    const era = next.eraMode ?? 'era_2026';
    const boost = next.ekanyeBoostLevel ?? 'enhanced';
    setActiveB07EraModeForCache(era);
    setActiveB07BoostLevelForCache(boost);
    setSpbCompilerOptions(next);
    setSpbEkanyeEnabled(next.enableEkanye);
    setSpbClassicShchEnabled(next.enableShchAffricate);
    setSpbEraMode(era === 'era_2026' ? 'modernSpb' : 'classic1920');
    const eraLabel = SPB_ERA_META[era].shortLabel;
    const boostLabel =
      boost === 'spb_alive_2_ice'
        ? `❄️ 살아숨쉰2 (Е→ЬЭЭ/ЬЭ · Я→ЬЙЭЭ/ЬЙЭ · 모음뒤·어두ЙЭ · 🧊발트 귀족 О 보존 ${
            (next.enableIceOkanyeBoost ?? true) ? 'ON' : 'OFF'
          })`
        : boost === 'living_spb_hyper_max'
          ? '🔥 살아숨쉰1 초극강모드 (0.96x · 80~110자 호흡 병합 · О잠금)'
          : boost === 'aristocrat_soft_e'
            ? '모든 ьэ 귀족극강 👑 (0.98x · О잠금)'
            : boost === 'ultra_classic'
              ? `극강 (1920s Ultra · 연음 ь 복원 · 🧊외래어 О 보존 ${
                  (next.enableUltraLoanwordOkanye ?? true) && next.enableHardForeignE ? 'ON' : 'OFF'
                })`
              : boost === 'enhanced'
                ? '강화 ★ (핵심 에까니예 · 0.97x · О잠금)'
                : '표준 (0.98x · О잠금)';
    setStatusNotice(
      `G09 상트페테르부르크 ${APP_VERSION}: ${eraLabel} · 에까니예 ${
        next.enableEkanye ? boostLabel : 'OFF'
      } · чн ${next.enableChnPreservation ? 'ON' : 'OFF'} · щ→шч ${
        next.enableShchAffricate ? 'ON' : 'OFF'
      }`,
    );
  }, []);

  const handleToggleSpbClassicShch = useCallback(() => {
    setSpbClassicShchEnabled((prev) => {
      const next = !prev;
      setSpbCompilerOptions((opt) => ({ ...opt, enableShchAffricate: next }));
      setStatusNotice(
        next
          ? `B07 상트페테르부르크 ${APP_VERSION}: щ→шч 경구개 파찰음 ON`
          : `B07 상트페테르부르크 ${APP_VERSION}: щ→шч OFF (현대 장마찰음)`,
      );
      return next;
    });
  }, []);

  const handleToggleSpbEraMode = useCallback(() => {
    setSpbEraMode((prev) => {
      const next: SpbEraMode = prev === 'classic1920' ? 'modernSpb' : 'classic1920';
      const isClassic = next === 'classic1920';
      const nextEra = isClassic ? 'era_1920' : 'era_2026';
      setActiveB07EraModeForCache(nextEra);
      setSpbCompilerOptions((opt) => ({
        ...opt,
        eraMode: nextEra,
        enableArchaicLexicon: false,
        enableClassicalChto: isClassic,
      }));
      setStatusNotice(
        isClassic
          ? 'B07 상트페테르부르크: 🕰️ 1920근대체 ON (페트로그라드 근대어 · что[ч\'то])'
          : 'B07 상트페테르부르크: 🏙️ 2026현대체 ON (23세 ♀ 원음 · 0.98x)',
      );
      return next;
    });
  }, []);

  const handleToggleSpbEkanye = useCallback(() => {
    setSpbEkanyeEnabled((prev) => {
      const next = !prev;
      setSpbCompilerOptions((opt) => ({ ...opt, enableEkanye: next }));
      setStatusNotice(
        next
          ? 'B07 상트페테르부르크: 정통 에까니예(제1강세전) ON · 23세 ♀ 원음'
          : 'B07 상트페테르부르크: 정통 에까니예 OFF (안전 ч-н/шч 유지)',
      );
      return next;
    });
  }, []);

  const handleCycleCatchphrase = useCallback(() => {
    const idx = CATCHPHRASE_BANK.findIndex((c) => c.id === currentBundle.id);
    const next = CATCHPHRASE_BANK[(idx + 1) % CATCHPHRASE_BANK.length];
    setCurrentBundle(next);
    setInputText(next.sourceInput);
    setStatusNotice(`예문 전환: ${next.titleKo}`);
  }, [currentBundle.id]);

  const handleSelectCatchphrase = useCallback((bundle: MultilingualSentenceBundle) => {
    setCurrentBundle(bundle);
    setInputText(bundle.sourceInput);
    setStatusNotice(`예문 선택: ${bundle.titleKo}`);
  }, []);

  const handleAddFavoriteWord = useCallback(
    (payload: {
      blockId: string;
      word: string;
      meaning: string;
      posLabel: string;
      posPastelHex: string;
      edgeTtsText: string;
      voice: string;
      playbackRate: number;
    }) => {
      setFavoriteWords((prev) => {
        const exists = prev.some(
          (f) => f.blockId === payload.blockId && f.word === payload.word,
        );
        if (exists) return prev;
        return [
          {
            id: `fav_${Date.now()}_${payload.blockId}`,
            createdAtMs: Date.now(),
            ...payload,
          },
          ...prev,
        ];
      });
      setStatusNotice(`★ "${payload.word}" 단어장 추가 완료`);
    },
    [],
  );

  const handleClearCache = useCallback(() => {
    audioCacheRef.current.clear();
    setCacheVersion((v) => v + 1);
    setStatusNotice('로컬 MP3 오디오 캐시 비움');
  }, []);

  const handleCopyAll25Blocks = useCallback(() => {
    const formatted = formatAll25BlocksForClipboard({
      sourceKo: currentBundle.koreanText,
      sourceEn: currentBundle.englishUsText,
      sourceZh: currentBundle.chineseSimplifiedText,
      blocks: MDS_BLOCKS.map((spec) => {
        const pkt = packets[spec.id];
        return {
          id: spec.gridSlot,
          titleKo: `${spec.nameKo} (${spec.nativeSubtitle})`,
          displayText: pkt?.displayText ?? currentBundle.rawBlockTexts[spec.id] ?? '',
          ipaText: pkt?.ipaText ?? '',
        };
      }),
    });

    void copyTextToClipboardSafe(formatted).then((ok) => {
      if (ok) {
        setCopiedAllBlocks(true);
        setStatusNotice('✅ 49블록 전체 번역본 및 IPA 클립보드 복사 완료!');
        showBottomToast('✅ 49블록 복사 완료!');
        if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => {
          setCopiedAllBlocks(false);
          copyTimerRef.current = null;
        }, 2200);
      } else {
        setStatusNotice('클립보드 복사 실패 — 브라우저 권한을 확인하세요.');
        showBottomToast('클립보드 복사에 실패했습니다.');
      }
    });
  }, [currentBundle, packets, showBottomToast]);

  const handleCopyCompact28Lines = useCallback(() => {
    const compact = formatCompact28LinesForClipboard({
      sourceKo: currentBundle.koreanText,
      sourceEn: currentBundle.englishUsText,
      sourceZh: currentBundle.chineseSimplifiedText,
      blocks: MDS_BLOCKS.map((spec) => {
        const pkt = packets[spec.id];
        return {
          displayText: pkt?.displayText ?? currentBundle.rawBlockTexts[spec.id] ?? '',
        };
      }),
    });

    void copyTextToClipboardSafe(compact).then((ok) => {
      if (ok) {
        setCopiedCompact28(true);
        setStatusNotice('✅ 간략 52줄 복사 완료! (한·영·중 3줄 + 49개 원문)');
        showBottomToast('✅ 간략 52줄 복사 완료!');
        if (compactCopyTimerRef.current) window.clearTimeout(compactCopyTimerRef.current);
        compactCopyTimerRef.current = window.setTimeout(() => {
          setCopiedCompact28(false);
          compactCopyTimerRef.current = null;
        }, 2200);
      } else {
        setStatusNotice('클립보드 복사 실패 — 브라우저 권한을 확인하세요.');
        showBottomToast('클립보드 복사에 실패했습니다.');
      }
    });
  }, [currentBundle, packets, showBottomToast]);

  const convertChunkForBlockP2g = useCallback(
    (blockId: string, chunkDisplay: string): { primary: string; safeFallback?: string } =>
      convertTextForBlockP2g(blockId, chunkDisplay, {
        spbEraMode,
        spbClassicShchEnabled,
        spbEkanyeEnabled,
        spbCompilerOptions,
        latinMode,
        n38Flags,
        n39Flags,
        b02Flags: expandedDialectFlags.B02,
        b04Flags: expandedDialectFlags.B04,
        fyFlags: expandedDialectFlags.FY,
        isSnippet: true,
      }),
    [
      expandedDialectFlags.B02,
      expandedDialectFlags.B04,
      expandedDialectFlags.FY,
      latinMode,
      n38Flags,
      n39Flags,
      spbClassicShchEnabled,
      spbCompilerOptions,
      spbEkanyeEnabled,
      spbEraMode,
    ],
  );

  const handleStartChunkShadowing = useCallback(
    (blockId: string, chunks: SemanticChunk[]) => {
      const pkt = packets[blockId];
      if (!pkt || chunks.length === 0) return;
      setSelectedBlockId(blockId);
      setPlayingBlockId(blockId);
      setActivePlayingLabel(`🎙️ ${pkt.spec.gridSlot} 구절 섀도잉`);

      void runChunkAutoShadowing({
        block: pkt.spec,
        voiceId: pkt.voice,
        playbackRate: pkt.playbackRate,
        edgeEnabled,
        chunks,
        echoSilenceMs,
        convertChunkToP2g: (chunkDisplay) => convertChunkForBlockP2g(blockId, chunkDisplay),
        getOrFetchEdgeEntry: (text, voice, trackAbort) =>
          getOrFetchEdgeEntry(text, voice, trackAbort, blockId),
        onHighlightChunk: setActiveShadowChunk,
        onProgress: (p) => {
          setTrainingProgress(p);
          if (!p.active) {
            setPlayingBlockId(null);
            setActivePlayingLabel(null);
          }
        },
        onNotice: setStatusNotice,
        onErrorToast: showBottomToast,
      });
    },
    [
      convertChunkForBlockP2g,
      echoSilenceMs,
      edgeEnabled,
      getOrFetchEdgeEntry,
      packets,
      showBottomToast,
    ],
  );

  const handleStart3StepCycle = useCallback(
    (
      blockId: string,
      b07Override?: { p2gText?: string; displayText?: string; voiceId?: string },
    ) => {
      const pkt = packets[blockId];
      if (!pkt) return;
      const pomorCycleEngine =
        blockId === 'N43' ? resolvePomorEngine(expandedDialectFlags.N43) : null;
      const resolvedVoiceId =
        blockId === 'B07'
          ? resolveB07EdgeVoice(
              b07Override?.voiceId
                ? b07Override.voiceId.toLowerCase().includes('dmitr')
                  ? 'male'
                  : 'female'
                : genders.B07 === 'secondary'
                  ? 'male'
                  : 'female',
            ).voiceId
          : pomorCycleEngine === 'bg'
            ? genders.N43 === 'secondary'
              ? POMOR_BG_KALINA_VOICE
              : POMOR_BG_BORISLAV_VOICE
            : pomorCycleEngine === 'uk'
              ? genders.N43 === 'secondary'
                ? POMOR_UK_POLINA_VOICE
                : POMOR_UK_OSTAP_VOICE
              : pkt.voice;
      const resolvedNormalRate =
        pomorCycleEngine === 'bg' || pomorCycleEngine === 'uk'
          ? Math.min(1.15, Math.max(0.75, Number((0.95 * (1 + rateOffsetPercent / 100)).toFixed(2))))
          : pkt.playbackRate;
      const allowTextOverride =
        blockId === 'B07' ||
        blockId === 'N38' ||
        blockId === 'N39' ||
        isExpandedDialectEngineId(blockId);
      const isPomorSynthCycle =
        blockId === 'N43' && Boolean(expandedDialectFlags.N43?.pomorSynthEnabled);
      const pomorFallbackCompiled =
        blockId === 'N43' && !b07Override?.p2gText?.trim()
          ? compileExpandedDialectInteractive(
              'N43',
              currentBundle.rawBlockTexts.B06 ??
                currentBundle.rawBlockTexts.N43 ??
                pkt.displayText,
              expandedDialectFlags.N43,
            )
          : null;
      const resolvedP2gText =
        allowTextOverride && b07Override?.p2gText?.trim()
          ? b07Override.p2gText.trim()
          : pomorFallbackCompiled?.speechText || pkt.edgeTtsInputText;
      const resolvedDisplayText =
        allowTextOverride && b07Override?.displayText?.trim()
          ? b07Override.displayText.trim()
          : pomorFallbackCompiled?.displayText || pkt.displayText;
      const pomorCycleTier = derivePomorTierFromFlags(expandedDialectFlags.N43);

      if (isPomorSynthCycle) {
        unlockPomorAudioContext();
      }
      setSelectedBlockId(blockId);
      setActiveShadowChunk(null);
      setPlayingBlockId(blockId);
      setActivePlayingLabel(
        isPomorSynthCycle
          ? pomorCycleEngine === 'bg'
            ? `🧠 N42 불가리아 bg-BG 3단 체화 (🎛️ 신떼사이즈)`
            : pomorCycleEngine === 'uk'
              ? `🧠 N42 우크라이나 uk-UA 3단 체화 (🎛️ 신떼사이즈)`
              : `🧠 N42 포모르 3단 체화 (🎛️ 신떼사이즈)`
          : pomorCycleEngine === 'bg'
            ? `🧠 N42 불가리아 bg-BG 3단 체화`
            : `🧠 ${pkt.spec.gridSlot} 3단 체화`,
      );

      void runPolyglot3StepCycle({
        koreanText: currentBundle.koreanText,
        block: pkt.spec,
        voiceId: resolvedVoiceId,
        normalPlaybackRate: resolvedNormalRate,
        displayText: resolvedDisplayText,
        p2gText: resolvedP2gText,
        safeFallbackP2gText:
          blockId === 'B07'
            ? buildSpbSafeFallbackP2gText(resolvedP2gText)
            : pkt.safeFallbackP2gText,
        echoSilenceMs,
        edgeEnabled,
        customSpeakTarget:
          isPomorSynthCycle && pomorCycleEngine
            ? (text, rateMultiplier) =>
                speakPomorSynthesisAsync(
                  text,
                  pomorCycleTier,
                  rateMultiplier * (1 + rateOffsetPercent / 100),
                  {
                    engine: pomorCycleEngine,
                    pureOkanye: pomorCycleEngine === 'uk',
                    useFemale: genders.N43 === 'secondary',
                    workerUrl,
                    onStatusNotice: (msg) => {
                      setStatusNotice(msg);
                      showBottomToast(msg);
                    },
                  },
                )
            : undefined,
        getOrFetchEdgeEntry: (text, voice, trackAbort) =>
          getOrFetchEdgeEntry(
            text,
            voice,
            trackAbort,
            voice === resolvedVoiceId ? blockId : undefined,
          ),
        onProgress: (p) => {
          setTrainingProgress(p);
          if (!p.active) {
            setPlayingBlockId(null);
            setActivePlayingLabel(null);
          }
        },
        onNotice: setStatusNotice,
        onErrorToast: showBottomToast,
      });
    },
    [
      currentBundle.koreanText,
      currentBundle.rawBlockTexts.B06,
      currentBundle.rawBlockTexts.N43,
      echoSilenceMs,
      edgeEnabled,
      expandedDialectFlags.N43,
      genders.B07,
      genders.N43,
      getOrFetchEdgeEntry,
      packets,
      rateOffsetPercent,
      showBottomToast,
      workerUrl,
    ],
  );

  const handleExportMasterAudio = useCallback(
    async (blockIds: string[], format: 'mp3' | 'wav', cycle3StepFormat = false) => {
      const orderedIds = MDS_BLOCKS.map((b) => b.id).filter((id) => blockIds.includes(id));
      if (orderedIds.length === 0) return;

      setIsExporting(true);
      try {
        if (cycle3StepFormat) {
          setExportProgressText('한국어 의미 트랙 합성 중...');
          const koEntry = await getOrFetchEdgeEntry(
            currentBundle.koreanText,
            AUX_VOICES.koPrimary,
          );
          const pairs: PolyglotCycleAudioTrackPair[] = [];
          for (let i = 0; i < orderedIds.length; i++) {
            const id = orderedIds[i];
            const pkt = packets[id];
            if (!pkt) continue;
            setExportProgressText(`3단 체화 ${i + 1}/${orderedIds.length} (${id} 합성 중...)`);
            const targetEntry = await getOrFetchEdgeEntry(
              pkt.edgeTtsInputText,
              pkt.voice,
              false,
              pkt.spec.id,
            );
            pairs.push({ koBytes: koEntry.bytes, targetBytes: targetEntry.bytes });
          }

          if (pairs.length === 0) throw new Error('병합할 오디오 트랙이 없습니다.');
          setExportProgressText(`3단 체화 ${format.toUpperCase()} 병합 중...`);

          const blob =
            format === 'mp3'
              ? build3StepCycleMasterMp3Blob(pairs, echoSilenceMs, interBlockSilenceMs)
              : await build3StepCycleMasterWavBlob(pairs, echoSilenceMs, interBlockSilenceMs);

          const filename = `MDSMEDICINE_${APP_VERSION}_3step_cycle_${orderedIds.length}blocks.${format}`;
          triggerBlobDownload(blob, filename);
          setStatusNotice(
            `🧠 3단 체화 ${format.toUpperCase()} 내보내기 완료 (${(blob.size / 1024).toFixed(1)} KB)`,
          );
          return;
        }

        const tracks: Uint8Array[] = [];
        for (let i = 0; i < orderedIds.length; i++) {
          const id = orderedIds[i];
          const pkt = packets[id];
          if (!pkt) continue;
          setExportProgressText(`${i + 1}/${orderedIds.length} (${id} 합성 중...)`);
          const entry = await getOrFetchEdgeEntry(
            pkt.edgeTtsInputText,
            pkt.voice,
            false,
            pkt.spec.id,
          );
          tracks.push(entry.bytes);
        }

        if (tracks.length === 0) throw new Error('병합할 오디오 트랙이 없습니다.');
        setExportProgressText(`${format.toUpperCase()} 무음 병합 중...`);

        const blob =
          format === 'mp3'
            ? buildMergedMasterMp3Blob(tracks, interBlockSilenceMs)
            : await buildMergedMasterWavBlob(tracks, interBlockSilenceMs);

        const filename = `MDSMEDICINE_${APP_VERSION}_master_${orderedIds.length}blocks.${format}`;
        triggerBlobDownload(blob, filename);
        setStatusNotice(
          `마스터 ${format.toUpperCase()} 내보내기 완료 (${(blob.size / 1024).toFixed(1)} KB)`,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setStatusNotice(`마스터 내보내기 실패: ${msg}`);
      } finally {
        setIsExporting(false);
        setExportProgressText('');
      }
    },
    [currentBundle.koreanText, echoSilenceMs, getOrFetchEdgeEntry, interBlockSilenceMs, packets],
  );

  const activeBlockCount =
    filterMode === 'all'
      ? MDS_BLOCKS.length
      : MDS_BLOCKS.filter((b) => b.group === filterMode).length;

  return (
    <div className="mds-app-shell" data-theme={isDarkTheme ? 'dark' : 'light'}>
      <GlobalHeaderBar
        edgeEnabled={edgeEnabled}
        isBatchSecondary={isBatchSecondary}
        interBlockSilenceMs={interBlockSilenceMs}
        isDarkTheme={isDarkTheme}
        onToggleEdge={() => setEdgeEnabled((v) => !v)}
        onToggleBatchGender={handleToggleBatchGender}
        onOpenSpeedGapModal={() => setShowSpeedGapModal(true)}
        onToggleTheme={() => setIsDarkTheme((v) => !v)}
      />

      <div className="mds-workspace-frame">
        {/* Adaptive Left NavigationRail (>= 680px) */}
        <nav className="mds-nav-rail" aria-label="7개 메인 탭 네비게이션 레일">
          {MDS_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`mds-rail-item ${active ? 'active' : ''}`}
                style={active ? { backgroundColor: tab.activePastelHex } : undefined}
                onClick={() => handleChangeActiveTab(tab.id)}
              >
                <span className="mds-nav-icon" aria-hidden="true">
                  {tab.icon}
                </span>
                <span className="mds-nav-label">{tab.labelKo}</span>
              </button>
            );
          })}
        </nav>

        {/* Main Scrollable Content */}
        <main className="mds-main-content">
          {activeTab === 'language_engine' && (
            <HeroBanner
              activeBlockCount={activeBlockCount}
              edgeEnabled={edgeEnabled}
              cacheCount={cacheStats.count}
              activePlayingLabel={activePlayingLabel}
              statusNotice={statusNotice}
            />
          )}

          {activeTab === 'language_engine' && (
            <A35ErrorBoundary
              key="tab_language_engine"
              sectionTitle="49블록 언어 엔진 탭"
              onReset={stopPlayback}
            >
              <LanguageEngineTab
                inputText={inputText}
                isTranslating={isTranslating}
                currentBundle={currentBundle}
                packets={packets}
                genders={genders}
                selectedBlockId={selectedBlockId}
                playingBlockId={playingBlockId}
                filterMode={filterMode}
                showP2gDebug={showP2gDebug}
                latinMode={latinMode}
                spbEraMode={spbEraMode}
                spbClassicShchEnabled={spbClassicShchEnabled}
                spbEkanyeEnabled={spbEkanyeEnabled}
                spbCompilerOptions={spbCompilerOptions}
                n38Flags={n38Flags}
                n39Flags={n39Flags}
                allDialectCoachesCollapsed={allDialectCoachesCollapsed}
                expandedDialectFlags={expandedDialectFlags}
                uzbekTajikEnabled={uzbekTajikEnabled}
                isLoadingTajikCompanion={isLoadingTajikCompanion}
                interBlockSilenceMs={interBlockSilenceMs}
                echoSilenceMs={echoSilenceMs}
                trainingProgress={trainingProgress}
                cachedBlockIds={cacheStats.cachedBlocks}
                onInputChange={setInputText}
                onTranslateSubmit={() => void handleTranslateSubmit()}
                onSelectCatchphrase={handleSelectCatchphrase}
                onCycleCatchphrase={handleCycleCatchphrase}
                onToggleAllDialectCoachesCollapsed={handleToggleAllDialectCoachesCollapsed}
                onToggleUzbekTajik={handleToggleUzbekTajik}
                onSpeakTajikCompanion={handleSpeakTajikCompanion}
                onCompareUzbekVsTajik={handleCompareUzbekVsTajik}
                onChangeFilter={setFilterMode}
                onToggleP2gDebug={() => setShowP2gDebug((v) => !v)}
                onToggleLatinMode={handleToggleLatinMode}
                onToggleSpbEraMode={handleToggleSpbEraMode}
                onToggleSpbClassicShch={handleToggleSpbClassicShch}
                onToggleSpbEkanye={handleToggleSpbEkanye}
                onChangeSpbCompilerOptions={handleChangeSpbCompilerOptions}
                onChangeN38Flags={(next) => {
                  setN38Flags(next);
                  setStatusNotice('N38 림뷔르흐 방언 음운 매핑 실시간 반영 완료');
                }}
                onChangeN39Flags={(next) => {
                  setN39Flags(next);
                  setStatusNotice('N39 북홀란드 방언 음운 매핑 실시간 반영 완료');
                }}
                onChangeExpandedDialectFlags={handleChangeExpandedDialectFlags}
                onSpeakB07CustomText={handleSpeakB07CustomText}
                onCompareMoscowVsSpb={handleCompareMoscowVsSpb}
                onSpeakDutchCustomText={handleSpeakDutchCustomText}
                onCompareDutchStandardVsDialect={handleCompareDutchStandardVsDialect}
                onSpeakExpandedDialectText={handleSpeakExpandedDialectText}
                onCompareStandardVsExpandedDialect={handleCompareStandardVsExpandedDialect}
                onSpeakGeorgianCustomText={handleSpeakGeorgianCustomText}
                onSelectAndPlay={handleSelectAndPlay}
                onPlayPacket={handlePlayPacket}
                onStart3StepCycle={handleStart3StepCycle}
                onToggleGender={handleToggleGender}
                onPlayAllFiltered={handlePlayAllFiltered}
                onStopPlayback={stopPlayback}
                onOpenGrammarForBlock={(id) => {
                  stopPlayback();
                  setSelectedBlockId(id);
                  setActiveTab('grammar_viz');
                }}
                copiedAllBlocks={copiedAllBlocks}
                onCopyAll25Blocks={handleCopyAll25Blocks}
                copiedCompact28={copiedCompact28}
                onCopyCompact28Lines={handleCopyCompact28Lines}
              />
            </A35ErrorBoundary>
          )}

          {activeTab === 'live_voice' && (
            <A35ErrorBoundary
              key="tab_live_voice"
              sectionTitle="실시간 음성 코치 탭"
              onReset={stopPlayback}
            >
              <LiveVoiceTab
                selectedBlockId={selectedBlockId}
                currentBundle={currentBundle}
                packets={packets}
                liveHistory={liveHistory}
                isTranslating={isTranslating}
                isAnyPlaying={playingBlockId !== null}
                workerUrl={workerUrl}
                pomorEngine={resolvePomorEngine(expandedDialectFlags.N43)}
                onSelectTargetBlock={setSelectedBlockId}
                onTranslateAndSpeakLive={handleTranslateAndSpeakLive}
                onSpeakWithDsp={handleSpeakWithFiveLayerDsp}
                onStopPlayback={stopPlayback}
                onDeleteLiveHistory={(id) =>
                  setLiveHistory((prev) => prev.filter((item) => item.id !== id))
                }
                onClearLiveHistory={() => setLiveHistory([])}
              />
            </A35ErrorBoundary>
          )}

          {activeTab === 'grammar_viz' && (
            <A35ErrorBoundary
              key="tab_grammar_viz"
              sectionTitle="문법 시각화 탭"
              onReset={stopPlayback}
            >
              <GrammarVizTab
                selectedBlockId={selectedBlockId}
                currentBundle={currentBundle}
                packets={packets}
                genders={genders}
                spbEraMode={spbEraMode}
                spbClassicShchEnabled={spbClassicShchEnabled}
                spbEkanyeEnabled={spbEkanyeEnabled}
                latinMode={latinMode}
                echoSilenceMs={echoSilenceMs}
                trainingProgress={trainingProgress}
                activeShadowChunk={activeShadowChunk}
                onSelectBlock={setSelectedBlockId}
                onToggleLatinMode={handleToggleLatinMode}
                onCycleEchoSilence={handleCycleEchoSilence}
                onStartChunkShadowing={handleStartChunkShadowing}
                onStart3StepCycle={handleStart3StepCycle}
                onStopPolyglotTraining={stopPlayback}
                onPlayPacket={handlePlayPacket}
                onPlayAuxiliaryText={handlePlayAuxiliaryText}
                onAddFavoriteWord={handleAddFavoriteWord}
              />
            </A35ErrorBoundary>
          )}

          {activeTab === 'vocab_etymology' && (
            <A35ErrorBoundary
              key="tab_vocab_etymology"
              sectionTitle="어휘·어원 분석 탭"
              onReset={stopPlayback}
            >
              <VocabEtymologyScreen
                selectedBlockId={selectedBlockId}
                currentBundle={currentBundle}
                packets={packets}
                genders={genders}
                favoriteWords={favoriteWords}
                spbEraMode={spbEraMode}
                spbClassicShchEnabled={spbClassicShchEnabled}
                spbEkanyeEnabled={spbEkanyeEnabled}
                latinMode={latinMode}
                onSelectBlock={setSelectedBlockId}
                onPlayVocabWord={handlePlayAuxiliaryText}
                onAddFavoriteWord={handleAddFavoriteWord}
              />
            </A35ErrorBoundary>
          )}

          {activeTab === 'grammar_compare' && (
            <A35ErrorBoundary
              key="tab_grammar_compare"
              sectionTitle="문법·음운 비교 탭"
              onReset={stopPlayback}
            >
              <GrammarCompareTab
                packets={packets}
                playingBlockId={playingBlockId}
                latinMode={latinMode}
                onPlayPacket={handlePlayPacket}
              />
            </A35ErrorBoundary>
          )}

          {activeTab === 'review_history' && (
            <A35ErrorBoundary
              key="tab_review_history"
              sectionTitle="복습·기록·단어장 탭"
              onReset={stopPlayback}
            >
              <ReviewHistoryTab
                reviewHistory={reviewHistory}
                favoriteWords={favoriteWords}
                cachedKeyCount={cacheStats.count}
                onRestoreHistory={(entry, openGrammar) => {
                  stopPlayback();
                  const resolvedId = normalizeLegacyBlockId(entry.selectedBlockId);
                  setCurrentBundle(entry.bundle);
                  setInputText(entry.bundle.sourceInput);
                  setSelectedBlockId(resolvedId);
                  setActiveTab(openGrammar ? 'grammar_viz' : 'language_engine');
                }}
                onReplayHistory={(entry) => {
                  const resolvedId = normalizeLegacyBlockId(entry.selectedBlockId);
                  setCurrentBundle(entry.bundle);
                  setInputText(entry.bundle.sourceInput);
                  setSelectedBlockId(resolvedId);
                  const rebuilt = buildAllPackets(
                    entry.bundle,
                    genders,
                    rateOffsetPercent,
                    spbClassicShchEnabled,
                    latinMode,
                    spbEraMode,
                    spbEkanyeEnabled,
                    spbCompilerOptions,
                    n38Flags,
                    n39Flags,
                    expandedDialectFlags.B02,
                    expandedDialectFlags.B04,
                    expandedDialectFlags.FY,
                  );
                  const pkt = rebuilt[resolvedId];
                  if (pkt) {
                    stopPlayback();
                    const seqId = playbackSeqRef.current;
                    void speakPacketInternal(pkt, seqId, false).finally(() => {
                      if (playbackSeqRef.current === seqId) {
                        setPlayingBlockId(null);
                        setActivePlayingLabel(null);
                      }
                    });
                  }
                }}
                onDeleteHistory={(id) =>
                  setReviewHistory((prev) => prev.filter((item) => item.id !== id))
                }
                onPlayFavorite={(fav) => {
                  const resolvedFavId =
                    fav.blockId === 'KO' ? 'KO' : normalizeLegacyBlockId(fav.blockId);
                  const favSpec = resolvedFavId === 'KO' ? null : getBlockSpec(resolvedFavId);
                  handlePlayAuxiliaryText(
                    `즐겨찾기: ${fav.word}`,
                    fav.edgeTtsText,
                    fav.voice,
                    favSpec ? favSpec.fallbackLang : 'ko-KR',
                    fav.playbackRate,
                    Boolean(favSpec?.useSharpCrispEq),
                  );
                }}
                onDeleteFavorite={(id) =>
                  setFavoriteWords((prev) => prev.filter((f) => f.id !== id))
                }
              />
            </A35ErrorBoundary>
          )}

          {activeTab === 'edge_export' && (
            <A35ErrorBoundary
              key="tab_edge_export"
              sectionTitle="Edge TTS·마스터 내보내기 탭"
              onReset={stopPlayback}
            >
              <EdgeExportTab
                workerUrl={workerUrl}
                genders={genders}
                packets={packets}
                spbEraMode={spbEraMode}
                spbClassicShchEnabled={spbClassicShchEnabled}
                spbEkanyeEnabled={spbEkanyeEnabled}
                latinMode={latinMode}
                interBlockSilenceMs={interBlockSilenceMs}
                echoSilenceMs={echoSilenceMs}
                cacheCount={cacheStats.count}
                cacheTotalBytes={cacheStats.totalBytes}
                isExporting={isExporting}
                exportProgressText={exportProgressText}
                onSaveWorkerUrl={(url) => {
                  const normalized = saveWorkerUrl(url);
                  setWorkerUrl(normalized);
                  setStatusNotice(`워커 주소 저장됨: ${normalized}`);
                }}
                onToggleGender={handleToggleGender}
                onToggleSpbEraMode={handleToggleSpbEraMode}
                onToggleSpbClassicShch={handleToggleSpbClassicShch}
                onToggleSpbEkanye={handleToggleSpbEkanye}
                onToggleLatinMode={handleToggleLatinMode}
                onCycleEchoSilence={handleCycleEchoSilence}
                onPlayPacket={handlePlayPacket}
                onClearCache={handleClearCache}
                onExportMasterAudio={handleExportMasterAudio}
              />
            </A35ErrorBoundary>
          )}
        </main>
      </div>

      {/* Adaptive Bottom NavigationBar (< 680px) */}
      <nav className="mds-nav-bar" aria-label="하단 7개 메인 탭 내비게이션">
        {MDS_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`mds-bar-item ${active ? 'active' : ''}`}
              style={active ? { backgroundColor: tab.activePastelHex } : undefined}
              onClick={() => handleChangeActiveTab(tab.id)}
            >
              <span className="mds-nav-icon" aria-hidden="true">
                {tab.icon}
              </span>
              <span className="mds-nav-short">{tab.shortLabelKo}</span>
            </button>
          );
        })}
      </nav>

      {bottomToast && (
        <div
          className="mds-bottom-toast"
          style={
            bottomToast.startsWith('✅') || bottomToast.startsWith('📋')
              ? { backgroundColor: '#C4FAF8' }
              : undefined
          }
          role="status"
          aria-live="polite"
        >
          <span>
            {bottomToast.startsWith('✅') || bottomToast.startsWith('📋')
              ? bottomToast
              : `⚠️ ${bottomToast}`}
          </span>
          <button
            type="button"
            className="mds-toast-close"
            onClick={() => setBottomToast(null)}
            aria-label="알림 토스트 닫기"
          >
            ✕
          </button>
        </div>
      )}

      <SpeedGapModal
        open={showSpeedGapModal}
        interBlockSilenceMs={interBlockSilenceMs}
        rateOffsetPercent={rateOffsetPercent}
        onChangeSilenceMs={setInterBlockSilenceMs}
        onChangeRateOffset={setRateOffsetPercent}
        onClose={() => setShowSpeedGapModal(false)}
      />
    </div>
  );
}
