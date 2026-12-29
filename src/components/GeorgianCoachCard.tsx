// MDSMEDICINE · 쥐룡기어 V1.04 — 🇬🇪 조지아어 (ქართული · N47 / #45) 음헤드룰리 5단 코치 패널
// - ① 조지아어 원문 (음헤드룰리 ქართული)
// - ② 방출음(k'/t'/p'/ts'/ch'/q')·구개수음(gh/kh) 라틴 전사 & 한글 발음 코치
// - ③ TTS 최종 발화문 (ka-GE-GiorgiNeural / ka-GE-EkaNeural · 0.96x · 240자 무끊김)
// - 1:1 조지아어 단어 칩 단독 TTS 발화 + 전역 [📦 모든 사투리 코치 접기] 완벽 동기화

import React, { useEffect, useMemo, useState } from 'react';
import {
  compileGeorgianCoachPacket,
  GEORGIAN_PRIMARY_VOICE,
  GEORGIAN_SECONDARY_VOICE,
  type GeorgianWordChip,
} from '../engines/georgian/georgianMkhedruliCoachEngine';
import type { GenderSlot } from '../engine/mdsSpecs';
import { stopAllVoicePlayback } from '../engine/edgeAudioService';

export interface GeorgianCoachCardProps {
  georgianSourceText: string;
  allCoachesCollapsed?: boolean;
  genderSlot?: GenderSlot;
  activeVoice: string;
  playbackRate: number;
  isSelected?: boolean;
  isPlaying?: boolean;
  isCached?: boolean;
  onToggleGender?: () => void;
  onSpeakGeorgianText: (
    ttsText: string,
    displayText: string,
  ) => Promise<void> | void;
  onOpenGrammarTab?: () => void;
  onRun3StepCycle?: (ttsText: string, displayText: string) => Promise<void> | void;
}

