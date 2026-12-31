import React, { useMemo } from 'react';
import type {
  BlockSpec,
  GenderSlot,
  RenderedBlockPacket,
} from '../engine/mdsSpecs';
import type { LatinPronunciationMode } from '../engine/latinItalianP2gEngine';
import { buildTajikUzIpaPacket } from '../engines/new_dialects/newDialectsP2gCompiler';

export interface LanguageBlockCardProps {
  spec: BlockSpec;
  packet: RenderedBlockPacket;
  slot: GenderSlot;
  isPlaying: boolean;
  isSelected: boolean;
  showP2gDebug: boolean;
  latinMode: LatinPronunciationMode;
  p2gBoxLabel: string;
  uzbekTajikEnabled?: boolean;
  tajikCompanionText?: string;
  isLoadingTajik?: boolean;
  onToggleLatinMode: () => void;
  onToggleUzbekTajik?: () => void;
  onSpeakTajikCompanion?: (tajikText: string) => void;
  onCompareUzbekVsTajik?: (tajikText: string) => void;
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
    uzbekTajikEnabled = false,
    tajikCompanionText,
    isLoadingTajik = false,
    onToggleLatinMode,
    onToggleUzbekTajik,
    onSpeakTajikCompanion,
    onCompareUzbekVsTajik,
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
    const isChagataiSlot = spec.id === 'N11';
    const isUzbekSlot = spec.id === 'B24';

    const tajikPacket = useMemo(() => {
      if (!isUzbekSlot || !uzbekTajikEnabled || !tajikCompanionText?.trim()) return null;
      return buildTajikUzIpaPacket(tajikCompanionText);
    }, [isUzbekSlot, tajikCompanionText, uzbekTajikEnabled]);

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
            {isUzbekSlot && onToggleUzbekTajik && (
              <button
                type="button"
                className="mds-mini-btn"
                style={{
                  backgroundColor: uzbekTajikEnabled ? '#E8D5FF' : '#E2E8F0',
                  color: '#1A1D24',
                  fontWeight: uzbekTajikEnabled ? 700 : 600,
                }}
                aria-pressed={uzbekTajikEnabled}
                onClick={onToggleUzbekTajik}
                aria-label="우즈벡어 슬롯 내 타지키스탄어 대조 표시 전환"
                data-testid="uzbek_slot_tajik_on"
              >
                {uzbekTajikEnabled ? '🇹🇯 타지키스탄어 ON' : '🇹🇯 타지키스탄어 OFF'}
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
          lang={isChagataiSlot ? 'chg' : undefined}
          data-testid={`${spec.id.toLowerCase()}_display_text`}
        >
          {packet.displayText}
        </div>

        {isChagataiSlot && (packet.stressedText || packet.edgeTtsInputText) && (
          <div className="mds-p2g-box" data-testid="n11_chagatai_uzbek_basis">
            <span className="mds-p2g-label">
              🏛️ 16세기 고전 차가타이 전사 (나보이·바부르나마 규범 · uz-UZ 0.90x 낭독 Speech):
            </span>
            <code lang="chg">{packet.stressedText || packet.edgeTtsInputText}</code>
          </div>
        )}

        {packet.ipaText && <div className="mds-ipa-line">IPA: {packet.ipaText}</div>}

        {!isChagataiSlot && (showP2gDebug || hasP2gDiff) && hasP2gDiff && (
          <div className="mds-p2g-box">
            <span className="mds-p2g-label">{p2gBoxLabel}</span>
            <code>{packet.edgeTtsInputText}</code>
          </div>
        )}

        {isUzbekSlot && uzbekTajikEnabled && (
          <div
            className="mds-b07-word-detail"
            style={{
              marginTop: 10,
              borderLeft: '4px solid #A78BFA',
            }}
            data-testid="b24_tajik_companion_panel"
          >
            <div className="mds-row-between mds-wrap-gap" style={{ marginBottom: 6 }}>
              <div className="mds-card-title-group">
                <span className="mds-pastel-badge" style={{ backgroundColor: '#E8D5FF' }}>
                  🇹🇯 타지키스탄어 (Тоҷикӣ · tg)
                </span>
                <span className="mds-muted-tag">
                  우즈벡어 대조 활성 · uz-UZ 1:1 IPA (0.94x)
                </span>
              </div>
              <div className="mds-card-actions">
                {tajikPacket && onSpeakTajikCompanion && (
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#E8D5FF', color: '#1A1D24' }}
                    onClick={() => onSpeakTajikCompanion(tajikPacket.displayText)}
                    data-testid="b24_tajik_play_btn"
                  >
                    ▶ 🇹🇯 타지크어 듣기
                  </button>
                )}
                {tajikPacket && onCompareUzbekVsTajik && (
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#C4FAF8', color: '#1A1D24' }}
                    onClick={() => onCompareUzbekVsTajik(tajikPacket.displayText)}
                    data-testid="b24_uzbek_tajik_compare_btn"
                  >
                    ⚖️ 우즈벡→타지크 귀비교
                  </button>
                )}
              </div>
            </div>

            {isLoadingTajik ? (
              <p className="mds-helper-text" style={{ margin: '4px 0' }}>
                ⏳ 타지키스탄어(tg) 번역을 불러오는 중입니다...
              </p>
            ) : tajikPacket ? (
              <>
                <div
                  className="mds-block-display-text"
                  lang="tg"
                  style={{ marginBottom: 6 }}
                  data-testid="b24_tajik_display_text"
                >
                  {tajikPacket.displayText}
                </div>
                <div className="mds-p2g-box">
                  <span className="mds-p2g-label">
                    타지크 키릴 UI → uz-UZ 1:1 IPA &amp; 두샨베 억양 P2G:
                  </span>
                  <code data-testid="b24_tajik_p2g_text">{tajikPacket.edgeTtsInputText}</code>
                </div>
              </>
            ) : (
              <p className="mds-helper-text" style={{ margin: '4px 0' }}>
                번역을 실행하면 타지키스탄어(tg) 대조문과 음성이 즉시 표시됩니다.
              </p>
            )}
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
