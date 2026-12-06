import { useMemo, useState, type ReactNode } from 'react';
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
import {
  buildArabicMsaPacket,
  buildMoscowStandardPacket,
  goralskiDisplayToSlovakP2g,
  refineArgentineRioplatense,
  toSpbEdgeTtsInput,
} from '../engine/p2gEngines';
import type { SpbEraMode } from '../engine/spbEkanyeP2gEngine';
import { devanagariToKannadaP2g } from '../engine/sanskritKannadaP2gEngine';
import {
  latinDisplayToItalianP2g,
  type LatinPronunciationMode,
} from '../engine/latinItalianP2gEngine';

interface GrammarVizTabProps {
  selectedBlockId: string;
  currentBundle: MultilingualSentenceBundle;
  packets: Record<string, RenderedBlockPacket>;
  genders: Record<string, GenderSlot>;
  spbEraMode: SpbEraMode;
  spbClassicShchEnabled: boolean;
  spbEkanyeEnabled: boolean;
  latinMode: LatinPronunciationMode;
  onSelectBlock: (blockId: string) => void;
  onToggleLatinMode: () => void;
  onPlayPacket: (blockId: string) => void;
  onPlayAuxiliaryText: (
    label: string,
    text: string,
    voice: string,
    fallbackLang: string,
    rate: number,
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
  onSelectBlock,
  onToggleLatinMode,
  onPlayPacket,
  onPlayAuxiliaryText,
  onAddFavoriteWord,
}: GrammarVizTabProps) {
  const [selectedCapsule, setSelectedCapsule] = useState<GrammarTokenCapsule | null>(null);
  const [favSavedToast, setFavSavedToast] = useState<string | null>(null);

  const targetSpec = getBlockSpec(selectedBlockId);
  const targetPacket = packets[selectedBlockId];

  const viz = useMemo(() => {
    if (!targetPacket) return null;
    return buildThreeTierGrammarViz(selectedBlockId, currentBundle, targetPacket);
  }, [selectedBlockId, currentBundle, targetPacket]);

  if (!viz || !targetPacket) return null;

  const isSecondaryBatch = (genders[selectedBlockId] ?? 'primary') === 'secondary';
  const koVoice = isSecondaryBatch ? AUX_VOICES.koSecondary : AUX_VOICES.koPrimary;
  const zhVoice = isSecondaryBatch ? AUX_VOICES.zhSecondary : AUX_VOICES.zhPrimary;
  const topPivotBlock = selectedBlockId === 'B8' ? getBlockSpec('B9') : getBlockSpec('B8');
  const topPivotVoice =
    (genders[topPivotBlock.id] ?? 'primary') === 'primary'
      ? topPivotBlock.primaryVoice
      : topPivotBlock.secondaryVoice;
  const topPivotText =
    selectedBlockId === 'B8' ? currentBundle.englishUkText : currentBundle.englishUsText;

  const allTabTokens = [
    ...viz.topEnglishTier.tokens,
    ...viz.middleKoreanTier.tokens,
    ...viz.bottomTargetTier.tokens,
  ];
  const matchedTokenIds = findCrossTabMatches(selectedCapsule, allTabTokens);
  const hasHighlight = selectedCapsule !== null;

  const resolveSoloAudioForCapsule = (token: GrammarTokenCapsule) => {
    const cleanSurface = token.row3Surface.replace(/[\u2066-\u2069]/g, '').trim();
    if (token.tierId === 'TOP_EN') {
      return {
        blockId: topPivotBlock.id,
        edgeTtsText: cleanSurface,
        voice: topPivotVoice,
        fallbackLang: topPivotBlock.fallbackLang,
        rate: topPivotBlock.defaultRate,
      };
    }
    if (token.tierId === 'MID_KO') {
      return {
        blockId: 'KO',
        edgeTtsText: cleanSurface,
        voice: koVoice,
        fallbackLang: 'ko-KR',
        rate: 1.0,
      };
    }
    let ttsWord = cleanSurface;
    if (selectedBlockId === 'B3') {
      ttsWord = goralskiDisplayToSlovakP2g(cleanSurface);
    } else if (selectedBlockId === 'B4') {
      ttsWord = buildMoscowStandardPacket(cleanSurface).edgeTtsInputText;
    } else if (selectedBlockId === 'B5') {
      ttsWord = toSpbEdgeTtsInput(
        cleanSurface,
        spbClassicShchEnabled,
        spbEraMode,
        spbEkanyeEnabled,
      );
    } else if (selectedBlockId === 'B7') {
      ttsWord = buildArabicMsaPacket(cleanSurface).edgeTtsInputText;
    } else if (selectedBlockId === 'B10') {
      ttsWord = devanagariToKannadaP2g(cleanSurface);
    } else if (selectedBlockId === 'B11') {
      ttsWord = latinDisplayToItalianP2g(cleanSurface, latinMode);
    } else if (selectedBlockId === 'B14') {
      ttsWord = refineArgentineRioplatense(cleanSurface).edgeTtsInputText;
    }
    return {
      blockId: selectedBlockId,
      edgeTtsText: ttsWord,
      voice: targetPacket.voice,
      fallbackLang: targetSpec.fallbackLang,
      rate: targetPacket.playbackRate,
    };
  };

  const handleCapsuleClick = (token: GrammarTokenCapsule) => {
    setSelectedCapsule(token);
    setFavSavedToast(null);
    const solo = resolveSoloAudioForCapsule(token);
    onPlayAuxiliaryText(
      `단어: ${token.row3Surface.replace(/[\u2066-\u2069]/g, '')}`,
      solo.edgeTtsText,
      solo.voice,
      solo.fallbackLang,
      solo.rate,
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

  const renderTierCard = (
    tier: GrammarCardTier,
    onPlayFull: () => void,
    playLabel: string,
    extraHeaderActions?: ReactNode,
    extraFooter?: ReactNode,
  ) => (
    <section
      className="mds-panel mds-grammar-tier-card"
      style={{ ['--card-pastel' as string]: tier.cardPastelHex }}
    >
      <div className="mds-row-between mds-wrap-gap">
        <div>
          <h3 className="mds-section-title">{tier.title}</h3>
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

      <div
        className={`mds-capsule-wrap ${tier.isRtl ? 'rtl' : ''}`}
        dir={tier.isRtl ? 'rtl' : 'ltr'}
      >
        {tier.tokens.map((token) => {
          const isMatch = hasHighlight && matchedTokenIds.has(token.id);
          const isDimmed = hasHighlight && !isMatch;
          const isExact = selectedCapsule?.id === token.id;

          return (
            <button
              key={token.id}
              type="button"
              className={`mds-grammar-capsule ${isMatch ? 'cross-highlighted' : ''} ${isDimmed ? 'cross-dimmed' : ''} ${isExact ? 'exact-selected' : ''}`}
              style={{ ['--pos-pastel' as string]: token.pos.pastelHex }}
              onClick={() => handleCapsuleClick(token)}
              aria-label={`${token.row3Surface}, ${token.row1Label}, ${token.row2Gloss}`}
            >
              <span className="mds-cap-row1">{token.row1Label}</span>
              <span className="mds-cap-row2">{token.row2Gloss}</span>
              <span className="mds-cap-row3" dir={token.isRtl ? 'rtl' : 'ltr'}>
                {token.row3Surface}
              </span>
            </button>
          );
        })}
      </div>

      {extraFooter}
    </section>
  );

  const p2gCaption =
    selectedBlockId === 'B3'
      ? 'UI 폴란드 철자 유지 · 발화 시 sk-SK P2G 전송:'
      : selectedBlockId === 'B4'
        ? 'UI 정서법 유지 · 발화 시 모스크바 [ʂn] P2G 전송:'
        : selectedBlockId === 'B5'
          ? 'UI 정서법 유지 · 발화 시 SPb 정통 에까니예(ьэ/йэ) · ч-н P2G 전송:'
          : selectedBlockId === 'B10'
            ? 'UI 데바나가리 유지 · 발화 시 kn-IN 칸나다(+0x0380) P2G 전송:'
            : selectedBlockId === 'B11'
              ? `UI 라틴 문자 유지 · 발화 시 it-IT ${latinMode === 'classical' ? '고전' : '교회'} P2G 전송:`
              : 'Edge TTS P2G 전송:';

  return (
    <div className="mds-tab-stack">
      {/* Block Selector Bar (All 16 Blocks) */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#F9D5E5' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">3단 9줄 문법 시각화 · 10배 크로스 하이라이트 (16블록)</h2>
            <p className="mds-helper-text">
              B2/B3(폴란드 7격), B4/B5(러시아 6격), B10(산스크리트 8격), B11(라틴 6격)은 완전 단어(Full Word) 보존 · 캡슐 탭 시 단독 원어 발화!
            </p>
          </div>
          {hasHighlight && (
            <button
              type="button"
              className="mds-mini-btn"
              style={{ backgroundColor: '#FFF0C2' }}
              onClick={() => {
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
                  onSelectBlock(spec.id);
                  setSelectedCapsule(null);
                }}
              >
                {spec.id} {spec.deckTitle}
              </button>
            );
          })}
        </div>

        {/* Selected Capsule Favorite Action Bar */}
        {selectedCapsule && (
          <div className="mds-selected-capsule-bar">
            <div className="mds-card-title-group">
              <span
                className="mds-pastel-badge"
                style={{ backgroundColor: selectedCapsule.pos.pastelHex }}
              >
                {selectedCapsule.row1Label}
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

      {/* Tier 1: Top English Pivot */}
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
      )}

      {/* Tier 2: Middle Korean + Attached Simplified Chinese Edge TTS Bar */}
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
      )}

      {/* Tier 3: Bottom Target Block */}
      {renderTierCard(
        viz.bottomTargetTier,
        () => onPlayPacket(selectedBlockId),
        `▶ ${selectedBlockId} 전체 발음`,
        selectedBlockId === 'B11' ? (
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
