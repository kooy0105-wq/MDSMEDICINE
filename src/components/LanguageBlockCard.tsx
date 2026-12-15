import React from 'react';
import type {
  BlockSpec,
  GenderSlot,
  RenderedBlockPacket,
} from '../engine/mdsSpecs';
import type { LatinPronunciationMode } from '../engine/latinItalianP2gEngine';

export interface LanguageBlockCardProps {
  spec: BlockSpec;
  packet: RenderedBlockPacket;
  slot: GenderSlot;
  isPlaying: boolean;
  isSelected: boolean;
  showP2gDebug: boolean;
  latinMode: LatinPronunciationMode;
  p2gBoxLabel: string;
  onToggleLatinMode: () => void;
  onToggleGender: (blockId: string) => void;
  onStart3StepCycle: (blockId: string) => void;
  onOpenGrammarForBlock: (blockId: string) => void;
  onPlayPacket: (blockId: string) => void;
}

/**
 * Galaxy A35 제3보호층 — React.memo 적용 25블록 개별 언어 카드
 * 재생 중 블록 상태(playingBlockId) 변경 시 전체 25개 카드 리렌더링을 방지해
 * A35 WebView 프레임 드롭 및 UI 버벅임을 최소화한다.
 */
export const LanguageBlockCard: React.FC<LanguageBlockCardProps> = React.memo(
  ({
    spec,
    packet,
    slot,
    isPlaying,
    isSelected,
    showP2gDebug,
    latinMode,
    p2gBoxLabel,
    onToggleLatinMode,
    onToggleGender,
    onStart3StepCycle,
    onOpenGrammarForBlock,
    onPlayPacket,
  }) => {
    const isGenderLocked = spec.genderLocked === 'female';
    const genderLabel = isGenderLocked
      ? '♀ 여성 고정'
      : slot === 'primary'
        ? `1순위 ${spec.primarySymbol}`
        : `2순위 ${spec.secondarySymbol}`;
    const hasP2gDiff = packet.displayText !== packet.edgeTtsInputText;

    return (
      <article
        className={`mds-block-card ${isPlaying ? 'playing' : ''} ${isSelected ? 'selected' : ''}`}
        style={{ ['--card-pastel' as string]: spec.pastelHex }}
      >
        <div className="mds-row-between mds-wrap-gap">
          <div className="mds-card-title-group">
            <span className="mds-pastel-badge" style={{ backgroundColor: spec.pastelHex }}>
              {spec.flag ? `${spec.flag} ` : ''}
              {spec.gridSlot}
            </span>
            <strong>{spec.nameKo}</strong>
            <span className="mds-muted-tag">{spec.nativeSubtitle}</span>
            {spec.isCrownSanctuary && (
              <span className="mds-pastel-badge" style={{ backgroundColor: '#F5C542' }}>
                👑 49왕관 성역
              </span>
            )}
            {spec.p2gBadgeText && (
              <span className="mds-pastel-badge" style={{ backgroundColor: '#FFF0C2' }}>
                {spec.p2gBadgeText}
              </span>
            )}
          </div>

          <div className="mds-card-actions">
            {spec.id === 'B18' && (
              <button
                type="button"
                className="mds-mini-btn"
                style={{ backgroundColor: '#F4C2C2' }}
                onClick={onToggleLatinMode}
                aria-label="라틴어 고전 또는 교회 발음 모드 전환"
              >
                {latinMode === 'classical' ? '고전→교회' : '교회→고전'}
              </button>
            )}
            <button
              type="button"
              className="mds-mini-btn"
              style={{
                backgroundColor: isGenderLocked ? '#FFE4EC' : '#D6E6F2',
                opacity: isGenderLocked ? 0.85 : 1,
                cursor: isGenderLocked ? 'not-allowed' : 'pointer',
              }}
              disabled={isGenderLocked}
              onClick={() => {
                if (!isGenderLocked) onToggleGender(spec.id);
              }}
              aria-label={
                isGenderLocked
                  ? `${spec.nameKo} 여성 화자 고정`
                  : `${spec.nameKo} 성별 전환`
              }
            >
              {genderLabel}
            </button>
            <button
              type="button"
              className="mds-mini-btn"
              style={{ backgroundColor: '#DFD3FF' }}
              onClick={() => onStart3StepCycle(spec.id)}
              aria-label={`${spec.nameKo} 3단 체화 사이클 재생`}
            >
              🧠 3단
            </button>
            <button
              type="button"
              className="mds-mini-btn"
              style={{ backgroundColor: '#F9D5E5' }}
              onClick={() => onOpenGrammarForBlock(spec.id)}
              aria-label={`${spec.nameKo} 문법 시각화 열기`}
            >
              🧩 문법
            </button>
            <button
              type="button"
              className="mds-mini-btn"
              style={{ backgroundColor: spec.pastelHex }}
              onClick={() => onPlayPacket(spec.id)}
              aria-label={`${spec.nameKo} 음성 재생`}
            >
              {isPlaying ? '🔊 재생중' : '▶ 듣기'}
            </button>
          </div>
        </div>

        <div
          className={`mds-block-display-text ${spec.isRtl ? 'rtl' : ''}`}
          dir={spec.isRtl ? 'rtl' : 'ltr'}
        >
          {packet.displayText}
        </div>

        {packet.ipaText && <div className="mds-ipa-line">IPA: {packet.ipaText}</div>}

        {(showP2gDebug || hasP2gDiff) && hasP2gDiff && (
          <div className="mds-p2g-box">
            <span className="mds-p2g-label">{p2gBoxLabel}</span>
            <code>{packet.edgeTtsInputText}</code>
          </div>
        )}

        <div className="mds-card-meta-footer">
          <span>화자: {packet.voice}</span>
          <span>
            {spec.useSharpCrispEq
              ? `배속 ${packet.playbackRate.toFixed(2)}x · ⚡ 날카로운 고역 EQ (+2.5dB 2.8kHz)`
              : `배속: ${packet.playbackRate.toFixed(2)}x · ${spec.scriptLabel}`}
          </span>
        </div>
      </article>
    );
  },
);

LanguageBlockCard.displayName = 'LanguageBlockCard';
