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
  type GrammarCardTier,
  type GrammarTokenCapsule,
} from '../engine/grammarEngine';
import { goralskiDisplayToSlovakP2g, toSpbEdgeTtsInput } from '../engine/p2gEngines';

interface GrammarVizTabProps {
  selectedBlockId: string;
  currentBundle: MultilingualSentenceBundle;
  packets: Record<string, RenderedBlockPacket>;
  genders: Record<string, GenderSlot>;
  spbClassicShchEnabled: boolean;
  onSelectBlock: (blockId: string) => void;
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
  spbClassicShchEnabled,
  onSelectBlock,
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

  const highlightedConceptKey = selectedCapsule?.conceptKey ?? null;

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
    } else if (selectedBlockId === 'B5') {
      ttsWord = toSpbEdgeTtsInput(cleanSurface, spbClassicShchEnabled);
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
        <button
          type="button"
          className="mds-mini-btn"
          style={{ backgroundColor: tier.cardPastelHex }}
          onClick={onPlayFull}
        >
          {playLabel}
        </button>
      </div>

      <div
        className={`mds-capsule-wrap ${tier.isRtl ? 'rtl' : ''}`}
        dir={tier.isRtl ? 'rtl' : 'ltr'}
      >
        {tier.tokens.map((token) => {
          const isMatch = highlightedConceptKey !== null && token.conceptKey === highlightedConceptKey;
          const isDimmed = highlightedConceptKey !== null && !isMatch;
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

  return (
    <div className="mds-tab-stack">
      {/* Block Selector Bar */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#F9D5E5' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">3단 9줄 문법 시각화 · 10배 크로스 하이라이트</h2>
            <p className="mds-helper-text">
              어느 카드의 단어 캡슐을 눌러도 상·중·하 3단 전체에서 동일 개념이 동시 강조되며 단독 원어 발음이 재생됩니다.
            </p>
          </div>
          {highlightedConceptKey && (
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
                {spec.id} {spec.nameKo}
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
              <span className="mds-muted-tag">[{selectedCapsule.conceptKey}]</span>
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
        targetPacket.displayText !== targetPacket.edgeTtsInputText ? (
          <div className="mds-p2g-box">
            <span className="mds-p2g-label">
              {selectedBlockId === 'B3'
                ? 'UI 폴란드 철자 유지 · 발화 시 sk-SK P2G 전송:'
                : 'SPb 정서법 발음 우회 전송:'}
            </span>
            <code>{targetPacket.edgeTtsInputText}</code>
          </div>
        ) : undefined,
      )}
    </div>
  );
}
