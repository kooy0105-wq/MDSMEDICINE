import React, { useEffect, useMemo, useState } from 'react';
import {
  compilePodhaleGoralSentence,
  type GoralWordCoachBreakdown,
} from '../engines/goral/podhaleGoralCompiler';
import type { GenderSlot } from '../engine/mdsSpecs';

export interface B05PodhaleGoralCoachCardProps {
  polishSourceText: string;             // 번역된 표준 폴란드어 문장 (프리셋 & 자유입력 모두)
  standardPolishReferenceText?: string; // B03 표준 폴란드어 귀비교용 참조 (읽기 전용)
  genderSlot?: GenderSlot;
  activeVoice?: string;
  playbackRate?: number;
  isSelected?: boolean;
  isPlaying?: boolean;
  isCached?: boolean;
  onToggleGender?: () => void;
  onSpeakGoralText: (p2gText: string, displayText: string) => Promise<void> | void;
  onComparePolishVsGoral?: () => Promise<void> | void;
  onOpenGrammarTab?: () => void;
  onRun3StepCycle?: (p2gText: string, displayText: string) => Promise<void> | void;
}

export const B05PodhaleGoralCoachCard: React.FC<B05PodhaleGoralCoachCardProps> = React.memo(({
  polishSourceText,
  standardPolishReferenceText,
  genderSlot = 'primary',
  activeVoice = 'sk-SK-LukasNeural',
  playbackRate = 0.97,
  isSelected = false,
  isPlaying = false,
  isCached = false,
  onToggleGender,
  onSpeakGoralText,
  onComparePolishVsGoral,
  onOpenGrammarTab,
  onRun3StepCycle,
}) => {
  const [selectedWordIdx, setSelectedWordIdx] = useState<number>(0);
  const [showCoachDrawer, setShowCoachDrawer] = useState<boolean>(true);
  const [isComparing, setIsComparing] = useState<boolean>(false);

  useEffect(() => {
    setSelectedWordIdx(0);
  }, [polishSourceText]);

  const packet = useMemo(
    () => compilePodhaleGoralSentence(polishSourceText),
    [polishSourceText],
  );

  const activeWord: GoralWordCoachBreakdown | undefined =
    packet.wordBreakdowns[selectedWordIdx] ?? packet.wordBreakdowns[0];

  const handleCompareClick = async () => {
    if (isComparing || !onComparePolishVsGoral) return;
    setIsComparing(true);
    try {
      await onComparePolishVsGoral();
    } finally {
      setIsComparing(false);
    }
  };

  const genderLabel = genderSlot === 'primary' ? '♂ Lukas' : '♀ Viktoria';
  const voiceShort = activeVoice.replace('Neural', '');

  return (
    <article
      className={`mds-b07-card ${isSelected ? 'selected' : ''} ${isPlaying ? 'playing' : ''}`}
      data-testid="b05_podhale_goral_coach_card"
    >
      {/* 헤더: 포드할레 타트라 산악 구랄 코치 배지 + 화자 토글 */}
      <div className="mds-b07-header">
        <div className="mds-b07-title-col">
          <div className="mds-b07-title-row">
            <span className="mds-b07-id-badge">B05</span>
            <h3 className="mds-b07-title">
              폴란드 구랄 사투리 ★{' '}
              <span className="mds-b07-title-sub">(포드할레 타트라 산악 코치)</span>
            </h3>
            {isCached && <span className="mds-b07-cache-pill">⚡캐시</span>}
          </div>
          <p className="mds-b07-subtitle">
            Gwara podhalańska · {voiceShort} ({playbackRate.toFixed(2)}x) · 마주르제니에 · 어말 -k · 첫음절 산악 강세 7단계 컴파일
          </p>
        </div>

        <div className="mds-b07-header-right">
          <span className="mds-b07-rule-count-badge">
            규칙 {packet.activeRuleCount}건 발동
          </span>
          {onToggleGender && (
            <button
              type="button"
              className="mds-b07-gender-btn"
              onClick={onToggleGender}
              title="B05 화자 성별 전환 (sk-SK-LukasNeural ♂ / sk-SK-ViktoriaNeural ♀)"
              data-testid="b05_gender_toggle_btn"
            >
              {genderLabel}
            </button>
          )}
        </div>
      </div>

      {/* 핵심 3단 전광판: ① 구랄 전광판(순수 폴란드 철자) -> ② 첫음절 산악 강세 -> ③ sk-SK TTS P2G */}
      <div className="mds-b07-three-stage">
        <div className="mds-b07-stage-row">
          <span className="mds-b07-stage-pill pill-display">
            ① 포드할레 구랄 전광판 (100% 폴란드 알파벳 정서법)
          </span>
          <p
            className="mds-b07-stage-text text-display"
            lang="pl"
            data-testid="b05_display_text"
          >
            {packet.displayText}
          </p>
        </div>

        <div className="mds-b07-stage-row stage-divider">
          <span className="mds-b07-stage-pill pill-stressed">
            ② 첫음절 산악 강세문장 (ˈ 첫음절 강세 &amp; 전치사 강세전이)
          </span>
          <p
            className="mds-b07-stage-text text-stressed"
            lang="pl"
            data-testid="b05_stressed_text"
          >
            {packet.stressedText}
          </p>
        </div>

        <div className="mds-b07-stage-row stage-divider">
          <span className="mds-b07-stage-pill pill-p2g">
            ③ TTS읽힘문장 (sk-SK-LukasNeural 첫음절 강세 P2G)
          </span>
          <p
            className="mds-b07-stage-text text-p2g"
            lang="sk"
            data-testid="b05_tts_p2g_text"
          >
            {packet.ttsP2gText}
          </p>
        </div>
      </div>

      {/* 액션 버튼 행 */}
      <div className="mds-b07-action-row">
        <button
          type="button"
          onClick={() => void onSpeakGoralText(packet.ttsP2gText, packet.displayText)}
          className="mds-b07-action-btn btn-play"
          data-testid="b05_play_button"
        >
          {isPlaying ? '🔊 구랄 재생 중...' : '▶ 구랄 사투리 듣기'}
        </button>
        {onRun3StepCycle && (
          <button
            type="button"
            onClick={() => void onRun3StepCycle(packet.ttsP2gText, packet.displayText)}
            className="mds-b07-action-btn btn-cycle"
            data-testid="b05_3step_cycle_button"
          >
            🧠 3단 체화
          </button>
        )}
        {onComparePolishVsGoral && (
          <button
            type="button"
            onClick={() => void handleCompareClick()}
            disabled={isComparing}
            className="mds-b07-action-btn btn-compare"
            title={
              standardPolishReferenceText
                ? `표준 폴란드어(${standardPolishReferenceText}) → 구랄 사투리 연속 비교`
                : '표준 폴란드어(B03) → 구랄 사투리(B05) 연속 귀비교'
            }
            data-testid="b05_compare_polish_goral_button"
          >
            {isComparing ? '⚖️ 비교 재생 중...' : '⚖️ 표준 폴란드→구랄 귀비교'}
          </button>
        )}
        {onOpenGrammarTab && (
          <button
            type="button"
            onClick={onOpenGrammarTab}
            className="mds-b07-action-btn btn-grammar"
            data-testid="b05_open_grammar_button"
          >
            🧩 문법
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowCoachDrawer((v) => !v)}
          className="mds-b07-action-btn btn-drawer"
          data-testid="b05_coach_drawer_toggle"
        >
          {showCoachDrawer ? '구랄 코치 접기' : '구랄 코치 펼치기'}
        </button>
      </div>

      {/* 포드할레 현지인 1:1 단어별 첫음절 강세·음운 코칭 드로어 */}
      {showCoachDrawer && (
        <div className="mds-b07-coach-drawer">
          <div className="mds-b07-coach-heading">
            🏔️ 포드할레 타트라 산악 구랄 단어별 음운·강세 1:1 레슨 — 단어를 누르면 해당 단어만 구랄 발음으로 들려줍니다
          </div>

          {/* 단어 칩 목록 */}
          <div className="mds-b07-word-chips">
            {packet.wordBreakdowns.map((wb, idx) => {
              const hasRule = wb.rulesTriggered.length > 0;
              const isChipSelected = idx === selectedWordIdx;
              return (
                <button
                  key={`${wb.uiWord}_${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedWordIdx(idx);
                    void onSpeakGoralText(wb.ttsP2gWord, wb.uiWord);
                  }}
                  className={`mds-b07-word-chip ${
                    isChipSelected ? 'chip-selected' : hasRule ? 'chip-rule' : 'chip-plain'
                  }`}
                  lang="pl"
                >
                  <span>{wb.stressedWord}</span>
                  {wb.ttsP2gWord !== wb.uiWord && (
                    <span className="mds-b07-word-arrow"> → {wb.ttsP2gWord}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 선택된 단어의 상세 강세 & 포드할레 규칙 카드 */}
          {activeWord && (
            <div className="mds-b07-word-detail">
              <div className="mds-b07-word-detail-top">
                <span className="mds-b07-word-detail-title" lang="pl">
                  {activeWord.stressedWord}{' '}
                  <span className="mds-b07-word-detail-tts">
                    → TTS: {activeWord.ttsP2gWord}
                  </span>
                </span>
                <span className="mds-b07-stress-pos-badge">
                  {activeWord.isProcliticShift
                    ? '전치사 강세전이 (ˈ접어+명사)'
                    : activeWord.syllableCount >= 2
                      ? `제1음절 산악 강세 (${activeWord.syllableCount}음절)`
                      : '단음절 어휘'}
                </span>
              </div>

              {activeWord.rulesTriggered.length > 0 && (
                <div className="mds-b07-rule-badges">
                  {activeWord.rulesTriggered.map((r, rIdx) => (
                    <span
                      key={`${r.ruleCode}_${rIdx}`}
                      style={{ backgroundColor: r.pastelHex }}
                      className="mds-b07-rule-badge"
                    >
                      {r.ruleCode}: {r.shortTag}
                    </span>
                  ))}
                </div>
              )}

              <p className="mds-b07-coach-tip">💬 {activeWord.nativeCoachTip}</p>
            </div>
          )}
        </div>
      )}
    </article>
  );
});

B05PodhaleGoralCoachCard.displayName = 'B05PodhaleGoralCoachCard';
