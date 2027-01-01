import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import {
  AUX_VOICES,
  MDS_BLOCKS,
  getBlockSpec,
  type GenderSlot,
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
} from '../engine/mdsSpecs';
import {
  buildThreeTierGrammarViz,
  findCrossTabMatches,
  type GrammarCardTier,
  type GrammarTokenCapsule,
} from '../engine/grammarEngine';
import { convertTextForBlockP2g } from '../engine/p2gEngines';
import type { SpbEraMode } from '../engine/spbEkanyeP2gEngine';
import type { LatinPronunciationMode } from '../engine/latinItalianP2gEngine';
import {
  buildSemanticChunks,
  findChunkCrossTabMatches,
  type SemanticChunk,
} from '../engines/polyglotChunker';
import { getSourceLangCodeForBlock } from '../engines/batchTokenGlossEngine';
import {
  buildTokenGlossCacheKey,
  cleanPunctuation,
  isSelfEchoRow2,
} from '../engines/batchTokenGlossApi';
import { resolveMultiSourceRow2Glosses } from '../engines/multiSourceGlossEngine';
import type {
  BlindRecallMode,
  EchoSilenceMs,
  ShadowingProgress,
} from '../services/polyglotTrainingRunner';
import { PolyglotTrainingBar } from '../components/PolyglotTrainingBar';
import {
  SEMANTIC_ROLES_15,
  getSemanticRoleSpec,
  mapCanonicalPosToSemanticRole,
  type CrossRowSyncMode,
  type SemanticRoleId,
  type SemanticRoleSpec,
} from '../engines/grammar/crossTabPivotMatcherV108';
import { getBlockPivotGroup } from '../engines/grammar/dualPivotPuzzleAligner';
import {
  GRAMMAR_SENTENCES_PER_PAGE,
  ensurePureKoreanGlossForKoSov,
  extractSentencePageSlice,
  sanitizeKnownMistranslation,
} from '../engines/grammar/universalPhraseChunker';

type NormalizedGrammarTokenCapsule = GrammarTokenCapsule & {
  roleSpec: SemanticRoleSpec;
};

function stripBidiForGrammar(raw: string): string {
  return raw.replace(/[\u2066-\u2069]/g, '').trim();
}

interface GrammarVizTabProps {
  selectedBlockId: string;
  currentBundle: MultilingualSentenceBundle;
  packets: Record<string, RenderedBlockPacket>;
  genders: Record<string, GenderSlot>;
  spbEraMode: SpbEraMode;
  spbClassicShchEnabled: boolean;
  spbEkanyeEnabled: boolean;
  latinMode: LatinPronunciationMode;
  echoSilenceMs: EchoSilenceMs;
  trainingProgress: ShadowingProgress;
  activeShadowChunk: SemanticChunk | null;
  onSelectBlock: (blockId: string) => void;
  onToggleLatinMode: () => void;
  onCycleEchoSilence: () => void;
  onStartChunkShadowing: (blockId: string, chunks: SemanticChunk[]) => void;
  onStart3StepCycle: (blockId: string) => void;
  onStopPolyglotTraining: () => void;
  onPlayPacket: (blockId: string) => void;
  onPlayAuxiliaryText: (
    label: string,
    text: string,
    voice: string,
    fallbackLang: string,
    rate: number,
    useSharpCrispEq?: boolean,
  ) => void;
  onAddFavoriteWord: (payload: {
    blockId: string;
    word: string;
    meaning: string;
    posLabel: string;
    posPastelHex: string;
    edgeTtsText: string;
    voice: string;
    playbackRate: number;
  }) => void;
}

