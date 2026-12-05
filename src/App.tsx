import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APP_VERSION,
  CATCHPHRASE_BANK,
  MDS_BLOCKS,
  MDS_TABS,
  getBlockSpec,
  type BlockFilterMode,
  type FavoriteWordEntry,
  type GenderSlot,
  type LiveTranscriptEntry,
  type MdsTabId,
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
  type ReviewHistoryEntry,
} from './engine/mdsSpecs';
import {
  applySpbLexiconDisplay,
  buildAllPackets,
  goralskiDisplayToSlovakP2g,
  normalizeArabicMsa,
  normalizeGermanHochdeutsch,
  polishToGoralskiDisplay,
  refineArgentineRioplatense,
  toSpbEdgeTtsInput,
} from './engine/p2gEngines';
import { devanagariToKannadaP2g } from './engine/sanskritKannadaP2gEngine';
import {
  latinDisplayToItalianP2g,
  type LatinPronunciationMode,
} from './engine/latinItalianP2gEngine';
import {
  applyPlaybackRateWithPitchPreservation,
  buildMergedMasterMp3Blob,
  buildMergedMasterWavBlob,
  cacheKeyForPacket,
  fetchEdgeTtsBytes,
  resolveWorkerUrl,
  saveWorkerUrl,
  speakBrowserFallback,
  triggerBlobDownload,
  type CachedAudioEntry,
} from './engine/edgeAudioService';
import { translateFreeInputToSixteenBlocks } from './engine/translatorService';
import { GlobalHeaderBar } from './components/GlobalHeaderBar';
import { HeroBanner } from './components/HeroBanner';
import { SpeedGapModal } from './components/SpeedGapModal';
import { LanguageEngineTab } from './tabs/LanguageEngineTab';
import { LiveVoiceTab } from './tabs/LiveVoiceTab';
import { GrammarVizTab } from './tabs/GrammarVizTab';
import { GrammarCompareTab } from './tabs/GrammarCompareTab';
import { ReviewHistoryTab } from './tabs/ReviewHistoryTab';
import { EdgeExportTab } from './tabs/EdgeExportTab';

const HISTORY_KEY = 'mdsmedicine_review_history_v101';
const FAVORITES_KEY = 'mdsmedicine_favorite_words_v101';
const THEME_KEY = 'mdsmedicine_theme_v101';
const LATIN_MODE_KEY = 'mdsmedicine_latin_mode_v101';

function loadJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function initialGenderMap(): Record<string, GenderSlot> {
  const map: Record<string, GenderSlot> = {};
  for (const b of MDS_BLOCKS) map[b.id] = 'primary';
  return map;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<MdsTabId>('language_engine');
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) !== 'light';
    } catch {
      return true;
    }
  });
  const [edgeEnabled, setEdgeEnabled] = useState<boolean>(true);
  const [genders, setGenders] = useState<Record<string, GenderSlot>>(initialGenderMap);
  const [interBlockSilenceMs, setInterBlockSilenceMs] = useState<number>(1000);
  const [rateOffsetPercent, setRateOffsetPercent] = useState<number>(0);
  const [spbClassicShchEnabled, setSpbClassicShchEnabled] = useState<boolean>(false);
  const [latinMode, setLatinMode] = useState<LatinPronunciationMode>(() => {
    try {
      return window.localStorage.getItem(LATIN_MODE_KEY) === 'ecclesiastical'
        ? 'ecclesiastical'
        : 'classical';
    } catch {
      return 'classical';
    }
  });
  const [workerUrl, setWorkerUrl] = useState<string>(() => resolveWorkerUrl());

  const [currentBundle, setCurrentBundle] = useState<MultilingualSentenceBundle>(
    CATCHPHRASE_BANK[0],
  );
  const [inputText, setInputText] = useState<string>(CATCHPHRASE_BANK[0].sourceInput);
  const [isTranslating, setIsTranslating] = useState<boolean>(false);
  const [selectedBlockId, setSelectedBlockId] = useState<string>('B3');
  const [filterMode, setFilterMode] = useState<BlockFilterMode>('all');
  const [showP2gDebug, setShowP2gDebug] = useState<boolean>(false);

  const [playingBlockId, setPlayingBlockId] = useState<string | null>(null);
  const [activePlayingLabel, setActivePlayingLabel] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>('16블록 4×4 Edge TTS 준비 완료');
  const [showSpeedGapModal, setShowSpeedGapModal] = useState<boolean>(false);

  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgressText, setExportProgressText] = useState<string>('');

  const [reviewHistory, setReviewHistory] = useState<ReviewHistoryEntry[]>(() =>
    loadJsonStorage<ReviewHistoryEntry[]>(HISTORY_KEY, []),
  );
  const [favoriteWords, setFavoriteWords] = useState<FavoriteWordEntry[]>(() =>
    loadJsonStorage<FavoriteWordEntry[]>(FAVORITES_KEY, []),
  );
  const [liveHistory, setLiveHistory] = useState<LiveTranscriptEntry[]>([]);

  const audioCacheRef = useRef<Map<string, CachedAudioEntry>>(new Map());
  const [cacheVersion, setCacheVersion] = useState<number>(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const playbackSeqRef = useRef<number>(0);

  useEffect(() => {
    document.documentElement.dataset.theme = isDarkTheme ? 'dark' : 'light';
    try {
      window.localStorage.setItem(THEME_KEY, isDarkTheme ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDarkTheme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LATIN_MODE_KEY, latinMode);
    } catch {
      // ignore
    }
  }, [latinMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(reviewHistory.slice(0, 40)));
    } catch {
      // ignore
    }
  }, [reviewHistory]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteWords.slice(0, 80)));
    } catch {
      // ignore
    }
  }, [favoriteWords]);

  useEffect(() => {
    return () => {
      activeAudioRef.current?.pause();
      for (const entry of audioCacheRef.current.values()) {
        URL.revokeObjectURL(entry.objectUrl);
      }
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
      ),
    [currentBundle, genders, rateOffsetPercent, spbClassicShchEnabled, latinMode],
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
    playbackSeqRef.current += 1;
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingBlockId(null);
    setActivePlayingLabel(null);
  }, []);

  const getOrFetchEdgeEntry = useCallback(
    async (text: string, voice: string): Promise<CachedAudioEntry> => {
      const key = `${voice}::${text}`;
      const existing = audioCacheRef.current.get(key);
      if (existing) return existing;

      const bytes = await fetchEdgeTtsBytes(workerUrl, text, voice);
      const blob = new Blob([bytes], { type: 'audio/mpeg' });
      const objectUrl = URL.createObjectURL(blob);
      const created: CachedAudioEntry = { key, voice, text, bytes, objectUrl };
      audioCacheRef.current.set(key, created);
      setCacheVersion((v) => v + 1);
      return created;
    },
    [workerUrl],
  );

  const playAudioUrl = useCallback(
    (objectUrl: string, rate: number, seqId: number): Promise<void> =>
      new Promise((resolve) => {
        if (playbackSeqRef.current !== seqId) {
          resolve();
          return;
        }
        const audio = new Audio(objectUrl);
        applyPlaybackRateWithPitchPreservation(audio, rate);
        activeAudioRef.current = audio;

        const finish = () => {
          if (activeAudioRef.current === audio) {
            activeAudioRef.current = null;
          }
          resolve();
        };

        audio.onended = finish;
        audio.onerror = finish;
        audio.play().catch(finish);
      }),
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

  const speakPacketInternal = useCallback(
    async (packet: RenderedBlockPacket, seqId: number, recordHistory: boolean) => {
      if (playbackSeqRef.current !== seqId) return;
      setPlayingBlockId(packet.spec.id);
      setActivePlayingLabel(`${packet.spec.id} ${packet.spec.nameKo}`);

      if (recordHistory) {
        pushReviewHistory(currentBundle, packet.spec.id, packet.displayText);
      }

      if (edgeEnabled) {
        try {
          setStatusNotice(`${packet.spec.id} Edge TTS 합성 중 (${packet.voice})...`);
          const entry = await getOrFetchEdgeEntry(packet.edgeTtsInputText, packet.voice);
          if (playbackSeqRef.current !== seqId) return;
          setStatusNotice(`${packet.spec.id} 재생 중 (${packet.playbackRate.toFixed(2)}x)`);
          await playAudioUrl(entry.objectUrl, packet.playbackRate, seqId);
          return;
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          setStatusNotice(`${packet.spec.id} 워커 오류(${msg}) → 브라우저 폴백`);
        }
      }

      if (playbackSeqRef.current !== seqId) return;
      await speakBrowserFallback(
        packet.displayText,
        packet.spec.fallbackLang,
        packet.playbackRate,
      );
    },
    [currentBundle, edgeEnabled, getOrFetchEdgeEntry, playAudioUrl, pushReviewHistory],
  );

  const handlePlayPacket = useCallback(
    (blockId: string) => {
      const pkt = packets[blockId];
      if (!pkt) return;
      stopPlayback();
      const seqId = playbackSeqRef.current;
      void speakPacketInternal(pkt, seqId, true).finally(() => {
        if (playbackSeqRef.current === seqId) {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        }
      });
    },
    [packets, speakPacketInternal, stopPlayback],
  );

  const handleSelectAndPlay = useCallback(
    (blockId: string) => {
      setSelectedBlockId(blockId);
      handlePlayPacket(blockId);
    },
    [handlePlayPacket],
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
    (label: string, text: string, voice: string, fallbackLang: string, rate: number) => {
      stopPlayback();
      const seqId = playbackSeqRef.current;
      const adjustedRate = Math.min(
        1.6,
        Math.max(0.65, Number((rate * (1 + rateOffsetPercent / 100)).toFixed(2))),
      );
      setActivePlayingLabel(label);

      void (async () => {
        if (edgeEnabled) {
          try {
            setStatusNotice(`${label} Edge TTS 합성 중...`);
            const entry = await getOrFetchEdgeEntry(text, voice);
            if (playbackSeqRef.current !== seqId) return;
            setStatusNotice(`${label} 재생 중 (${adjustedRate.toFixed(2)}x)`);
            await playAudioUrl(entry.objectUrl, adjustedRate, seqId);
            return;
          } catch {
            setStatusNotice(`${label} 오프라인 폴백 재생`);
          }
        }
        if (playbackSeqRef.current !== seqId) return;
        await speakBrowserFallback(text, fallbackLang, adjustedRate);
      })().finally(() => {
        if (playbackSeqRef.current === seqId) {
          setPlayingBlockId(null);
          setActivePlayingLabel(null);
        }
      });
    },
    [edgeEnabled, getOrFetchEdgeEntry, playAudioUrl, rateOffsetPercent, stopPlayback],
  );

  const handlePlayCustomExample = useCallback(
    (blockId: string, rawText: string) => {
      const spec = getBlockSpec(blockId);
      const slot = genders[blockId] ?? 'primary';
      const voice = slot === 'primary' ? spec.primaryVoice : spec.secondaryVoice;
      let ttsText = rawText;
      if (blockId === 'B3') {
        ttsText = goralskiDisplayToSlovakP2g(polishToGoralskiDisplay(rawText));
      } else if (blockId === 'B5') {
        ttsText = toSpbEdgeTtsInput(applySpbLexiconDisplay(rawText), spbClassicShchEnabled);
      } else if (blockId === 'B6') {
        ttsText = normalizeGermanHochdeutsch(rawText);
      } else if (blockId === 'B7') {
        ttsText = normalizeArabicMsa(rawText);
      } else if (blockId === 'B10') {
        ttsText = devanagariToKannadaP2g(rawText);
      } else if (blockId === 'B11') {
        ttsText = latinDisplayToItalianP2g(rawText, latinMode);
      } else if (blockId === 'B14') {
        ttsText = refineArgentineRioplatense(rawText).edgeTtsInputText;
      }
      handlePlayAuxiliaryText(
        `${spec.id} ${spec.nameKo} 대조 예문`,
        ttsText,
        voice,
        spec.fallbackLang,
        spec.defaultRate,
      );
    },
    [genders, handlePlayAuxiliaryText, latinMode, spbClassicShchEnabled],
  );

  const handleTranslateSubmit = useCallback(async () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    setIsTranslating(true);
    setStatusNotice('16개 언어·사투리·고전 블록 병렬 번역 중...');
    try {
      const translated = await translateFreeInputToSixteenBlocks(trimmed);
      setCurrentBundle(translated);
      const newPackets = buildAllPackets(
        translated,
        genders,
        rateOffsetPercent,
        spbClassicShchEnabled,
        latinMode,
      );
      const preview = newPackets[selectedBlockId]?.displayText ?? translated.englishUsText;
      pushReviewHistory(translated, selectedBlockId, preview);
      setStatusNotice('16블록 번역 및 P2G 변환 완료');
    } catch {
      setStatusNotice('번역 네트워크 오류 — 현재 문장 유지');
    } finally {
      setIsTranslating(false);
    }
  }, [
    genders,
    inputText,
    latinMode,
    pushReviewHistory,
    rateOffsetPercent,
    selectedBlockId,
    spbClassicShchEnabled,
  ]);

  const handleTranslateAndSpeakLive = useCallback(
    async (transcript: string, targetBlockId: string) => {
      setIsTranslating(true);
      setSelectedBlockId(targetBlockId);
      setInputText(transcript);
      try {
        const translated = await translateFreeInputToSixteenBlocks(transcript);
        setCurrentBundle(translated);
        const newPackets = buildAllPackets(
          translated,
          genders,
          rateOffsetPercent,
          spbClassicShchEnabled,
          latinMode,
        );
        const targetPkt = newPackets[targetBlockId];
        if (targetPkt) {
          setLiveHistory((prev) => [
            {
              id: `live_${Date.now()}`,
              timestampMs: Date.now(),
              transcript,
              targetBlockId,
              translatedDisplay: targetPkt.displayText,
            },
            ...prev.slice(0, 24),
          ]);
          stopPlayback();
          const seqId = playbackSeqRef.current;
          void speakPacketInternal(targetPkt, seqId, true).finally(() => {
            if (playbackSeqRef.current === seqId) {
              setPlayingBlockId(null);
              setActivePlayingLabel(null);
            }
          });
        }
      } finally {
        setIsTranslating(false);
      }
    },
    [genders, latinMode, rateOffsetPercent, spbClassicShchEnabled, speakPacketInternal, stopPlayback],
  );

  const handleToggleGender = useCallback((blockId: string) => {
    setGenders((prev) => ({
      ...prev,
      [blockId]: prev[blockId] === 'primary' ? 'secondary' : 'primary',
    }));
  }, []);

  const handleToggleBatchGender = useCallback(() => {
    const nextSlot: GenderSlot = isBatchSecondary ? 'primary' : 'secondary';
    const nextMap: Record<string, GenderSlot> = {};
    for (const b of MDS_BLOCKS) nextMap[b.id] = nextSlot;
    setGenders(nextMap);
    setStatusNotice(
      nextSlot === 'primary'
        ? '전 16블록 1순위 화자로 일괄 전환'
        : '전 16블록 2순위 화자로 일괄 전환',
    );
  }, [isBatchSecondary]);

  const handleToggleLatinMode = useCallback(() => {
    setLatinMode((prev) => {
      const next: LatinPronunciationMode = prev === 'classical' ? 'ecclesiastical' : 'classical';
      setStatusNotice(
        next === 'classical'
          ? 'B11 라틴어: 고전 라틴어(Classical Restored) P2G 모드'
          : 'B11 라틴어: 교회 라틴어(Ecclesiastical) P2G 모드',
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
    for (const entry of audioCacheRef.current.values()) {
      URL.revokeObjectURL(entry.objectUrl);
    }
    audioCacheRef.current.clear();
    setCacheVersion((v) => v + 1);
    setStatusNotice('로컬 MP3 오디오 캐시 비움');
  }, []);

  const handleExportMasterAudio = useCallback(
    async (blockIds: string[], format: 'mp3' | 'wav') => {
      const orderedIds = MDS_BLOCKS.map((b) => b.id).filter((id) => blockIds.includes(id));
      if (orderedIds.length === 0) return;

      setIsExporting(true);
      try {
        const tracks: Uint8Array[] = [];
        for (let i = 0; i < orderedIds.length; i++) {
          const id = orderedIds[i];
          const pkt = packets[id];
          if (!pkt) continue;
          setExportProgressText(`${i + 1}/${orderedIds.length} (${id} 합성 중...)`);
          const entry = await getOrFetchEdgeEntry(pkt.edgeTtsInputText, pkt.voice);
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
    [getOrFetchEdgeEntry, interBlockSilenceMs, packets],
  );

  const activeBlockCount =
    filterMode === 'all'
      ? 16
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
        <nav className="mds-nav-rail" aria-label="6개 메인 탭 네비게이션 레일">
          {MDS_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                className={`mds-rail-item ${active ? 'active' : ''}`}
                style={active ? { backgroundColor: tab.activePastelHex } : undefined}
                onClick={() => setActiveTab(tab.id)}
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
              spbClassicShchEnabled={spbClassicShchEnabled}
              interBlockSilenceMs={interBlockSilenceMs}
              cachedBlockIds={cacheStats.cachedBlocks}
              onInputChange={setInputText}
              onTranslateSubmit={() => void handleTranslateSubmit()}
              onSelectCatchphrase={handleSelectCatchphrase}
              onCycleCatchphrase={handleCycleCatchphrase}
              onChangeFilter={setFilterMode}
              onToggleP2gDebug={() => setShowP2gDebug((v) => !v)}
              onToggleLatinMode={handleToggleLatinMode}
              onToggleSpbClassicShch={() => setSpbClassicShchEnabled((v) => !v)}
              onSelectAndPlay={handleSelectAndPlay}
              onPlayPacket={handlePlayPacket}
              onToggleGender={handleToggleGender}
              onPlayAllFiltered={handlePlayAllFiltered}
              onStopPlayback={stopPlayback}
              onOpenGrammarForBlock={(id) => {
                setSelectedBlockId(id);
                setActiveTab('grammar_viz');
              }}
            />
          )}

          {activeTab === 'live_voice' && (
            <LiveVoiceTab
              selectedBlockId={selectedBlockId}
              packets={packets}
              liveHistory={liveHistory}
              isTranslating={isTranslating}
              onSelectTargetBlock={setSelectedBlockId}
              onTranslateAndSpeakLive={handleTranslateAndSpeakLive}
              onPlayPacket={handlePlayPacket}
              onDeleteLiveHistory={(id) =>
                setLiveHistory((prev) => prev.filter((item) => item.id !== id))
              }
            />
          )}

          {activeTab === 'grammar_viz' && (
            <GrammarVizTab
              selectedBlockId={selectedBlockId}
              currentBundle={currentBundle}
              packets={packets}
              genders={genders}
              spbClassicShchEnabled={spbClassicShchEnabled}
              latinMode={latinMode}
              onSelectBlock={setSelectedBlockId}
              onToggleLatinMode={handleToggleLatinMode}
              onPlayPacket={handlePlayPacket}
              onPlayAuxiliaryText={handlePlayAuxiliaryText}
              onAddFavoriteWord={handleAddFavoriteWord}
            />
          )}

          {activeTab === 'grammar_compare' && (
            <GrammarCompareTab
              packets={packets}
              latinMode={latinMode}
              onPlayPacket={handlePlayPacket}
              onPlayCustomExample={handlePlayCustomExample}
            />
          )}

          {activeTab === 'review_history' && (
            <ReviewHistoryTab
              reviewHistory={reviewHistory}
              favoriteWords={favoriteWords}
              cachedKeyCount={cacheStats.count}
              onRestoreHistory={(entry, openGrammar) => {
                setCurrentBundle(entry.bundle);
                setInputText(entry.bundle.sourceInput);
                setSelectedBlockId(entry.selectedBlockId);
                setActiveTab(openGrammar ? 'grammar_viz' : 'language_engine');
              }}
              onReplayHistory={(entry) => {
                setCurrentBundle(entry.bundle);
                setInputText(entry.bundle.sourceInput);
                setSelectedBlockId(entry.selectedBlockId);
                const rebuilt = buildAllPackets(
                  entry.bundle,
                  genders,
                  rateOffsetPercent,
                  spbClassicShchEnabled,
                  latinMode,
                );
                const pkt = rebuilt[entry.selectedBlockId];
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
              onPlayFavorite={(fav) =>
                handlePlayAuxiliaryText(
                  `즐겨찾기: ${fav.word}`,
                  fav.edgeTtsText,
                  fav.voice,
                  fav.blockId === 'KO' ? 'ko-KR' : getBlockSpec(fav.blockId).fallbackLang,
                  fav.playbackRate,
                )
              }
              onDeleteFavorite={(id) =>
                setFavoriteWords((prev) => prev.filter((f) => f.id !== id))
              }
            />
          )}

          {activeTab === 'edge_export' && (
            <EdgeExportTab
              workerUrl={workerUrl}
              genders={genders}
              packets={packets}
              spbClassicShchEnabled={spbClassicShchEnabled}
              latinMode={latinMode}
              interBlockSilenceMs={interBlockSilenceMs}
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
              onToggleSpbClassicShch={() => setSpbClassicShchEnabled((v) => !v)}
              onToggleLatinMode={handleToggleLatinMode}
              onPlayPacket={handlePlayPacket}
              onClearCache={handleClearCache}
              onExportMasterAudio={handleExportMasterAudio}
            />
          )}
        </main>
      </div>

      {/* Adaptive Bottom NavigationBar (< 680px) */}
      <nav className="mds-nav-bar" aria-label="하단 6개 메인 탭 내비게이션">
        {MDS_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`mds-bar-item ${active ? 'active' : ''}`}
              style={active ? { backgroundColor: tab.activePastelHex } : undefined}
              onClick={() => setActiveTab(tab.id)}
            >
              <span className="mds-nav-icon" aria-hidden="true">
                {tab.icon}
              </span>
              <span className="mds-nav-short">{tab.shortLabelKo}</span>
            </button>
          );
        })}
      </nav>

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
