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
  CANONICAL_POS_LEGEND_ITEMS,
  resolveCanonicalGrammarChipStyle,
  type CanonicalPosId,
  type NormalizedGrammarChipStyle,
} from '../engines/grammar/grammarPosColorNormalizer';

type NormalizedGrammarTokenCapsule = GrammarTokenCapsule & {
  ssotStyle: NormalizedGrammarChipStyle;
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
  const [favSavedToast, setFavSavedToast] = useState<string | null>(null);
  const [blindMode, setBlindMode] = useState<BlindRecallMode>('off');
  const [revealedTokenIds, setRevealedTokenIds] = useState<Set<string>>(() => new Set());
  const [liveTokenGlossMap, setLiveTokenGlossMap] = useState<Record<string, string>>({});
  const lastCapsuleClickRef = useRef<{ id: string; ts: number }>({ id: '', ts: 0 });

  const targetSpec = getBlockSpec(selectedBlockId);
  const targetPacket = packets[selectedBlockId];

  const rawViz = useMemo(() => {
    if (!targetPacket) return null;
    return buildThreeTierGrammarViz(selectedBlockId, currentBundle, targetPacket);
  }, [selectedBlockId, currentBundle, targetPacket, liveTokenGlossMap]);

  // Self-Echo Zero-Leak Guard + Dual-Pivot (EN_SVO / KO_SOV) SSOT Normalization
  const viz = useMemo(() => {
    if (!rawViz) return null;
    const isEnTarget =
      selectedBlockId === 'B13' || selectedBlockId === 'B14' || selectedBlockId === 'B15';
    const isKoSovTarget = rawViz.pivotGroup === 'KO_SOV';
    const targetSrcLang = getSourceLangCodeForBlock(selectedBlockId);
    const targetDstLang = isEnTarget || isKoSovTarget ? 'ko' : 'en';

    const applySsotToTokens = (
      tokens: GrammarTokenCapsule[],
      tierId: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET',
      blockIdForTier: string,
      srcLang: string,
      dstLang: string,
      livePivotPosByConcept?: Record<string, CanonicalPosId>,
    ): NormalizedGrammarTokenCapsule[] =>
      tokens.map((tok) => {
        let resolvedGloss = tok.row2Gloss;
        // For KO_SOV target tier, Row 2 is ALWAYS the force-aligned Korean pivot eojeol (never overwrite with English)
        const allowLiveOverride = !(tierId === 'BOT_TARGET' && isKoSovTarget);
        if (allowLiveOverride && isSelfEchoRow2(tierId, blockIdForTier, tok.row2Gloss, tok.row3Surface)) {
          const key = buildTokenGlossCacheKey(srcLang, dstLang, tok.row3Surface);
          const liveVal = liveTokenGlossMap[key];
          if (liveVal && !isSelfEchoRow2(tierId, blockIdForTier, liveVal, tok.row3Surface)) {
            resolvedGloss = liveVal;
          }
        }

        const cleanSurface = stripBidiForGrammar(tok.row3Surface);
        const isEnglishSurface =
          tierId === 'TOP_EN' ||
          (tierId === 'BOT_TARGET' &&
            (blockIdForTier === 'B13' || blockIdForTier === 'B14' || blockIdForTier === 'B15'));
        const englishGlossForSsot = isEnglishSurface
          ? cleanSurface
          : tierId === 'MID_KO' || (tierId === 'BOT_TARGET' && isKoSovTarget)
            ? undefined
            : resolvedGloss;

        const ssotStyle = resolveCanonicalGrammarChipStyle({
          explicitCanonicalPos: tok.canonicalPos,
          conceptId: tok.conceptKey,
          englishGloss: englishGlossForSsot,
          rawPosLabel: tok.row1Label,
          surfaceWord: cleanSurface,
          livePivotPosByConcept,
        });

        return {
          ...tok,
          row1Label: ssotStyle.displayLabelKo,
          row2Gloss: resolvedGloss,
          pos: {
            code: ssotStyle.canonicalPos,
            labelKo: ssotStyle.displayLabelKo,
            pastelHex: ssotStyle.bgHex,
          },
          ssotStyle,
        };
      });

    // 1) 영어 피벗(TOP_EN) SSOT 정규화
    const normalizedTopTokens = applySsotToTokens(
      rawViz.topEnglishTier.tokens,
      'TOP_EN',
      'B13',
      'en',
      'ko',
    );
    const livePivotPosByConcept: Record<string, CanonicalPosId> = {};
    for (const t of normalizedTopTokens) {
      if (t.conceptKey) {
        const cleanConcept = t.conceptKey.replace(/[\[\]\s]/g, '').toUpperCase();
        if (cleanConcept && !livePivotPosByConcept[cleanConcept]) {
          livePivotPosByConcept[cleanConcept] = t.ssotStyle.canonicalPos;
        }
      }
    }

    // 2) 한국어 피벗(MID_KO) 및 대상 블록(BOT_TARGET 전 49블록) 듀얼 피벗 동기화
    const normalizedMidTokens = applySsotToTokens(
      rawViz.middleKoreanTier.tokens,
      'MID_KO',
      'KO',
      'ko',
      'zh-CN',
      livePivotPosByConcept,
    );
    const normalizedBotTokens = applySsotToTokens(
      rawViz.bottomTargetTier.tokens,
      'BOT_TARGET',
      selectedBlockId,
      targetSrcLang,
      targetDstLang,
      livePivotPosByConcept,
    );

    return {
      ...rawViz,
      topEnglishTier: {
        ...rawViz.topEnglishTier,
        tokens: normalizedTopTokens,
      },
      middleKoreanTier: {
        ...rawViz.middleKoreanTier,
        tokens: normalizedMidTokens,
      },
      bottomTargetTier: {
        ...rawViz.bottomTargetTier,
        tokens: normalizedBotTokens,
      },
    };
  }, [rawViz, selectedBlockId, liveTokenGlossMap]);

  // 다중 소스 Row 2 뜻풀이 엔진 (EN_SVO 영어 피벗 / KO_SOV 한국어 피벗 보호 — KO_SOV에 영어 유입 원천 차단)
  useEffect(() => {
    if (!rawViz) return;
    const isEnTarget =
      selectedBlockId === 'B13' || selectedBlockId === 'B14' || selectedBlockId === 'B15';
    const isKoSovTarget = rawViz.pivotGroup === 'KO_SOV';
    const targetSrcLang = getSourceLangCodeForBlock(selectedBlockId);
    const targetDstLang = isEnTarget || isKoSovTarget ? 'ko' : 'en';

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
    const targetMissing = isKoSovTarget
      ? []
      : collectMissing(
          rawViz.bottomTargetTier.tokens,
          'BOT_TARGET',
          selectedBlockId,
          targetSrcLang,
          targetDstLang,
        );

    const enAllMissing = isEnTarget
      ? Array.from(new Set([...enTopMissing, ...targetMissing]))
      : enTopMissing;
    const nonEnTargetMissing = isEnTarget || isKoSovTarget ? [] : targetMissing;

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
            targetLang: 'en',
          }).then((glosses) => {
            nonEnTargetMissing.forEach((tok, idx) => {
              const g = (glosses[idx] || '').trim();
              if (g && g.toLowerCase() !== tok.toLowerCase()) {
                updates[buildTokenGlossCacheKey(targetSrcLang, 'en', tok)] = g;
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
  }, [selectedBlockId, currentBundle.id, targetPacket?.displayText]);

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
    : findCrossTabMatches(selectedCapsule, allTabTokens);
  const hasHighlight = activeShadowChunk !== null || selectedCapsule !== null;

  const resolveSoloAudioForCapsule = (token: GrammarTokenCapsule) => {
    const cleanSurface = token.row3Surface.replace(/[\u2066-\u2069]/g, '').trim();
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
    setSelectedCapsule(token);
    setFavSavedToast(null);
    const solo = resolveSoloAudioForCapsule(token);
    onPlayAuxiliaryText(
      `단어: ${token.row3Surface.replace(/[\u2066-\u2069]/g, '')}`,
      solo.edgeTtsText,
      solo.voice,
      solo.fallbackLang,
      solo.rate,
      solo.useSharpCrispEq,
    );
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
            const chipStyle =
              token.ssotStyle ??
              resolveCanonicalGrammarChipStyle({
                explicitCanonicalPos: token.canonicalPos,
                conceptId: token.conceptKey,
                englishGloss: token.row2Gloss,
                rawPosLabel: token.row1Label,
                surfaceWord: stripBidiForGrammar(token.row3Surface),
              });
            const isMatch = hasHighlight && matchedTokenIds.has(token.id);
            const isDimmed = hasHighlight && !isMatch;
            const isExact =
              selectedCapsule?.id === token.id ||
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
            const numLabel = token.pivotIndex ? `${numPrefix}${token.pivotIndex}` : '';

            return (
              <button
                key={token.id}
                type="button"
                className={[
                  'mds-puzzle-piece',
                  isFirst ? 'is-first' : '',
                  isLast ? 'is-last' : '',
                  tier.isRtl ? 'is-rtl' : 'is-ltr',
                  isMatch ? 'cross-highlighted' : '',
                  isDimmed ? 'cross-dimmed' : '',
                  isExact ? 'exact-selected' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                style={{
                  ['--pos-pastel' as string]: chipStyle.bgHex,
                  ['--pos-border' as string]: chipStyle.borderHex,
                  ['--pos-text' as string]: chipStyle.textHex,
                  ['--pos-badge-bg' as string]: chipStyle.badgeBgHex,
                  zIndex: isMatch || isExact ? 60 : Math.max(1, totalTokens - tokenIdx + 2),
                }}
                data-canonical-pos={chipStyle.canonicalPos}
                data-pivot-index={token.pivotIndex ?? ''}
                onClick={(e) => handleCapsuleClick(e, token)}
                aria-label={`${token.row3Surface}, ${chipStyle.displayLabelKo} ${numLabel}, ${token.row2Gloss}`}
              >
                {/* Leading concave socket indicator for non-first jigsaw pieces */}
                {!isFirst && (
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
                      stroke={chipStyle.borderHex}
                      strokeWidth="1.8"
                    />
                  </svg>
                )}

                {/* Inner 3-Row Puzzle Piece Content */}
                <span className="mds-puzzle-body">
                  <span
                    className="mds-cap-row1 mds-puzzle-row1"
                    style={{
                      backgroundColor: chipStyle.badgeBgHex,
                      color: chipStyle.textHex,
                    }}
                  >
                    <span>{chipStyle.displayLabelKo}</span>
                    {numLabel && <span className="mds-puzzle-num">{numLabel}</span>}
                  </span>
                  <span
                    className={`mds-cap-row2 mds-puzzle-row2 ${isGlossBlurred ? 'mds-blind-blur-row2' : ''}`}
                    style={{ color: chipStyle.textHex }}
                  >
                    {token.row2Gloss}
                  </span>
                  <span className="mds-cap-row3-wrap" dir={token.isRtl ? 'rtl' : 'ltr'}>
                    <span
                      className={`mds-cap-row3 mds-puzzle-row3 ${token.isRtl ? 'arabic-rtl' : ''} ${isTargetBlurred ? 'mds-blind-blur-row3' : ''}`}
                      style={{ color: chipStyle.textHex }}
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

                {/* Trailing convex interlocking tab/knob for non-last jigsaw pieces */}
                {!isLast && (
                  <svg
                    className="mds-puzzle-knob"
                    width="12"
                    height="26"
                    viewBox="0 0 12 26"
                    aria-hidden="true"
                  >
                    <path
                      d="M0 4 L2 4 C6 4, 10.5 6.5, 10.5 13 C10.5 19.5, 6 22, 2 22 L0 22 Z"
                      fill={chipStyle.bgHex}
                    />
                    <path
                      d="M0.5 4.2 C5.5 4.2, 10.5 6.5, 10.5 13 C10.5 19.5, 5.5 21.8, 0.5 21.8"
                      fill="none"
                      stroke={chipStyle.borderHex}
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
              전 49블록 듀얼 피벗 강매칭(SVO·아랍어→영어 피벗 / SOV→한국어 피벗) · 직소 퍼즐 탭 시 #번호 1:1 하이라이트 &amp; 단독 원어 발화!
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
            onStartChunkShadowing(selectedBlockId, targetChunks);
          }}
          onStart3StepCycle={() => onStart3StepCycle(selectedBlockId)}
          onStopTraining={onStopPolyglotTraining}
          onCycleEchoSilence={onCycleEchoSilence}
        />

        {/* 전 49블록 10대 표준 품사 직소 퍼즐 색상 범례 */}
        <div
          className="mds-pos-legend-bar"
          role="region"
          aria-label="전 49블록 10대 표준 품사 직소 퍼즐 색상 범례"
          data-testid="grammar_pos_color_legend_bar"
        >
          <span className="mds-pos-legend-title">
            {isKoSovActive ? '🇰🇷 KO-SOV 퍼즐 색상표' : '🇺🇸 EN-SVO 퍼즐 색상표'}
          </span>
          {CANONICAL_POS_LEGEND_ITEMS.map((item) => (
            <span
              key={item.id}
              className="mds-pos-legend-pill"
              style={{
                backgroundColor: item.bgHex,
                borderColor: item.borderHex,
                color: item.textHex,
              }}
              title={`${item.labelKo} (${item.englishExamples.join(', ')})`}
            >
              <span
                className="mds-pos-legend-dot"
                style={{ backgroundColor: item.borderHex }}
                aria-hidden="true"
              />
              {item.labelKo}
            </span>
          ))}
        </div>

        {/* Selected Capsule Favorite Action Bar */}
        {selectedCapsule && (
          <div className="mds-selected-capsule-bar">
            <div className="mds-card-title-group">
              <span
                className="mds-pastel-badge"
                style={{
                  backgroundColor:
                    (selectedCapsule as NormalizedGrammarTokenCapsule).ssotStyle?.bgHex ??
                    selectedCapsule.pos.pastelHex,
                  border: `1.5px solid ${
                    (selectedCapsule as NormalizedGrammarTokenCapsule).ssotStyle?.borderHex ??
                    '#60A5FA'
                  }`,
                  color:
                    (selectedCapsule as NormalizedGrammarTokenCapsule).ssotStyle?.textHex ??
                    '#0F172A',
                }}
              >
                {(selectedCapsule as NormalizedGrammarTokenCapsule).ssotStyle?.displayLabelKo ??
                  selectedCapsule.row1Label}
              </span>
              <strong>{selectedCapsule.row3Surface.replace(/[\u2066-\u2069]/g, '')}</strong>
              <span className="mds-muted-tag">→ {selectedCapsule.row2Gloss}</span>
              {selectedCapsule.conceptKey && (
                <span className="mds-muted-tag">[{selectedCapsule.conceptKey}]</span>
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