export function GrammarVizTab({
  selectedBlockId,
  currentBundle,
  packets,
  genders,
  spbEraMode,
  spbClassicShchEnabled,
  spbEkanyeEnabled,
  latinMode,
  echoSilenceMs,
  trainingProgress,
  activeShadowChunk,
  onSelectBlock,
  onToggleLatinMode,
  onCycleEchoSilence,
  onStartChunkShadowing,
  onStart3StepCycle,
  onStopPolyglotTraining,
  onPlayPacket,
  onPlayAuxiliaryText,
  onAddFavoriteWord,
}: GrammarVizTabProps) {
  const [selectedCapsule, setSelectedCapsule] = useState<GrammarTokenCapsule | null>(null);
  const [syncMode, setSyncMode] = useState<CrossRowSyncMode>('NONE');
  const [activeRoleFilter, setActiveRoleFilter] = useState<SemanticRoleId | null>(null);
  const [favSavedToast, setFavSavedToast] = useState<string | null>(null);
  const [blindMode, setBlindMode] = useState<BlindRecallMode>('off');
  const [revealedTokenIds, setRevealedTokenIds] = useState<Set<string>>(() => new Set());
  const [liveTokenGlossMap, setLiveTokenGlossMap] = useState<Record<string, string>>({});
  const [sentencePageIndex, setSentencePageIndex] = useState(0);
  const lastCapsuleClickRef = useRef<{ id: string; ts: number }>({ id: '', ts: 0 });

  const targetSpec = getBlockSpec(selectedBlockId);
  const targetPacket = packets[selectedBlockId];

  // Reset sentence page when switching sentence bundle or pasting new long text
  useEffect(() => {
    setSentencePageIndex(0);
  }, [currentBundle.id, currentBundle.englishUsText, currentBundle.koreanText]);

  // 50,000+ char Lazy Sentence Windowing (5 sentences per page) for zero-lag mobile Chrome rendering
  const pagedWindow = useMemo(() => {
    if (!targetPacket) return null;
    const enUsSlice = extractSentencePageSlice(
      currentBundle.englishUsText,
      sentencePageIndex,
      GRAMMAR_SENTENCES_PER_PAGE,
    );
    const enUkSlice = extractSentencePageSlice(
      currentBundle.englishUkText,
      sentencePageIndex,
      GRAMMAR_SENTENCES_PER_PAGE,
    );
    const koSlice = extractSentencePageSlice(
      currentBundle.koreanText,
      sentencePageIndex,
      GRAMMAR_SENTENCES_PER_PAGE,
    );
    const zhSlice = extractSentencePageSlice(
      currentBundle.chineseSimplifiedText,
      sentencePageIndex,
      GRAMMAR_SENTENCES_PER_PAGE,
    );
    const targetSlice = extractSentencePageSlice(
      targetPacket.displayText,
      sentencePageIndex,
      GRAMMAR_SENTENCES_PER_PAGE,
    );

    const totalPages = Math.max(
      enUsSlice.totalPages,
      koSlice.totalPages,
      targetSlice.totalPages,
    );
    const totalSentences = Math.max(
      enUsSlice.totalSentences,
      koSlice.totalSentences,
      targetSlice.totalSentences,
    );
    const safePage = Math.max(0, Math.min(sentencePageIndex, totalPages - 1));
    const startSentence = Math.min(totalSentences, safePage * GRAMMAR_SENTENCES_PER_PAGE + 1);
    const endSentence = Math.min(totalSentences, (safePage + 1) * GRAMMAR_SENTENCES_PER_PAGE);

    const windowedBundle: MultilingualSentenceBundle =
      totalPages > 1
        ? {
            ...currentBundle,
            englishUsText: enUsSlice.sliceText || currentBundle.englishUsText,
            englishUkText: enUkSlice.sliceText || currentBundle.englishUkText,
            koreanText: koSlice.sliceText || currentBundle.koreanText,
            chineseSimplifiedText: zhSlice.sliceText || currentBundle.chineseSimplifiedText,
          }
        : currentBundle;

    const windowedTargetPacket: RenderedBlockPacket =
      totalPages > 1
        ? {
            ...targetPacket,
            displayText: targetSlice.sliceText || targetPacket.displayText,
          }
        : targetPacket;

    return {
      windowedBundle,
      windowedTargetPacket,
      totalPages,
      totalSentences,
      safePage,
      startSentence,
      endSentence,
    };
  }, [currentBundle, targetPacket, sentencePageIndex]);

  const rawViz = useMemo(() => {
    if (!pagedWindow) return null;
    return buildThreeTierGrammarViz(
      selectedBlockId,
      pagedWindow.windowedBundle,
      pagedWindow.windowedTargetPacket,
    );
  }, [selectedBlockId, pagedWindow, liveTokenGlossMap]);

  // 15-Role SemanticRoleId Color Hierarchy (Row1 18% white / Row2 35% white / Row3 100% base) + Self-Echo & KO_SOV Guard
  const viz = useMemo(() => {
    if (!rawViz) return null;
    const isEnTarget =
      selectedBlockId === 'B13' || selectedBlockId === 'B14' || selectedBlockId === 'B15';
    const isKoSovTarget = getBlockPivotGroup(selectedBlockId) === 'KO_SOV';
    const targetSrcLang = getSourceLangCodeForBlock(selectedBlockId);
    const targetDstLang: 'ko' | 'en' = isEnTarget || isKoSovTarget ? 'ko' : 'en';

    const applySemanticRoleStyle = (
      tokens: GrammarTokenCapsule[],
      tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET',
      blockIdForTier: string,
      srcLang: string,
      dstLang: string,
    ): NormalizedGrammarTokenCapsule[] =>
      tokens.map((tok, idx) => {
        let resolvedGloss = tok.row2Gloss;
        const isLockedMeaning =
          Boolean(tok.isIntroducer) ||
          Boolean(tok.isPureAffix) ||
          Boolean(tok.slotKey && tok.slotKey.startsWith('SLOT_'));
        if (!isLockedMeaning && isSelfEchoRow2(tierId, blockIdForTier, tok.row2Gloss, tok.row3Surface)) {
          const key = buildTokenGlossCacheKey(srcLang, dstLang, tok.row3Surface);
          const liveVal = liveTokenGlossMap[key];
          if (liveVal && !isSelfEchoRow2(tierId, blockIdForTier, liveVal, tok.row3Surface)) {
            resolvedGloss = liveVal;
          }
        }

        const role: SemanticRoleId =
          tok.semanticRole ??
          mapCanonicalPosToSemanticRole({
            canonicalPos: tok.canonicalPos ?? tok.pos.code,
            isIntroducer: tok.isIntroducer,
            isPureAffix: tok.isPureAffix,
            conceptKey: tok.conceptKey,
            surface: stripBidiForGrammar(tok.row3Surface),
            tokenIdx: idx,
            totalTokens: tokens.length,
          });
        const roleSpec = getSemanticRoleSpec(role);

        resolvedGloss = sanitizeKnownMistranslation(
          tok.row3Surface,
          resolvedGloss,
          blockIdForTier,
          dstLang === 'ko',
        );
        if (tierId === 'BOT_TARGET' && isKoSovTarget && !tok.isIntroducer && !tok.isPureAffix) {
          resolvedGloss = ensurePureKoreanGlossForKoSov(
            resolvedGloss,
            tok.koMeaning,
            roleSpec.label,
          );
        }

        return {
          ...tok,
          semanticRole: role,
          row1Label: roleSpec.label,
          row2Gloss: resolvedGloss,
          pos: {
            code: role,
            labelKo: roleSpec.label,
            pastelHex: roleSpec.baseColor,
          },
          roleSpec,
        };
      });

    return {
      ...rawViz,
      topEnglishTier: {
        ...rawViz.topEnglishTier,
        tokens: applySemanticRoleStyle(rawViz.topEnglishTier.tokens, 'TOP_EN', 'B13', 'en', 'ko'),
      },
      middleKoreanTier: {
        ...rawViz.middleKoreanTier,
        tokens: applySemanticRoleStyle(rawViz.middleKoreanTier.tokens, 'MID_KO', 'KO', 'ko', 'zh-CN'),
      },
      bottomTargetTier: {
        ...rawViz.bottomTargetTier,
        tokens: applySemanticRoleStyle(
          rawViz.bottomTargetTier.tokens,
          'BOT_TARGET',
          selectedBlockId,
          targetSrcLang,
          targetDstLang,
        ),
      },
    };
  }, [rawViz, selectedBlockId, liveTokenGlossMap]);

  // 다중 소스 Row 2 뜻풀이 엔진 (EN_SVO → 영어 뜻, KO_SOV & 영어 블록 → 순수 한국어 뜻, 한국어 탭 → 간체중국어 뜻)
  useEffect(() => {
    if (!rawViz) return;
    const isEnTarget =
      selectedBlockId === 'B13' || selectedBlockId === 'B14' || selectedBlockId === 'B15';
    const isKoSovTarget = getBlockPivotGroup(selectedBlockId) === 'KO_SOV';
    const targetSrcLang = getSourceLangCodeForBlock(selectedBlockId);
    const targetDstLang: 'ko' | 'en' = isEnTarget || isKoSovTarget ? 'ko' : 'en';

    const collectMissing = (
      tokens: GrammarTokenCapsule[],
      tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET',
      blockIdForTier: string,
      srcLang: string,
      dstLang: string,
    ): string[] => {
      if (srcLang === dstLang) return [];
      const seen = new Set<string>();
      const out: string[] = [];
      for (const tok of tokens) {
        if (!isSelfEchoRow2(tierId, blockIdForTier, tok.row2Gloss, tok.row3Surface)) continue;
        const clean = cleanPunctuation(tok.row3Surface);
        if (!clean) continue;
        const key = buildTokenGlossCacheKey(srcLang, dstLang, clean);
        if (liveTokenGlossMap[key] || seen.has(clean.toLowerCase())) continue;
        seen.add(clean.toLowerCase());
        out.push(clean);
      }
      return out;
    };

    const koMissing = collectMissing(rawViz.middleKoreanTier.tokens, 'MID_KO', 'KO', 'ko', 'zh-CN');
    const enTopMissing = collectMissing(rawViz.topEnglishTier.tokens, 'TOP_EN', 'B13', 'en', 'ko');
    const targetMissing = collectMissing(
      rawViz.bottomTargetTier.tokens.filter((t) => !t.isIntroducer && !t.isPureAffix),
      'BOT_TARGET',
      selectedBlockId,
      targetSrcLang,
      targetDstLang,
    );

    const enAllMissing = isEnTarget
      ? Array.from(new Set([...enTopMissing, ...targetMissing]))
      : enTopMissing;
    const nonEnTargetMissing = isEnTarget ? [] : targetMissing;

    if (koMissing.length === 0 && enAllMissing.length === 0 && nonEnTargetMissing.length === 0) {
      return;
    }

    let cancelled = false;

    const runBatch = async () => {
      const updates: Record<string, string> = {};
      const jobs: Array<Promise<void>> = [];

      if (koMissing.length > 0) {
        jobs.push(
          resolveMultiSourceRow2Glosses({
            tokens: koMissing,
            sourceLang: 'ko',
            targetLang: 'zh-CN',
          }).then((glosses) => {
            koMissing.forEach((tok, idx) => {
              const g = (glosses[idx] || '').trim();
              if (g && g.toLowerCase() !== tok.toLowerCase() && !/[가-힣]/.test(g)) {
                updates[buildTokenGlossCacheKey('ko', 'zh-CN', tok)] = g;
              }
            });
          }),
        );
      }

      if (enAllMissing.length > 0) {
        jobs.push(
          resolveMultiSourceRow2Glosses({
            tokens: enAllMissing,
            sourceLang: 'en',
            targetLang: 'ko',
          }).then((glosses) => {
            enAllMissing.forEach((tok, idx) => {
              const g = (glosses[idx] || '').trim();
              if (g && g.toLowerCase() !== tok.toLowerCase()) {
                updates[buildTokenGlossCacheKey('en', 'ko', tok)] = g;
              }
            });
          }),
        );
      }

      if (nonEnTargetMissing.length > 0) {
        jobs.push(
          resolveMultiSourceRow2Glosses({
            tokens: nonEnTargetMissing,
            sourceLang: targetSrcLang,
            targetLang: targetDstLang,
          }).then((glosses) => {
            nonEnTargetMissing.forEach((tok, idx) => {
              const rawG = (glosses[idx] || '').trim();
              const sanitizedG = sanitizeKnownMistranslation(
                tok,
                rawG,
                selectedBlockId,
                targetDstLang === 'ko',
              );
              const finalG = isKoSovTarget
                ? ensurePureKoreanGlossForKoSov(sanitizedG)
                : sanitizedG;
              if (finalG && finalG.toLowerCase() !== tok.toLowerCase()) {
                updates[buildTokenGlossCacheKey(targetSrcLang, targetDstLang, tok)] = finalG;
              }
            });
          }),
        );
      }

      await Promise.allSettled(jobs);
      if (!cancelled && Object.keys(updates).length > 0) {
        setLiveTokenGlossMap((prev) => ({ ...prev, ...updates }));
      }
    };

    void runBatch();
    return () => {
      cancelled = true;
    };
  }, [selectedBlockId, currentBundle.id, targetPacket?.displayText, sentencePageIndex]);

  const targetChunks = useMemo(() => {
    if (!viz) return [];
    return buildSemanticChunks(viz.bottomTargetTier.tokens, 3);
  }, [viz]);

  // Reset blind reveals & stop active shadowing only when block or sentence actually changes
  const prevTargetKeyRef = useRef(`${selectedBlockId}::${currentBundle.id}`);
  useEffect(() => {
    const nextKey = `${selectedBlockId}::${currentBundle.id}`;
    if (prevTargetKeyRef.current !== nextKey) {
      prevTargetKeyRef.current = nextKey;
      setRevealedTokenIds(new Set());
      setSelectedCapsule(null);
      setActiveRoleFilter(null);
      setSyncMode('NONE');
      onStopPolyglotTraining();
    }
  }, [selectedBlockId, currentBundle.id, onStopPolyglotTraining]);

  if (!viz || !targetPacket) return null;

  const isSecondaryBatch = (genders[selectedBlockId] ?? 'primary') === 'secondary';
  const koVoice = isSecondaryBatch ? AUX_VOICES.koSecondary : AUX_VOICES.koPrimary;
  const zhVoice = isSecondaryBatch ? AUX_VOICES.zhSecondary : AUX_VOICES.zhPrimary;
  const isNorthAmericaEnglish = selectedBlockId === 'B13' || selectedBlockId === 'B14';
  const topPivotBlock = isNorthAmericaEnglish ? getBlockSpec('B15') : getBlockSpec('B13');
  const topPivotVoice =
    (genders[topPivotBlock.id] ?? 'primary') === 'primary'
      ? topPivotBlock.primaryVoice
      : topPivotBlock.secondaryVoice;
  const topPivotText = isNorthAmericaEnglish
    ? currentBundle.englishUkText
    : currentBundle.englishUsText;

  const allTabTokens = [
    ...viz.topEnglishTier.tokens,
    ...viz.middleKoreanTier.tokens,
    ...viz.bottomTargetTier.tokens,
  ];
  const matchedTokenIds = activeShadowChunk
    ? findChunkCrossTabMatches(activeShadowChunk, allTabTokens)
    : findCrossTabMatches(selectedCapsule, allTabTokens, {
        syncMode,
        activeRoleFilter,
      });
  const hasHighlight =
    activeShadowChunk !== null ||
    (syncMode === 'ROLE' && activeRoleFilter !== null) ||
    (syncMode === 'CONCEPT' && selectedCapsule !== null);

  const resolveSoloAudioForCapsule = (token: GrammarTokenCapsule) => {
    const cleanSurface = token.row3Surface.replace(/[\u2066-\u2069]/g, '').replace(/^-/, '').trim();
    if (token.tierId === 'TOP_EN') {
      return {
        blockId: topPivotBlock.id,
        edgeTtsText: cleanSurface,
        voice: topPivotVoice,
        fallbackLang: topPivotBlock.fallbackLang,
        rate: topPivotBlock.defaultRate,
        useSharpCrispEq: false,
      };
    }
    if (token.tierId === 'MID_KO') {
      return {
        blockId: 'KO',
        edgeTtsText: cleanSurface,
        voice: koVoice,
        fallbackLang: 'ko-KR',
        rate: 1.0,
        useSharpCrispEq: false,
      };
    }
    const p2g = convertTextForBlockP2g(selectedBlockId, cleanSurface, {
      spbEraMode,
      spbClassicShchEnabled,
      spbEkanyeEnabled,
      latinMode,
      isSnippet: true,
    });
    return {
      blockId: selectedBlockId,
      edgeTtsText: p2g.primary,
      voice: targetPacket.voice,
      fallbackLang: targetSpec.fallbackLang,
      rate: targetPacket.playbackRate,
      useSharpCrispEq: Boolean(targetSpec.useSharpCrispEq),
    };
  };

  const handleCapsuleClick = (
    e: MouseEvent<HTMLButtonElement>,
    token: GrammarTokenCapsule,
  ) => {
    e.stopPropagation();
    const now = Date.now();
    // 250ms deduplication guard prevents Android WebView double-tap / bubbling duplicate speech ("빵집에는 빵집에는")
    if (
      lastCapsuleClickRef.current.id === token.id &&
      now - lastCapsuleClickRef.current.ts < 250
    ) {
      return;
    }
    lastCapsuleClickRef.current = { id: token.id, ts: now };

    // Immediately terminate any running shadowing/3-step/previous audio before solo playback
    onStopPolyglotTraining();
    if (blindMode !== 'off') {
      setRevealedTokenIds((prev) => {
        if (prev.has(token.id)) return prev;
        const next = new Set(prev);
        next.add(token.id);
        return next;
      });
    }
    setActiveRoleFilter(null);
    setSyncMode('CONCEPT');
    setSelectedCapsule(token);
    setFavSavedToast(null);
    const solo = resolveSoloAudioForCapsule(token);
    onPlayAuxiliaryText(
      `단어: ${token.row3Surface.replace(/[\u2066-\u2069]/g, '').replace(/^-/, '')}`,
      solo.edgeTtsText,
      solo.voice,
      solo.fallbackLang,
      solo.rate,
      solo.useSharpCrispEq,
    );
  };

  const handleLegendRoleClick = (roleId: SemanticRoleId) => {
    onStopPolyglotTraining();
    setSelectedCapsule(null);
    setFavSavedToast(null);
    if (syncMode === 'ROLE' && activeRoleFilter === roleId) {
      setActiveRoleFilter(null);
      setSyncMode('NONE');
    } else {
      setActiveRoleFilter(roleId);
      setSyncMode('ROLE');
    }
  };

  const handleSaveSelectedFavorite = () => {
    if (!selectedCapsule) return;
    const solo = resolveSoloAudioForCapsule(selectedCapsule);
    const cleanWord = selectedCapsule.row3Surface.replace(/[\u2066-\u2069]/g, '').trim();
    onAddFavoriteWord({
      blockId: solo.blockId,
      word: cleanWord,
      meaning: selectedCapsule.row2Gloss,
      posLabel: selectedCapsule.row1Label,
      posPastelHex: selectedCapsule.pos.pastelHex,
      edgeTtsText: solo.edgeTtsText,
      voice: solo.voice,
      playbackRate: solo.rate,
    });
    setFavSavedToast(`★ "${cleanWord}" 즐겨찾기 단어장에 저장됨`);
  };

  const isKoSovActive = viz.pivotGroup === 'KO_SOV';
  const pivotBadgePrefix = isKoSovActive ? 'KO' : 'EN';

  const renderTierCard = (
    tier: GrammarCardTier,
    onPlayFull: () => void,
    playLabel: string,
    extraHeaderActions?: ReactNode,
    extraFooter?: ReactNode,
    extraTopContent?: ReactNode,
    isPrimaryPivotTier?: boolean,
  ) => {
    const totalTokens = tier.tokens.length;
    return (
      <section
        className={`mds-panel mds-grammar-tier-card ${isPrimaryPivotTier ? 'is-primary-pivot' : ''}`}
        style={{ ['--card-pastel' as string]: tier.cardPastelHex }}
      >
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <div className="mds-tier-title-row">
              <h3 className="mds-section-title">{tier.title}</h3>
              {isPrimaryPivotTier && (
                <span className="mds-pivot-routing-badge primary">
                  {isKoSovActive ? '🇰🇷 주 피벗 (KO-SOV)' : '🇺🇸 주 피벗 (EN-SVO)'}
                </span>
              )}
              {tier.tierId === 'BOT_TARGET' && (
                <span
                  className={`mds-pivot-routing-badge ${isKoSovActive ? 'ko-sov' : 'en-svo'}`}
                  data-testid="grammar_pivot_routing_badge"
                >
                  {isKoSovActive ? '🇰🇷 KO-SOV 강매칭' : '🇺🇸 EN-SVO 강매칭'}
                </span>
              )}
            </div>
            <p className="mds-helper-text">{tier.subtitle}</p>
          </div>
          <div className="mds-card-actions">
            {extraHeaderActions}
            <button
              type="button"
              className="mds-mini-btn"
              style={{ backgroundColor: tier.cardPastelHex }}
              onClick={onPlayFull}
            >
              {playLabel}
            </button>
          </div>
        </div>

        {extraTopContent}

        <div
          className={`mds-puzzle-track ${tier.isRtl ? 'rtl' : 'ltr'}`}
          dir={tier.isRtl ? 'rtl' : 'ltr'}
        >
          {tier.tokens.map((rawToken, tokenIdx) => {
            const token = rawToken as NormalizedGrammarTokenCapsule;
            const roleId: SemanticRoleId =
              token.semanticRole ??
              mapCanonicalPosToSemanticRole({
                canonicalPos: token.canonicalPos ?? token.pos.code,
                isIntroducer: token.isIntroducer,
                isPureAffix: token.isPureAffix,
                conceptKey: token.conceptKey,
                surface: stripBidiForGrammar(token.row3Surface),
              });
            const roleSpec = token.roleSpec ?? getSemanticRoleSpec(roleId);
            const isMatch = hasHighlight && matchedTokenIds.has(token.id);
            const isDimmed = hasHighlight && !isMatch;
            const isExact =
              (syncMode === 'CONCEPT' && selectedCapsule?.id === token.id) ||
              Boolean(activeShadowChunk?.tokens.some((t) => t.id === token.id));
            const isRevealed = revealedTokenIds.has(token.id);
            const isTargetBlurred =
              blindMode === 'hide_target' && token.tierId === 'BOT_TARGET' && !isRevealed;
            const isGlossBlurred = blindMode === 'hide_gloss' && !isRevealed;

            const isFirst = tokenIdx === 0;
            const isLast = tokenIdx === totalTokens - 1;
            const numPrefix =
              token.tierId === 'TOP_EN'
                ? '#EN'
                : token.tierId === 'MID_KO'
                  ? '#KO'
                  : `#${pivotBadgePrefix}`;
            const numLabel =
              !token.isIntroducer && !token.isPureAffix && token.pivotIndex
                ? `${numPrefix}${token.pivotIndex}`
                : '';

            return (
              <button
                key={token.id}
                type="button"
                className={[
                  'mds-puzzle-piece',
                  isFirst ? 'is-first' : '',
                  isLast ? 'is-last' : '',
                  token.isIntroducer ? 'is-introducer' : '',
                  token.isMorphTail ? 'is-morph-tail' : '',
                  token.morphClusterId && !token.isMorphTail ? 'is-morph-stem' : '',
                  tier.isRtl ? 'is-rtl' : 'is-ltr',
                  isMatch ? 'cross-highlighted' : '',
                  isDimmed ? 'cross-dimmed' : '',
                  isExact ? 'exact-selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{
                  ['--pos-pastel' as string]: roleSpec.row3Bg,
                  ['--pos-row1-bg' as string]: roleSpec.row1Bg,
                  ['--pos-row2-bg' as string]: roleSpec.row2Bg,
                  ['--pos-row3-bg' as string]: roleSpec.row3Bg,
                  ['--pos-border' as string]: roleSpec.borderColor,
                  ['--pos-text' as string]: roleSpec.textColor,
                  ['--pos-badge-bg' as string]: roleSpec.row1Bg,
                  zIndex: isMatch || isExact ? 60 : Math.max(1, totalTokens - tokenIdx + 2),
                }}
                data-semantic-role={roleSpec.id}
                data-slot-key={token.slotKey || ''}
                data-phrase-group={token.phraseGroupId || ''}
                data-morph-cluster={token.morphClusterId || ''}
                data-concept-id={token.conceptKey || ''}
                data-pivot-index={token.pivotIndex ?? ''}
                onClick={(e) => handleCapsuleClick(e, token)}
                aria-label={`${token.row3Surface}, ${roleSpec.label} ${numLabel}, ${token.row2Gloss}`}
              >
                {/* Leading concave socket indicator for non-first, non-morph-tail jigsaw pieces */}
                {!isFirst && !token.isMorphTail && (
                  <svg
                    className="mds-puzzle-socket"
                    width="11"
                    height="26"
                    viewBox="0 0 11 26"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 0 L1 0 C1 5, 9 5, 9 13 C9 21, 1 21, 1 26 L0 26 Z"
                      fill="var(--mds-puzzle-cutout, #f8fafc)"
                    />
                    <path
                      d="M1 0 C1 5, 9 5, 9 13 C9 21, 1 21, 1 26"
                      fill="none"
                      stroke={roleSpec.borderColor}
                      strokeWidth="1.8"
                    />
                  </svg>
                )}

                {/* Inner 3-Row Puzzle Piece Content (Row 1: +18% white / Row 2: +35% white / Row 3: 100% base) */}
                <span className="mds-puzzle-body">
                  <span
                    className="mds-cap-row1 mds-puzzle-row1"
                    style={{
                      backgroundColor: roleSpec.row1Bg,
                      color: roleSpec.textColor,
                    }}
                  >
                    <span>{roleSpec.label}</span>
                    {numLabel && <span className="mds-puzzle-num">{numLabel}</span>}
                  </span>
                  <span
                    className={`mds-cap-row2 mds-puzzle-row2 ${isGlossBlurred ? 'mds-blind-blur-row2' : ''}`}
                    style={{
                      backgroundColor: roleSpec.row2Bg,
                      color: roleSpec.textColor,
                    }}
                  >
                    {token.row2Gloss}
                  </span>
                  <span
                    className="mds-cap-row3-wrap"
                    dir={token.isRtl ? 'rtl' : 'ltr'}
                    style={{ backgroundColor: roleSpec.row3Bg }}
                  >
                    <span
                      className={`mds-cap-row3 mds-puzzle-row3 ${token.isRtl ? 'arabic-rtl' : ''} ${isTargetBlurred ? 'mds-blind-blur-row3' : ''}`}
                      style={{ color: roleSpec.textColor }}
                    >
                      {token.row3Surface}
                    </span>
                    {isTargetBlurred && (
                      <span className="mds-blind-reveal-badge" aria-hidden="true">
                        탭하여 인출
                      </span>
                    )}
                  </span>
                </span>

                {/* Trailing convex interlocking tab/knob for non-last jigsaw pieces (omitted before morph-tail snap) */}
                {!isLast && !(tier.tokens[tokenIdx + 1]?.isMorphTail) && (
                  <svg
                    className="mds-puzzle-knob"
                    width="12"
                    height="26"
                    viewBox="0 0 12 26"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 4 L2 4 C6 4, 10.5 6.5, 10.5 13 C10.5 19.5, 6 22, 2 22 L0 22 Z"
                      fill={roleSpec.row3Bg}
                    />
                    <path
                      d="M0.5 4.2 C5.5 4.2, 10.5 6.5, 10.5 13 C10.5 19.5, 5.5 21.8, 0.5 21.8"
                      fill="none"
                      stroke={roleSpec.borderColor}
                      strokeWidth="1.8"
                    />
                  </svg>
                )}
              </button>
            );
          })}
        </div>

        {extraFooter}
      </section>
    );
  };

  const p2gCaption =
    selectedBlockId === 'B05'
      ? 'UI 폴란드 철자 유지 · 발화 시 sk-SK P2G 전송:'
      : selectedBlockId === 'B06'
        ? 'UI 정서법 유지 · 발화 시 모스크바 [ʂn] P2G 전송:'
        : selectedBlockId === 'B07'
          ? 'UI 정서법 유지 · 발화 시 SPb 정통 에까니예(ьэ/йэ) · ч-н P2G 전송:'
          : selectedBlockId === 'B09'
            ? 'UI 저지독일어(un) 유지 · 발화 시 St/Sp 비구개음화 · un→unn P2G 전송:'
            : selectedBlockId === 'B13'
              ? 'UI 표준 영어 유지 · 발화 시 NYC Non-rhotic/aw-raising P2G 전송:'
              : selectedBlockId === 'B16'
                ? 'UI 데바나가리 유지 · 발화 시 kn-IN 칸나다(+0x0380) P2G 전송:'
                : selectedBlockId === 'B18'
                  ? `UI 라틴 문자 유지 · 발화 시 it-IT ${latinMode === 'classical' ? '고전' : '교회'} P2G 전송:`
                  : selectedBlockId === 'B24'
                    ? 'UI 우즈벡 키릴 유지 · 발화 시 1:1 무손실 라틴 P2G 전송:'
                    : selectedBlockId === 'N01'
                      ? 'UI 실레시아어(ō) 유지 · 발화 시 TTS o 치환 P2G 전송:'
                      : selectedBlockId === 'FY'
                        ? 'UI 서프리슬란트어 정자체(Frysk · fy) 유지 · 발화 시 nl-NL 6대 치환 P2G 전송:'
                        : selectedBlockId === 'N03'
                          ? 'UI 바이에른 방언 유지 · de-AT-JonasNeural P2G 전송:'
                          : selectedBlockId === 'N04'
                            ? 'UI 슈바벤 방언(st→scht) 유지 · de-DE-KillianNeural P2G 전송:'
                            : selectedBlockId === 'N05'
                              ? 'UI 이집트 방언 유지 · ar-EG-ShakirNeural P2G 전송:'
                              : selectedBlockId === 'N06'
                                ? 'UI 카타르 방언 유지 · ar-QA-MoazNeural P2G 전송:'
                                : selectedBlockId === 'N07'
                                  ? 'UI 순수 티베트 문자 유지 · 발화 시 ne-NP 데바나가리 P2G 전송:'
                                  : selectedBlockId === 'N11'
                                    ? 'UI 이란문자 차가타이어(چاغاتای RTL) 유지 · 발화 시 uz-UZ 고전 낭독 전송:'
                                    : 'Edge TTS P2G 전송:';

  return (
    <div className="mds-tab-stack">
      {/* Block Selector Bar (All 49 Blocks) + Polyglot Training Bar */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#F9D5E5' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <div className="mds-tier-title-row">
              <h2 className="mds-section-title">🧩 3단 9줄 직소 퍼즐 문법 시각화 (49블록)</h2>
              <span
                className={`mds-pivot-routing-badge ${isKoSovActive ? 'ko-sov' : 'en-svo'}`}
              >
                {isKoSovActive ? '🇰🇷 KO-SOV 강매칭' : '🇺🇸 EN-SVO 강매칭'}
              </span>
            </div>
            <p className="mds-helper-text">
              영어 허브 3단 전이 브릿지(CrossTabPivotMatcherV108) · 15종 공통 품사 색상(18%/35%/100%) & 범례 일괄 점등 · 어근+조사 MorphSnapCluster 스냅!
            </p>
          </div>
          {hasHighlight && (
            <button
              type="button"
              className="mds-mini-btn"
              style={{ backgroundColor: '#FFF0C2' }}
              onClick={() => {
                onStopPolyglotTraining();
                setSelectedCapsule(null);
                setActiveRoleFilter(null);
                setSyncMode('NONE');
                setFavSavedToast(null);
              }}
            >
              하이라이트 해제
            </button>
          )}
        </div>

        <div className="mds-chip-scroll" aria-label="문법 시각화 대상 블록 전환">
          {MDS_BLOCKS.map((spec) => {
            const active = spec.id === selectedBlockId;
            return (
              <button
                key={spec.id}
                type="button"
                className={`mds-filter-chip ${active ? 'active' : ''}`}
                style={active ? { backgroundColor: spec.pastelHex } : undefined}
                onClick={() => {
                  onStopPolyglotTraining();
                  onSelectBlock(spec.id);
                  setSelectedCapsule(null);
                  setActiveRoleFilter(null);
                  setSyncMode('NONE');
                }}
              >
                {spec.gridSlot} {spec.deckTitle}
              </button>
            );
          })}
        </div>

        {/* Polyglot 3-in-1 Automatic Internalization Bar */}
        <PolyglotTrainingBar
          selectedBlockId={selectedBlockId}
          blindMode={blindMode}
          revealedCount={revealedTokenIds.size}
          totalChunks={targetChunks.length}
          echoSilenceMs={echoSilenceMs}
          progress={trainingProgress}
          onChangeBlindMode={(nextMode) => {
            setBlindMode(nextMode);
            setRevealedTokenIds(new Set());
          }}
          onResetBlindReveals={() => setRevealedTokenIds(new Set())}
          onRevealAllBlind={() => setRevealedTokenIds(new Set(allTabTokens.map((t) => t.id)))}
          onStartChunkShadowing={() => {
            setSelectedCapsule(null);
            setActiveRoleFilter(null);
            setSyncMode('NONE');
            onStartChunkShadowing(selectedBlockId, targetChunks);
          }}
          onStart3StepCycle={() => onStart3StepCycle(selectedBlockId)}
          onStopTraining={onStopPolyglotTraining}
          onCycleEchoSilence={onCycleEchoSilence}
        />

        {/* 전 49블록 15종 공통 품사(SemanticRoleId) 인터랙티브 범례 일괄 필터 (CrossRowSyncMode.ROLE) */}
        <div
          className="mds-pos-legend-bar"
          role="region"
          aria-label="15종 공통 품사 일괄 점등 범례 (CrossRowSyncMode.ROLE)"
          data-testid="grammar_pos_color_legend_bar"
        >
          <span className="mds-pos-legend-title">
            🎨 15종 공통 품사 필터
          </span>
          {SEMANTIC_ROLES_15.map((item) => {
            const isRoleActive = syncMode === 'ROLE' && activeRoleFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`mds-pos-legend-pill mds-pos-legend-btn ${isRoleActive ? 'is-active' : ''}`}
                style={{
                  backgroundColor: isRoleActive ? item.row3Bg : item.row2Bg,
                  borderColor: isRoleActive ? '#0F172A' : item.borderColor,
                  color: item.textColor,
                }}
                onClick={() => handleLegendRoleClick(item.id)}
                data-role-filter={item.id}
                aria-pressed={isRoleActive}
                title={`${item.label} (${item.id}) — 탭 시 3개 탭 동일 품사 전체 일괄 점등`}
              >
                <span
                  className="mds-pos-legend-dot"
                  style={{ backgroundColor: item.row3Bg, border: `1px solid ${item.borderColor}` }}
                  aria-hidden="true"
                />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Active Role Batch Filter Indicator */}
        {syncMode === 'ROLE' && activeRoleFilter && (
          <div className="mds-selected-capsule-bar">
            <div className="mds-card-title-group">
              <span
                className="mds-pastel-badge"
                style={{
                  backgroundColor: getSemanticRoleSpec(activeRoleFilter).row3Bg,
                  border: `1.5px solid ${getSemanticRoleSpec(activeRoleFilter).borderColor}`,
                  color: '#0F172A',
                }}
              >
                {getSemanticRoleSpec(activeRoleFilter).label} ({activeRoleFilter})
              </span>
              <span className="mds-muted-tag">
                범례 일괄 점등(CrossRowSyncMode.ROLE) · 3개 탭 일치 조각 {matchedTokenIds.size}개
              </span>
            </div>
          </div>
        )}

        {/* Selected Capsule Favorite Action Bar */}
        {syncMode === 'CONCEPT' && selectedCapsule && (
          <div className="mds-selected-capsule-bar">
            <div className="mds-card-title-group">
              <span
                className="mds-pastel-badge"
                style={{
                  backgroundColor:
                    (selectedCapsule as NormalizedGrammarTokenCapsule).roleSpec?.row3Bg ??
                    selectedCapsule.pos.pastelHex,
                  border: `1.5px solid ${
                    (selectedCapsule as NormalizedGrammarTokenCapsule).roleSpec?.borderColor ??
                    '#60A5FA'
                  }`,
                  color: '#0F172A',
                }}
              >
                {(selectedCapsule as NormalizedGrammarTokenCapsule).roleSpec?.label ??
                  selectedCapsule.row1Label}
              </span>
              <strong>{selectedCapsule.row3Surface.replace(/[\u2066-\u2069]/g, '')}</strong>
              <span className="mds-muted-tag">
                → {selectedCapsule.row2Gloss}
                {selectedCapsule.koMeaning &&
                selectedCapsule.koMeaning !== selectedCapsule.row2Gloss &&
                selectedCapsule.tierId === 'BOT_TARGET'
                  ? ` (${selectedCapsule.koMeaning})`
                  : ''}
              </span>
              {selectedCapsule.slotKey && (
                <span className="mds-muted-tag">[{selectedCapsule.slotKey}]</span>
              )}
              {selectedCapsule.phraseGroupId && (
                <span className="mds-muted-tag">🔗 {selectedCapsule.phraseGroupId}</span>
              )}
              {selectedCapsule.morphClusterId && (
                <span className="mds-muted-tag">🧩 스냅 클러스터</span>
              )}
            </div>

            <div className="mds-card-actions">
              <button
                type="button"
                className="mds-mini-btn"
                style={{ backgroundColor: '#FFF0C2' }}
                onClick={handleSaveSelectedFavorite}
              >
                ★ 즐겨찾기 추가
              </button>
              {favSavedToast && <span className="mds-toast-inline">{favSavedToast}</span>}
            </div>
          </div>
        )}

        {/* 50,000+자 장문 가상화 문장 페이지네이션 바 (5문장 단위 지연 렌더링) */}
        {pagedWindow && pagedWindow.totalPages > 1 && (
          <div
            className="mds-selected-capsule-bar"
            role="navigation"
            aria-label="문장 단위 가상화 페이지 이동 (5문장씩)"
            data-testid="grammar_sentence_pagination_bar"
            style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: '8px' }}
          >
            <button
              type="button"
              className="mds-mini-btn"
              style={{ minHeight: '44px', backgroundColor: '#E0F2FE' }}
              disabled={pagedWindow.safePage <= 0}
              onClick={() => {
                setSelectedCapsule(null);
                setSentencePageIndex((p) => Math.max(0, p - 1));
              }}
              data-testid="grammar_pagination_prev_btn"
            >
              ◀ 이전 {GRAMMAR_SENTENCES_PER_PAGE}문장
            </button>
            <span className="mds-muted-tag" style={{ fontWeight: 700, color: '#0F172A' }}>
              📄 문장 {pagedWindow.startSentence}~{pagedWindow.endSentence} / 총 {pagedWindow.totalSentences}문장 (페이지 {pagedWindow.safePage + 1}/{pagedWindow.totalPages})
            </span>
            <button
              type="button"
              className="mds-mini-btn"
              style={{ minHeight: '44px', backgroundColor: '#E0F2FE' }}
              disabled={pagedWindow.safePage >= pagedWindow.totalPages - 1}
              onClick={() => {
                setSelectedCapsule(null);
                setSentencePageIndex((p) => Math.min(pagedWindow.totalPages - 1, p + 1));
              }}
              data-testid="grammar_pagination_next_btn"
            >
              다음 {GRAMMAR_SENTENCES_PER_PAGE}문장 ▶
            </button>
          </div>
        )}
      </section>

      {/* Tier 1 & Tier 2: Dynamically promote active primary pivot to the top! */}
      {isKoSovActive ? (
        <>
          {/* Primary Pivot for KO_SOV: Korean Pivot + Simplified Chinese Edge TTS Bar */}
          {renderTierCard(
            viz.middleKoreanTier,
            () =>
              onPlayAuxiliaryText(
                '한국어 원문',
                currentBundle.koreanText,
                koVoice,
                'ko-KR',
                1.0,
              ),
            '▶ 한국어 발음',
            undefined,
            <div className="mds-zh-bar">
              <div className="mds-zh-bar-text">
                <span className="mds-pastel-badge" style={{ backgroundColor: '#FFD6CC' }}>
                  간체중국어 Edge TTS
                </span>
                <span>{viz.chineseTtsBarText}</span>
              </div>
              <button
                type="button"
                className="mds-mini-btn"
                style={{ backgroundColor: '#FFD6CC' }}
                onClick={() =>
                  onPlayAuxiliaryText(
                    '간체중국어 (zh-CN)',
                    viz.chineseTtsBarText,
                    zhVoice,
                    'zh-CN',
                    1.0,
                  )
                }
              >
                🔊 중국어 발음 ({zhVoice.replace('zh-CN-', '')})
              </button>
            </div>,
            undefined,
            true,
          )}

          {/* Secondary Contrast Pivot: English Pivot */}
          {renderTierCard(
            viz.topEnglishTier,
            () =>
              onPlayAuxiliaryText(
                `영어 피벗 (${topPivotBlock.id})`,
                topPivotText,
                topPivotVoice,
                topPivotBlock.fallbackLang,
                topPivotBlock.defaultRate,
              ),
            `▶ 영어 발음 (${topPivotBlock.id})`,
            undefined,
            undefined,
            undefined,
            false,
          )}
        </>
      ) : (
        <>
          {/* Primary Pivot for EN_SVO: English Pivot */}
          {renderTierCard(
            viz.topEnglishTier,
            () =>
              onPlayAuxiliaryText(
                `영어 피벗 (${topPivotBlock.id})`,
                topPivotText,
                topPivotVoice,
                topPivotBlock.fallbackLang,
                topPivotBlock.defaultRate,
              ),
            `▶ 영어 발음 (${topPivotBlock.id})`,
            undefined,
            undefined,
            undefined,
            true,
          )}

          {/* Secondary Pivot: Korean + Simplified Chinese Edge TTS Bar */}
          {renderTierCard(
            viz.middleKoreanTier,
            () =>
              onPlayAuxiliaryText(
                '한국어 원문',
                currentBundle.koreanText,
                koVoice,
                'ko-KR',
                1.0,
              ),
            '▶ 한국어 발음',
            undefined,
            <div className="mds-zh-bar">
              <div className="mds-zh-bar-text">
                <span className="mds-pastel-badge" style={{ backgroundColor: '#FFD6CC' }}>
                  간체중국어 Edge TTS
                </span>
                <span>{viz.chineseTtsBarText}</span>
              </div>
              <button
                type="button"
                className="mds-mini-btn"
                style={{ backgroundColor: '#FFD6CC' }}
                onClick={() =>
                  onPlayAuxiliaryText(
                    '간체중국어 (zh-CN)',
                    viz.chineseTtsBarText,
                    zhVoice,
                    'zh-CN',
                    1.0,
                  )
                }
              >
                🔊 중국어 발음 ({zhVoice.replace('zh-CN-', '')})
              </button>
            </div>,
            undefined,
            false,
          )}
        </>
      )}

      {/* Tier 3: Bottom Target Block */}
      {renderTierCard(
        viz.bottomTargetTier,
        () => onPlayPacket(selectedBlockId),
        `▶ ${selectedBlockId} 전체 발음`,
        selectedBlockId === 'B18' ? (
          <button
            type="button"
            className="mds-mini-btn"
            style={{ backgroundColor: '#FFF0C2' }}
            onClick={onToggleLatinMode}
          >
            라틴 모드: {latinMode === 'classical' ? '고전' : '교회'}
          </button>
        ) : undefined,
        targetPacket.displayText !== targetPacket.edgeTtsInputText ? (
          <div className="mds-p2g-box">
            <span className="mds-p2g-label">{p2gCaption}</span>
            <code>{targetPacket.edgeTtsInputText}</code>
          </div>
        ) : undefined,
      )}
    </div>
  );
}
