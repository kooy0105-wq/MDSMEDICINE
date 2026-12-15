import React, { useEffect, useMemo, useState } from 'react';
import {
  LIMBURG_PRESETS,
  NORTH_HOLLAND_PRESETS,
  compileN38LimburgInteractive,
  compileN39NorthHollandInteractive,
  type DutchWordChip,
  type LimburgFlags,
  type LimburgPresetId,
  type NorthHollandFlags,
  type NorthHollandPresetId,
} from '../engines/dutch/dutchDialectCompiler';
import type { GenderSlot } from '../engine/mdsSpecs';
import { stopAllVoicePlayback } from '../engine/edgeAudioService';

export interface DutchDialectCoachCardProps {
  blockId: 'N38' | 'N39';
  standardDutchSourceText: string;
  standardDutchReferenceText?: string;
  limburgFlags: LimburgFlags;
  northHollandFlags: NorthHollandFlags;
  onChangeLimburgFlags: (next: LimburgFlags) => void;
  onChangeNorthHollandFlags: (next: NorthHollandFlags) => void;
  genderSlot?: GenderSlot;
  activeVoice: string;
  playbackRate: number;
  isSelected?: boolean;
  isPlaying?: boolean;
  isCached?: boolean;
  onToggleGender?: () => void;
  onSpeakDutchText: (ttsText: string, displayText: string) => Promise<void> | void;
  onCompareStandardVsDialect?: () => Promise<void> | void;
  onOpenGrammarTab?: () => void;
  onRun3StepCycle?: (ttsText: string, displayText: string) => Promise<void> | void;
}

function flagsEqualLimburg(a: LimburgFlags, b: LimburgFlags): boolean {
  return (
    a.sjPalatalization === b.sjPalatalization &&
    a.ichLexicon === b.ichLexicon &&
    a.highlandVowels === b.highlandVowels &&
    a.dropFinalEn === b.dropFinalEn
  );
}

function flagsEqualNorthHolland(a: NorthHollandFlags, b: NorthHollandFlags): boolean {
  return (
    a.devoiceFricatives === b.devoiceFricatives &&
    a.schToSk === b.schToSk &&
    a.westFrisianAe === b.westFrisianAe &&
    a.svarabhaktiAndDropN === b.svarabhaktiAndDropN
  );
}

function getDutchCoachTip(blockId: 'N38' | 'N39', chip: DutchWordChip): string {
  if (!chip.changed) {
    return blockId === 'N38'
      ? '림뷔르흐 방언에서도 원형을 유지하되, nl-BE(벨기에 네덜란드어)의 부드러운 연구개 Zachte G와 성조 억양으로 발화합니다.'
      : '북홀란드 방언에서도 원형을 유지합니다. (goed → goud 등 의미 왜곡 오역 치환은 V1.04에서 100% 영구 제거됨)';
  }
  const tag = chip.ruleTag || '';
  if (blockId === 'N38') {
    if (tag.includes('sj구개음')) {
      return '림뷔르흐 핵심 자음 변화: 어두 st/sp/sm/sl이 구개음화되어 sjt/sjp/sjm/sjl([ʃ])로 부드럽게 발음됩니다.';
    }
    if (tag.includes('어휘')) {
      return '마스트리흐트·림뷔르흐 고지대 고유 어휘(ik→ich, brood→broed, bakkerij→bekkerie, goed→good)가 적용되었습니다.';
    }
    if (tag.includes('고지대모음')) {
      return '림뷔르흐 남부 고지대 모음 전이(aa→ao, warme→wèrme)로 둥글고 깊은 남부 음색을 구현합니다.';
    }
    if (tag.includes('-en탈락')) {
      return '어말 -en에서 비음 n이 탈락해 가벼운 슈와(-e)로 자연스럽게 마무리됩니다.';
    }
    return '림뷔르흐 고지대 음운 규칙이 적용되었습니다.';
  }

  if (tag.includes('aa→èè')) {
    return '서프리슬란트·북홀란드 특징인 전설 모음화(aa→èè, smaken→smèke, water→wèter)가 반영되었습니다.';
  }
  if (tag.includes('삽입모음')) {
    return '북홀란드 특유의 유음·비음 사이 삽입모음(Svarabhakti: warme→warreme, melk→mellek)으로 현지 구어 리듬을 살립니다.';
  }
  if (tag.includes('sch→sk')) {
    return '북홀란드 해안·서프리슬란트 경음화: 어두 sch-가 마찰음 대신 단단한 sk-로 발음됩니다.';
  }
  if (tag.includes('v→f') || tag.includes('z→s')) {
    return '암스테르담·북홀란드 해안 마찰음 무성화: 유성 v→f, z→s(verse→ferse, deze→dese)로 또렷하게 발음됩니다.';
  }
  if (tag.includes('-en탈락')) {
    return '어말 -en의 n 탈락으로 네덜란드 구어체 특유의 경쾌한 리듬을 구현합니다.';
  }
  return '북홀란드 해안 방언 음운 규칙이 적용되었습니다.';
}