export const GeorgianCoachCard: React.FC<GeorgianCoachCardProps> = React.memo(({
  georgianSourceText,
  allCoachesCollapsed = false,
  genderSlot = 'primary',
  activeVoice,
  playbackRate,
  isSelected = false,
  isPlaying = false,
  isCached = false,
  onToggleGender,
  onSpeakGeorgianText,
  onOpenGrammarTab,
  onRun3StepCycle,
}) => {
  const [selectedWordIdx, setSelectedWordIdx] = useState<number>(0);
  const [showCoachDrawer, setShowCoachDrawer] = useState<boolean>(true);
  const [isCoachCollapsed, setIsCoachCollapsed] = useState<boolean>(allCoachesCollapsed);
  const [isDirectLoading, setIsDirectLoading] = useState<boolean>(false);

  // 전역 [📦 모든 사투리 코치 접기/펼치기] 토글과 즉시 동기화
  useEffect(() => {
    setIsCoachCollapsed(allCoachesCollapsed);
  }, [allCoachesCollapsed]);

  const compiled = useMemo(
    () => compileGeorgianCoachPacket(georgianSourceText),
    [georgianSourceText],
  );

  useEffect(() => {
    setSelectedWordIdx(0);
  }, [georgianSourceText]);

  useEffect(() => {
    setIsDirectLoading(false);
  }, [genderSlot]);

  const activeChip: GeorgianWordChip | undefined =
    compiled.chips[selectedWordIdx] ?? compiled.chips[0];

  const handleGenderToggleClick = () => {
    stopAllVoicePlayback();
    setIsDirectLoading(false);
    onToggleGender?.();
  };

  const handleDirectSpeakClick = async () => {
    setIsDirectLoading(true);
    try {
      await onSpeakGeorgianText(compiled.speechText, compiled.rawMkhedruli);
    } finally {
      setIsDirectLoading(false);
    }
  };

  const isDirectPlaying = isDirectLoading || isPlaying;
  const voiceShort = activeVoice.replace('Neural', '');
  const genderLabel = genderSlot === 'primary' ? '♂ Giorgi' : '♀ Eka';

  return (
    <article
      className={`mds-b07-card ${isSelected ? 'selected' : ''} ${isPlaying ? 'playing' : ''}`}
      data-testid="ka_georgian_coach_card"
    >
      {/* 헤더: N47 배지 + 제목 + 방출음/구개수음 카운트 + 성별 토글 + 개별 접기 */}
      <div className="mds-b07-header">
        <div className="mds-b07-title-col">
          <div className="mds-b07-title-row">
            <span className="mds-b07-id-badge">N47</span>
            <h3 className="mds-b07-title">
              🇬🇪 조지아어 (ქართული){' '}
              <span className="mds-b07-title-sub">(음헤드룰리 · 코카서스 카르트벨리)</span>
            </h3>
            {isCached && <span className="mds-b07-cache-pill">⚡캐시</span>}
          </div>
          <p className="mds-b07-subtitle">
            ქართული ენა (Mkhedruli) · {voiceShort} ({playbackRate.toFixed(2)}x) · 240자 무끊김 · 방출음·구개수음 코치
          </p>
        </div>

        <div className="mds-b07-header-right">
          <span className="mds-b07-rule-count-badge" data-testid="ka_phonetic_count_badge">
            방출음 {compiled.ejectiveCount} · 구개수음 {compiled.uvularCount}
          </span>
          {onToggleGender && (
            <button
              type="button"
              className="mds-b07-gender-btn"
              onClick={handleGenderToggleClick}
              title={`N47 조지아어 화자 전환 (${GEORGIAN_PRIMARY_VOICE} / ${GEORGIAN_SECONDARY_VOICE})`}
              data-testid="ka_gender_toggle_btn"
            >
              {genderLabel}
            </button>
          )}
          <button
            type="button"
            className="mds-b07-gender-btn"
            onClick={() => setIsCoachCollapsed((prev) => !prev)}
            aria-expanded={!isCoachCollapsed}
            data-testid="ka_panel_collapse_btn"
          >
            {isCoachCollapsed ? '📂 펼치기' : '📦 접기'}
          </button>
        </div>
      </div>

      {/* 접힘 상태: 1줄 음헤드룰리 원문 + 즉시 듣기 버튼 */}
      {isCoachCollapsed ? (
        <div className="mds-b07-action-row" style={{ marginTop: '6px' }}>
          <p
            className="mds-b07-stage-text text-stressed"
            lang="ka-GE"
            style={{ flex: 1, margin: 0 }}
            data-testid="ka_collapsed_preview"
          >
            {compiled.rawMkhedruli}
          </p>
          <button
            type="button"
            onClick={() => void handleDirectSpeakClick()}
            className="mds-b07-action-btn btn-play"
            data-testid="ka_collapsed_play_btn"
          >
            {isDirectPlaying ? '🔊 재생 중...' : '▶ 현지인 듣기'}
          </button>
        </div>
      ) : (
        <>
          {/* 핵심 3단 비교 박스: ① 조지아어 원문 -> ② 방출음·구개수음 라틴 전사 & 한글 발음 코치 -> ③ TTS 최종 발화문 */}
          <div className="mds-b07-three-stage">
            <div className="mds-b07-stage-row">
              <span className="mds-b07-stage-pill pill-display">
                ① 조지아어 원문 (음헤드룰리 ქართული)
              </span>
              <p
                className="mds-b07-stage-text text-display"
                lang="ka-GE"
                data-testid="ka_mkhedruli_text"
              >
                {compiled.rawMkhedruli}
              </p>
            </div>

            <div className="mds-b07-stage-row stage-divider">
              <span className="mds-b07-stage-pill pill-stressed">
                ② 방출음(k&apos;/t&apos;/p&apos;/ts&apos;/ch&apos;/q&apos;)·구개수음(gh/kh) 라틴 전사 &amp; 한글 발음 코치
              </span>
              <p
                className="mds-b07-stage-text text-stressed"
                data-testid="ka_latin_transcription"
              >
                {compiled.latinTranscription}
              </p>
              <p
                className="mds-b07-coach-tip"
                style={{ marginTop: '4px' }}
                data-testid="ka_korean_pronunciation"
              >
                🇰🇷 한글 발음 코치: {compiled.koreanPronunciation}
              </p>
            </div>

            <div className="mds-b07-stage-row stage-divider">
              <span className="mds-b07-stage-pill pill-p2g">
                ③ TTS 최종 발화문 ({voiceShort} · {playbackRate.toFixed(2)}x · 240자 무끊김)
              </span>
              <p
                className="mds-b07-stage-text text-p2g"
                lang="ka-GE"
                data-testid="ka_tts_speech_text"
              >
                {compiled.speechText}
              </p>
            </div>
          </div>

          {/* 액션 버튼 바 */}
          <div className="mds-b07-action-row">
            <button
              type="button"
              onClick={() => void handleDirectSpeakClick()}
              className="mds-b07-action-btn btn-play"
              data-testid="ka_play_button"
            >
              {isDirectPlaying ? '🔊 현지인 재생 중...' : '▶ 현지인 듣기'}
            </button>

            {onRun3StepCycle && (
              <button
                type="button"
                onClick={() => void onRun3StepCycle(compiled.speechText, compiled.rawMkhedruli)}
                className="mds-b07-action-btn btn-cycle"
                data-testid="ka_3step_cycle_button"
              >
                🧠 3단 체화
              </button>
            )}

            {onOpenGrammarTab && (
              <button
                type="button"
                onClick={onOpenGrammarTab}
                className="mds-b07-action-btn btn-grammar"
                data-testid="ka_open_grammar_button"
              >
                🧩 문법
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCoachDrawer((v) => !v)}
              className="mds-b07-action-btn btn-drawer"
              data-testid="ka_coach_drawer_toggle"
            >
              {showCoachDrawer ? '단어 칩 접기' : '단어 칩 펼치기'}
            </button>
          </div>

          {/* 1:1 조지아어 단어 칩 드로어 */}
          {showCoachDrawer && (
            <div className="mds-b07-coach-drawer">
              <div className="mds-b07-coach-heading">
                🇬🇪 조지아어 1:1 음헤드룰리 단어 칩 — 단어를 누르면 방출음·구개수음 해부 및 단독 TTS 발화를 실행합니다
              </div>

              <div className="mds-b07-word-chips">
                {compiled.chips.map((chip, idx) => {
                  const isChipSelected = idx === selectedWordIdx;
                  return (
                    <button
                      key={`${chip.original}_${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedWordIdx(idx);
                        void onSpeakGeorgianText(chip.ttsText, chip.original);
                      }}
                      title={`${chip.original} → ${chip.latin} [${chip.korean}]`}
                      className={`mds-b07-word-chip ${
                        isChipSelected
                          ? 'chip-selected'
                          : chip.hasSpecialConsonant
                            ? 'chip-rule'
                            : 'chip-plain'
                      }`}
                      lang="ka-GE"
                      data-testid={`ka_word_chip_${idx}`}
                    >
                      <span>{chip.original}</span>
                      <span className="mds-b07-word-arrow"> · {chip.latin}</span>
                    </button>
                  );
                })}
              </div>

              {activeChip && (
                <div className="mds-b07-word-detail">
                  <div className="mds-b07-word-detail-top">
                    <span className="mds-b07-word-detail-title" lang="ka-GE">
                      {activeChip.original}{' '}
                      <span className="mds-b07-word-detail-tts">
                        → {activeChip.latin} · [{activeChip.korean}]
                      </span>
                    </span>
                    <span className="mds-b07-stress-pos-badge">
                      {activeChip.ejectives.length > 0 || activeChip.uvulars.length > 0
                        ? [
                            activeChip.ejectives.length > 0
                              ? `방출음 ${activeChip.ejectives.join(' ')}`
                              : '',
                            activeChip.uvulars.length > 0
                              ? `구개수음 ${activeChip.uvulars.join(' ')}`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : '표준 음헤드룰리'}
                    </span>
                  </div>
                  <p className="mds-b07-coach-tip">💬 {activeChip.coachTip}</p>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
});

GeorgianCoachCard.displayName = 'GeorgianCoachCard';