export const DutchDialectCoachCard: React.FC<DutchDialectCoachCardProps> = React.memo(({
  blockId,
  standardDutchSourceText,
  standardDutchReferenceText,
  limburgFlags,
  northHollandFlags,
  onChangeLimburgFlags,
  onChangeNorthHollandFlags,
  genderSlot = 'primary',
  activeVoice,
  playbackRate,
  isSelected = false,
  isPlaying = false,
  isCached = false,
  onToggleGender,
  onSpeakDutchText,
  onCompareStandardVsDialect,
  onOpenGrammarTab,
  onRun3StepCycle,
}) => {
  const [selectedWordIdx, setSelectedWordIdx] = useState<number>(0);
  const [showCoachDrawer, setShowCoachDrawer] = useState<boolean>(true);
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [isDirectLoading, setIsDirectLoading] = useState<boolean>(false);

  const isLimburg = blockId === 'N38';

  const compiled = useMemo(
    () =>
      isLimburg
        ? compileN38LimburgInteractive(standardDutchSourceText, limburgFlags)
        : compileN39NorthHollandInteractive(standardDutchSourceText, northHollandFlags),
    [isLimburg, limburgFlags, northHollandFlags, standardDutchSourceText],
  );

  useEffect(() => {
    setSelectedWordIdx(0);
  }, [standardDutchSourceText, blockId]);

  useEffect(() => {
    setIsDirectLoading(false);
    setIsComparing(false);
  }, [genderSlot]);

  const activeChip: DutchWordChip | undefined =
    compiled.chips[selectedWordIdx] ?? compiled.chips[0];

  const handleGenderToggleClick = () => {
    stopAllVoicePlayback();
    setIsDirectLoading(false);
    setIsComparing(false);
    onToggleGender?.();
  };

  const handleDirectSpeakClick = async () => {
    if (isComparing) return;
    setIsDirectLoading(true);
    try {
      await onSpeakDutchText(compiled.ttsText, compiled.dialectText);
    } finally {
      setIsDirectLoading(false);
    }
  };

  const handleCompareClick = async () => {
    if (isComparing || !onCompareStandardVsDialect) return;
    setIsComparing(true);
    try {
      await onCompareStandardVsDialect();
    } finally {
      setIsComparing(false);
    }
  };

  const isDirectPlaying = !isComparing && (isDirectLoading || isPlaying);
  const voiceShort = activeVoice.replace('Neural', '');
  const genderLabel = isLimburg
    ? genderSlot === 'primary'
      ? '♀ Dena (nl-BE)'
      : '♂ Arnaud (nl-BE)'
    : genderSlot === 'primary'
      ? '♂ Maarten (nl-NL)'
      : '♀ Fenna (nl-NL)';

  const limburgPresetList: LimburgPresetId[] = [
    'standard_limburg',
    'highland_enhanced',
    'maastricht_max',
  ];
  const northHollandPresetList: NorthHollandPresetId[] = [
    'west_frisian_rural',
    'amsterdam_coastal',
    'seawall_max',
  ];

  const toggleLimburgFlag = (key: keyof LimburgFlags) => {
    onChangeLimburgFlags({ ...limburgFlags, [key]: !limburgFlags[key] });
  };

  const toggleNorthHollandFlag = (key: keyof NorthHollandFlags) => {
    onChangeNorthHollandFlags({ ...northHollandFlags, [key]: !northHollandFlags[key] });
  };

  return (
    <article
      className={`mds-b07-card ${isSelected ? 'selected' : ''} ${isPlaying ? 'playing' : ''}`}
      data-testid={isLimburg ? 'n38_limburg_coach_card' : 'n39_nholland_coach_card'}
    >
      {/* 헤더: 네덜란드 방언 코치 배지 + 성별 토글 */}
      <div className="mds-b07-header">
        <div className="mds-b07-title-col">
          <div className="mds-b07-title-row">
            <span className="mds-b07-id-badge">{blockId}</span>
            <h3 className="mds-b07-title">
              {isLimburg ? '네덜란드 림뷔르흐 방언 ★' : '네덜란드 북홀란드 방언 ★'}{' '}
              <span className="mds-b07-title-sub">
                {isLimburg
                  ? '(Zachte G · 마스트리흐트 고지대 코치)'
                  : '(암스테르담·서프리슬란트 해안 코치)'}
              </span>
            </h3>
            {isCached && <span className="mds-b07-cache-pill">⚡캐시</span>}
          </div>
          <p className="mds-b07-subtitle">
            {isLimburg
              ? `Limburgs · ${voiceShort} (${playbackRate.toFixed(2)}x) · 부드러운 Zachte G · 160자 무끊김`
              : `Noord-Hollands · ${voiceShort} (${playbackRate.toFixed(2)}x) · 무성화·경음화·전설화 · 160자 무끊김`}
          </p>
        </div>

        <div className="mds-b07-header-right">
          <span className="mds-b07-rule-count-badge">
            규칙 {compiled.appliedCount}건 발동
          </span>
          {onToggleGender && (
            <button
              type="button"
              className="mds-b07-gender-btn"
              onClick={handleGenderToggleClick}
              title={
                isLimburg
                  ? 'N38 화자 성별 전환 (nl-BE-DenaNeural ♀ / nl-BE-ArnaudNeural ♂)'
                  : 'N39 화자 성별 전환 (nl-NL-MaartenNeural ♂ / nl-NL-FennaNeural ♀)'
              }
              data-testid={`${blockId.toLowerCase()}_gender_toggle_btn`}
            >
              {genderLabel}
            </button>
          )}
        </div>
      </div>

      {/* 1행: 프리셋 3종 버튼 */}
      <div
        className="mds-b07-toggle-row"
        role="group"
        aria-label={isLimburg ? 'N38 림뷔르흐 프리셋 3종' : 'N39 북홀란드 프리셋 3종'}
      >
        {isLimburg
          ? limburgPresetList.map((presetId) => {
              const preset = LIMBURG_PRESETS[presetId];
              const isActive = flagsEqualLimburg(limburgFlags, preset.flags);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onChangeLimburgFlags({ ...preset.flags })}
                  className={`mds-b07-toggle-chip ${
                    isActive
                      ? presetId === 'maastricht_max'
                        ? 'active-coral'
                        : presetId === 'highland_enhanced'
                          ? 'active-mint'
                          : 'active-sky'
                      : ''
                  }`}
                  data-testid={`n38_preset_${preset.id}`}
                >
                  {preset.labelKo}
                </button>
              );
            })
          : northHollandPresetList.map((presetId) => {
              const preset = NORTH_HOLLAND_PRESETS[presetId];
              const isActive = flagsEqualNorthHolland(northHollandFlags, preset.flags);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onChangeNorthHollandFlags({ ...preset.flags })}
                  className={`mds-b07-toggle-chip ${
                    isActive
                      ? presetId === 'seawall_max'
                        ? 'active-coral'
                        : presetId === 'amsterdam_coastal'
                          ? 'active-mint'
                          : 'active-sky'
                      : ''
                  }`}
                  data-testid={`n39_preset_${preset.id}`}
                >
                  {preset.labelKo}
                </button>
              );
            })}
      </div>

      {/* 2행: 개별 음운 매핑 ON/OFF 토글 버튼 4종 */}
      <div
        className="mds-b07-toggle-row"
        role="group"
        aria-label={isLimburg ? 'N38 림뷔르흐 개별 음운 토글 4종' : 'N39 북홀란드 개별 음운 토글 4종'}
      >
        {isLimburg ? (
          <>
            <button
              type="button"
              aria-pressed={limburgFlags.sjPalatalization}
              onClick={() => toggleLimburgFlag('sjPalatalization')}
              className={`mds-b07-toggle-chip ${limburgFlags.sjPalatalization ? 'active-mint' : ''}`}
              data-testid="n38_toggle_sj"
            >
              st/sp/sm/sl → sj {limburgFlags.sjPalatalization ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={limburgFlags.ichLexicon}
              onClick={() => toggleLimburgFlag('ichLexicon')}
              className={`mds-b07-toggle-chip ${limburgFlags.ichLexicon ? 'active-sky' : ''}`}
              data-testid="n38_toggle_ich"
            >
              ich/mich/ouch 어휘 {limburgFlags.ichLexicon ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={limburgFlags.highlandVowels}
              onClick={() => toggleLimburgFlag('highlandVowels')}
              className={`mds-b07-toggle-chip ${limburgFlags.highlandVowels ? 'active-butter' : ''}`}
              data-testid="n38_toggle_highland_vowels"
            >
              aa→ao / 고지대 모음 {limburgFlags.highlandVowels ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={limburgFlags.dropFinalEn}
              onClick={() => toggleLimburgFlag('dropFinalEn')}
              className={`mds-b07-toggle-chip ${limburgFlags.dropFinalEn ? 'active-pink' : ''}`}
              data-testid="n38_toggle_drop_en"
            >
              어말 -en 탈락 {limburgFlags.dropFinalEn ? 'ON' : 'OFF'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              aria-pressed={northHollandFlags.devoiceFricatives}
              onClick={() => toggleNorthHollandFlag('devoiceFricatives')}
              className={`mds-b07-toggle-chip ${northHollandFlags.devoiceFricatives ? 'active-mint' : ''}`}
              data-testid="n39_toggle_devoice"
            >
              v→f / z→s 무성화 {northHollandFlags.devoiceFricatives ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={northHollandFlags.schToSk}
              onClick={() => toggleNorthHollandFlag('schToSk')}
              className={`mds-b07-toggle-chip ${northHollandFlags.schToSk ? 'active-sky' : ''}`}
              data-testid="n39_toggle_sch_sk"
            >
              sch → sk 경음화 {northHollandFlags.schToSk ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={northHollandFlags.westFrisianAe}
              onClick={() => toggleNorthHollandFlag('westFrisianAe')}
              className={`mds-b07-toggle-chip ${northHollandFlags.westFrisianAe ? 'active-butter' : ''}`}
              data-testid="n39_toggle_aa_ee"
            >
              aa→èè 전설화 {northHollandFlags.westFrisianAe ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={northHollandFlags.svarabhaktiAndDropN}
              onClick={() => toggleNorthHollandFlag('svarabhaktiAndDropN')}
              className={`mds-b07-toggle-chip ${northHollandFlags.svarabhaktiAndDropN ? 'active-pink' : ''}`}
              data-testid="n39_toggle_svarabhakti"
            >
              삽입모음 &amp; -en 탈락 {northHollandFlags.svarabhaktiAndDropN ? 'ON' : 'OFF'}
            </button>
          </>
        )}
      </div>

      {/* 핵심 3단 실시간 전광판: ① 네덜란드 표준 원문 -> ② 방언 변환문 -> ③ TTS 최종 발화문 */}
      <div className="mds-b07-three-stage">
        <div className="mds-b07-stage-row">
          <span className="mds-b07-stage-pill pill-display">
            ① 네덜란드 표준 원문 (N37 기준)
          </span>
          <p
            className="mds-b07-stage-text text-display"
            lang="nl"
            data-testid={`${blockId.toLowerCase()}_standard_text`}
          >
            {compiled.standardText}
          </p>
        </div>

        <div className="mds-b07-stage-row stage-divider">
          <span className="mds-b07-stage-pill pill-stressed">
            ② {isLimburg ? '림뷔르흐' : '북홀란드'} 방언 변환문 (적용 규칙 {compiled.appliedCount}건)
          </span>
          <p
            className="mds-b07-stage-text text-stressed"
            lang={isLimburg ? 'nl-BE' : 'nl-NL'}
            data-testid={`${blockId.toLowerCase()}_dialect_text`}
          >
            {compiled.dialectText}
          </p>
        </div>

        <div className="mds-b07-stage-row stage-divider">
          <span className="mds-b07-stage-pill pill-p2g">
            ③ TTS 최종 발화문 ({voiceShort} · {playbackRate.toFixed(2)}x · 160자 무끊김)
          </span>
          <p
            className="mds-b07-stage-text text-p2g"
            lang={isLimburg ? 'nl-BE' : 'nl-NL'}
            data-testid={`${blockId.toLowerCase()}_tts_text`}
          >
            {compiled.ttsText}
          </p>
        </div>
      </div>

      {/* 액션 바: [▶ 현지인 듣기] [🧠 3단 체화] [⚖️ 표준→방언 귀비교] [🧩 문법] */}
      <div className="mds-b07-action-row">
        <button
          type="button"
          onClick={() => void handleDirectSpeakClick()}
          className="mds-b07-action-btn btn-play"
          data-testid={`${blockId.toLowerCase()}_play_button`}
        >
          {isDirectPlaying
            ? isLimburg
              ? '🔊 림뷔르흐 재생 중...'
              : '🔊 북홀란드 재생 중...'
            : '▶ 현지인 듣기'}
        </button>

        {onRun3StepCycle && (
          <button
            type="button"
            onClick={() => void onRun3StepCycle(compiled.ttsText, compiled.dialectText)}
            className="mds-b07-action-btn btn-cycle"
            data-testid={`${blockId.toLowerCase()}_3step_cycle_button`}
          >
            🧠 3단 체화
          </button>
        )}

        {onCompareStandardVsDialect && (
          <button
            type="button"
            onClick={() => void handleCompareClick()}
            disabled={isComparing}
            className="mds-b07-action-btn btn-compare"
            title={
              standardDutchReferenceText
                ? `표준 네덜란드어(${standardDutchReferenceText}) → ${blockId} 방언 연속 귀비교`
                : `N37 표준 네덜란드어 → ${blockId} 방언 연속 귀비교`
            }
            data-testid={`${blockId.toLowerCase()}_compare_button`}
          >
            {isComparing
              ? '⚖️ 비교 재생 중...'
              : isLimburg
                ? '⚖️ 표준→림뷔르흐 귀비교'
                : '⚖️ 표준→북홀란드 귀비교'}
          </button>
        )}

        {onOpenGrammarTab && (
          <button
            type="button"
            onClick={onOpenGrammarTab}
            className="mds-b07-action-btn btn-grammar"
            data-testid={`${blockId.toLowerCase()}_open_grammar_button`}
          >
            🧩 문법
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowCoachDrawer((v) => !v)}
          className="mds-b07-action-btn btn-drawer"
          data-testid={`${blockId.toLowerCase()}_coach_drawer_toggle`}
        >
          {showCoachDrawer ? '단어 칩 접기' : '단어 칩 펼치기'}
        </button>
      </div>

      {/* 하단 1:1 단어 칩 드로어 (클릭 즉시 단독 발음) */}
      {showCoachDrawer && (
        <div className="mds-b07-coach-drawer">
          <div className="mds-b07-coach-heading">
            {isLimburg
              ? '🇳🇱 림뷔르흐 1:1 단어 칩 — 단어를 누르면 해당 단어만 nl-BE(Zachte G)로 단독 발음합니다'
              : '🇳🇱 북홀란드 1:1 단어 칩 — 단어를 누르면 해당 단어만 북홀란드 발음으로 단독 발음합니다'}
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
                    void onSpeakDutchText(chip.compiled, chip.compiled);
                  }}
                  title={chip.changed && chip.ruleTag ? `${chip.original} → ${chip.compiled} (${chip.ruleTag})` : chip.original}
                  className={`mds-b07-word-chip ${
                    isChipSelected ? 'chip-selected' : chip.changed ? 'chip-rule' : 'chip-plain'
                  }`}
                  lang={isLimburg ? 'nl-BE' : 'nl-NL'}
                  data-testid={`${blockId.toLowerCase()}_word_chip_${idx}`}
                >
                  <span>{chip.original}</span>
                  {chip.changed && (
                    <span className="mds-b07-word-arrow"> → {chip.compiled}</span>
                  )}
                </button>
              );
            })}
          </div>

          {activeChip && (
            <div className="mds-b07-word-detail">
              <div className="mds-b07-word-detail-top">
                <span className="mds-b07-word-detail-title" lang="nl">
                  {activeChip.original}{' '}
                  <span className="mds-b07-word-detail-tts">
                    → TTS: {activeChip.compiled}
                  </span>
                </span>
                <span className="mds-b07-stress-pos-badge">
                  {activeChip.changed && activeChip.ruleTag
                    ? `적용 규칙: ${activeChip.ruleTag}`
                    : '표준 철자 유지'}
                </span>
              </div>
              <p className="mds-b07-coach-tip">💬 {getDutchCoachTip(blockId, activeChip)}</p>
            </div>
          )}
        </div>
      )}
    </article>
  );
});

DutchDialectCoachCard.displayName = 'DutchDialectCoachCard';
