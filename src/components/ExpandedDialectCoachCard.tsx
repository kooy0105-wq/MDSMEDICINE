// MDSMEDICINE · 쥐룡기어 V1.05 — 핀란드(G02 Perho+🌲사보) · 폴란드(G04 비엘코+🌾쿠야비 / G05 구랄 / G06 실레시아) · 서프리슬란트(FY) · 포모르(N43) 네덜란드식 5단 사투리 코치 패널
// - 프리셋 3종 + 개별 음운 규칙 4종 ON/OFF 토글 + ①대조원문/②방언 Display/③TTS Speech 3단 비교 박스
// - [현지인 듣기 / 3단 체화 / 표준↔방언 귀비교 / 문법 / 단어 칩 접기] + 1:1 단어 칩 단독 TTS 발화
// - 전역 allCoachesCollapsed 상태와 연동되어 [📦 모든 사투리 코치 접기] 클릭 시 일괄 접힘/펼침

import React, { useEffect, useMemo, useState } from 'react';
import {
  compileExpandedDialectInteractive,
  getExpandedDialectPanelSpec,
  type ExpandedDialectEngineId,
  type ExpandedDialectFlags,
  type ExpandedDialectWordChip,
} from '../engines/regional/expandedDialectPanelsCompiler';
import type { GenderSlot } from '../engine/mdsSpecs';
import { stopAllVoicePlayback } from '../engine/edgeAudioService';
import {
  convertFryskToNlSpeech,
  FRYSK_NUANCE_DICT_SIZE,
  FRYSK_NUANCE_SOURCE_TOTAL,
} from '../engines/dutch/fryskDialectEngine';
import {
  cancelPomorSynthesis,
  derivePomorTierFromFlags,
  getPomorVoiceConfigForEngine,
  POMOR_BG_BORISLAV_VOICE,
  POMOR_BG_KALINA_VOICE,
  POMOR_TIER_SYNTH_PARAMS,
  POMOR_UK_OSTAP_VOICE,
  POMOR_UK_POLINA_VOICE,
  resolvePomorEngine,
  unlockPomorAudioContext,
  type PomorEngine,
  type PomorTier,
} from '../engines/regional/pomorOkanyeSynthEngine';

export interface ExpandedDialectSpeakMeta {
  isWordChip?: boolean;
  chipLabel?: string;
  bypassStandardDict?: boolean;
}

export interface ExpandedDialectCoachCardProps {
  engineId: ExpandedDialectEngineId;
  standardSourceText: string;
  standardReferenceText?: string;
  flags: ExpandedDialectFlags;
  onChangeFlags: (next: ExpandedDialectFlags) => void;
  allCoachesCollapsed?: boolean;
  genderSlot?: GenderSlot;
  activeVoice: string;
  isSelected?: boolean;
  isPlaying?: boolean;
  isCached?: boolean;
  onToggleGender?: () => void;
  onStopPlayback?: () => void;
  onSpeakDialectText: (
    ttsText: string,
    displayText: string,
    rateOverride?: number,
    meta?: ExpandedDialectSpeakMeta,
  ) => Promise<void> | void;
  onCompareStandardVsDialect?: (
    ttsText: string,
    displayText: string,
    rateOverride?: number,
  ) => Promise<void> | void;
  onOpenGrammarTab?: () => void;
  onRun3StepCycle?: (ttsText: string, displayText: string) => Promise<void> | void;
}

function flagsMatchPreset(
  flags: ExpandedDialectFlags,
  toggles: [boolean, boolean, boolean, boolean],
): boolean {
  return (
    flags.rule1 === toggles[0] &&
    flags.rule2 === toggles[1] &&
    flags.rule3 === toggles[2] &&
    flags.rule4 === toggles[3]
  );
}

export const ExpandedDialectCoachCard: React.FC<ExpandedDialectCoachCardProps> = React.memo(({
  engineId,
  standardSourceText,
  standardReferenceText,
  flags,
  onChangeFlags,
  allCoachesCollapsed = false,
  genderSlot = 'primary',
  activeVoice,
  isSelected = false,
  isPlaying = false,
  isCached = false,
  onToggleGender,
  onStopPlayback,
  onSpeakDialectText,
  onCompareStandardVsDialect,
  onOpenGrammarTab,
  onRun3StepCycle,
}) => {
  const spec = getExpandedDialectPanelSpec(engineId);
  const isB02 = engineId === 'B02';
  const isB04 = engineId === 'B04';
  const isFrysk = engineId === 'FY';
  const isPomor = engineId === 'N43';
  const isSavoMode = isB02 && Boolean(flags.savoMode);
  const isKuyaviaMode = isB04 && Boolean(flags.kuyaviaMode);
  const pomorEngine: PomorEngine = isPomor ? resolvePomorEngine(flags) : 'uk';
  const isPomorUkOn = isPomor && pomorEngine === 'uk';
  const isPomorBgOn = isPomor && pomorEngine === 'bg';
  const isPomorSynthOn = isPomor && Boolean(flags.pomorSynthEnabled);
  const isPomorForcedStressOn = isPomor && (flags.pomorForcedStressEnabled ?? true);
  const isPomorBgSoftenAdjOn = isPomor && (flags.pomorBgSoftenAdjEnding ?? true);
  const pomorUseFemale = genderSlot === 'secondary';
  const activePomorTier: PomorTier = isPomor ? derivePomorTierFromFlags(flags) : 'enhanced';
  const activePomorParams = POMOR_TIER_SYNTH_PARAMS[activePomorTier];
  const activePomorVoiceCfg = getPomorVoiceConfigForEngine(
    pomorEngine,
    activePomorTier,
    isPomorSynthOn,
    pomorUseFemale,
  );
  const activePresets =
    isSavoMode && spec.savoPresets
      ? spec.savoPresets
      : isKuyaviaMode && spec.kuyaviaPresets
        ? spec.kuyaviaPresets
        : spec.presets;
  const activeToggles =
    isSavoMode && spec.savoToggles
      ? spec.savoToggles
      : isKuyaviaMode && spec.kuyaviaToggles
        ? spec.kuyaviaToggles
        : spec.toggles;
  const activeShortTitle = isSavoMode
    ? '사보 사투리 ★'
    : isKuyaviaMode
      ? '쿠야비 사투리 ★'
      : spec.shortTitle;
  const activeSubtitle = isSavoMode
    ? '(Savolaismurteet 동부 · 🌲 사보사투리 ON 활성)'
    : isKuyaviaMode
      ? '(토룬·비드고슈치 · 🌾 쿠야비사투리 ON 활성 · Zofia 0.94x)'
      : isPomorBgOn && isPomorSynthOn
        ? `(아르한겔스크·백해 · 🇧🇬 불가리아 bg-BG · 🎛️ 신떼사이즈 ON · ${pomorUseFemale ? 'Kalina' : 'Borislav'} ${activePomorVoiceCfg.playbackRate.toFixed(2)}x)`
        : isPomorBgOn
          ? `(아르한겔스크·백해 · 🇧🇬 불가리아 bg-BG · ${pomorUseFemale ? 'Kalina' : 'Borislav'} 0.95x)`
          : isPomorUkOn && isPomorSynthOn
            ? `(아르한겔스크·백해 · 🇺🇦 완전오까니예 uk-UA · 🎛️ 신떼사이즈 ON · ${pomorUseFemale ? 'Polina' : 'Ostap'} ${activePomorVoiceCfg.playbackRate.toFixed(2)}x)`
            : isPomorUkOn
              ? `(아르한겔스크·백해 · 🇺🇦 완전오까니예 uk-UA · ${pomorUseFemale ? 'Polina' : 'Ostap'} 0.95x)`
              : isPomor && isPomorSynthOn
                ? `(아르한겔스크·백해 · 🇷🇺 ru-RU · 🎛️ 신떼사이즈 ON · Pitch/Rate ${activePomorParams.rate.toFixed(2)}x)`
                : spec.subtitle;
  const activeFamilyLabel = isSavoMode
    ? 'Savolaismurteet (Kuopio / Savo)'
    : isKuyaviaMode
      ? 'Gwara kujawska (Toruń / Bydgoszcz)'
      : spec.familyLabel;
  const activeDisplayName = isSavoMode
    ? '핀란드 사보 사투리 (Savolaismurteet)'
    : isKuyaviaMode
      ? '폴란드 쿠야비 사투리 (Gwara kujawska)'
      : spec.name;

  const [selectedWordIdx, setSelectedWordIdx] = useState<number>(0);
  const [showCoachDrawer, setShowCoachDrawer] = useState<boolean>(true);
  const [isCoachCollapsed, setIsCoachCollapsed] = useState<boolean>(allCoachesCollapsed);
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [isDirectLoading, setIsDirectLoading] = useState<boolean>(false);

  // 전역 '모든 사투리 코치 접기/펼치기' 토글과 즉시 동기화
  useEffect(() => {
    setIsCoachCollapsed(allCoachesCollapsed);
  }, [allCoachesCollapsed]);

  const compiled = useMemo(
    () =>
      compileExpandedDialectInteractive(
        engineId,
        standardSourceText,
        flags,
        standardReferenceText,
      ),
    [engineId, flags, standardSourceText, standardReferenceText],
  );

  const fryskPresetLabel =
    compiled.fryskNuancePreset === 'glacier'
      ? '🔥 빙하·강철 극강'
      : compiled.fryskNuancePreset === 'wadden'
        ? '바덴해 1~2순위 ★'
        : '1순위 정통 기본';

  useEffect(() => {
    setSelectedWordIdx(0);
  }, [standardSourceText, engineId, isSavoMode, isKuyaviaMode]);

  useEffect(() => {
    setIsDirectLoading(false);
    setIsComparing(false);
  }, [genderSlot]);

  const activeChip: ExpandedDialectWordChip | undefined =
    compiled.chips[selectedWordIdx] ?? compiled.chips[0];

  const handleGenderToggleClick = () => {
    stopAllVoicePlayback();
    setIsDirectLoading(false);
    setIsComparing(false);
    onToggleGender?.();
  };

  const handleToggleSavoMode = () => {
    if (!isB02) return;
    stopAllVoicePlayback();
    setIsDirectLoading(false);
    setIsComparing(false);
    onChangeFlags({
      ...flags,
      savoMode: !flags.savoMode,
    });
  };

  const handleToggleKuyaviaMode = () => {
    if (!isB04) return;
    stopAllVoicePlayback();
    setIsDirectLoading(false);
    setIsComparing(false);
    onChangeFlags({
      ...flags,
      kuyaviaMode: !flags.kuyaviaMode,
    });
  };

  const handleSelectPomorEngine = (nextEngine: PomorEngine) => {
    if (!isPomor || pomorEngine === nextEngine) return;
    stopAllVoicePlayback();
    cancelPomorSynthesis();
    setIsDirectLoading(false);
    setIsComparing(false);
    onChangeFlags({
      ...flags,
      pomorEngine: nextEngine,
      pomorPureOkanyeEnabled: nextEngine === 'uk',
    });
  };

  const handleTogglePomorSynth = () => {
    if (!isPomor) return;
    stopAllVoicePlayback();
    cancelPomorSynthesis();
    setIsDirectLoading(false);
    setIsComparing(false);
    onChangeFlags({
      ...flags,
      pomorSynthEnabled: !isPomorSynthOn,
    });
  };

  const handleTogglePomorForcedStress = () => {
    if (!isPomor) return;
    stopAllVoicePlayback();
    cancelPomorSynthesis();
    setIsDirectLoading(false);
    setIsComparing(false);
    onChangeFlags({
      ...flags,
      pomorForcedStressEnabled: !isPomorForcedStressOn,
    });
  };

  const handleTogglePomorBgSoftenAdj = () => {
    if (!isPomor) return;
    stopAllVoicePlayback();
    cancelPomorSynthesis();
    setIsDirectLoading(false);
    setIsComparing(false);
    onChangeFlags({
      ...flags,
      pomorBgSoftenAdjEnding: !isPomorBgSoftenAdjOn,
    });
  };

  const handleDirectSpeakClick = async () => {
    if (isComparing) return;
    // [C] 재생 중 클릭 시 즉시 speechSynthesis.cancel() + AudioBufferSourceNode.stop() + Edge TTS 중지
    if (isDirectLoading || isPlaying) {
      stopAllVoicePlayback();
      cancelPomorSynthesis();
      setIsDirectLoading(false);
      onStopPlayback?.();
      return;
    }
    if (isPomor && isPomorSynthOn) {
      unlockPomorAudioContext();
    }
    setIsDirectLoading(true);
    try {
      await onSpeakDialectText(compiled.speechText, compiled.displayText, compiled.effectiveRate);
    } finally {
      setIsDirectLoading(false);
    }
  };

  const handleCompareClick = async () => {
    if (isComparing || !onCompareStandardVsDialect) return;
    if (isPomor && isPomorSynthOn) {
      unlockPomorAudioContext();
    }
    setIsComparing(true);
    try {
      await onCompareStandardVsDialect(
        compiled.speechText,
        compiled.displayText,
        compiled.effectiveRate,
      );
    } finally {
      setIsComparing(false);
    }
  };

  const isDirectPlaying = !isComparing && (isDirectLoading || isPlaying);
  const voiceShort = activeVoice.replace('Neural', '');
  const genderLabel =
    isPomorBgOn && isPomorSynthOn
      ? pomorUseFemale
        ? `♀ Kalina bg-BG (${activePomorVoiceCfg.playbackRate.toFixed(2)}x)`
        : `♂ Borislav bg-BG (${activePomorVoiceCfg.playbackRate.toFixed(2)}x)`
      : isPomorBgOn
        ? genderSlot === 'primary'
          ? '♂ Borislav (bg-BG)'
          : '♀ Kalina (bg-BG)'
        : isPomorUkOn && isPomorSynthOn
          ? pomorUseFemale
            ? `♀ Polina uk-UA (${activePomorVoiceCfg.playbackRate.toFixed(2)}x)`
            : `♂ Ostap uk-UA (${activePomorVoiceCfg.playbackRate.toFixed(2)}x)`
          : isPomorUkOn
            ? genderSlot === 'primary'
              ? '♂ Ostap (uk-UA)'
              : '♀ Polina (uk-UA)'
            : isPomor && isPomorSynthOn
              ? `🎛️ Synth Svetlana (Pitch/Rate ${activePomorParams.rate.toFixed(2)}x)`
              : isPomor
                ? genderSlot === 'primary'
                  ? '♀ Svetlana (ru-RU)'
                  : '♂ Dmitry (ru-RU)'
                : isKuyaviaMode
                  ? genderSlot === 'primary'
                    ? (spec.kuyaviaPrimaryGenderLabel ?? '♀ Zofia')
                    : (spec.kuyaviaSecondaryGenderLabel ?? '♂ Marek')
                  : genderSlot === 'primary'
                    ? spec.primaryGenderLabel
                    : spec.secondaryGenderLabel;
  const activePrimaryVoiceName = isPomorBgOn
    ? POMOR_BG_BORISLAV_VOICE
    : isPomorUkOn
      ? POMOR_UK_OSTAP_VOICE
      : isKuyaviaMode
        ? (spec.kuyaviaVoice ?? 'pl-PL-ZofiaNeural')
        : spec.voice;
  const activeSecondaryVoiceName = isPomorBgOn
    ? POMOR_BG_KALINA_VOICE
    : isPomorUkOn
      ? POMOR_UK_POLINA_VOICE
      : isKuyaviaMode
        ? (spec.kuyaviaSecondaryVoice ?? 'pl-PL-MarekNeural')
        : spec.secondaryVoice;

  const toggleFlag = (key: 'rule1' | 'rule2' | 'rule3' | 'rule4') => {
    if (isPomor) {
      // 초카니예 (ч→ц, rule2) 등 개별 토글 시 현재 포모르 단계(basic/enhanced/ultra)를 그대로 유지
      onChangeFlags({
        ...flags,
        [key]: !flags[key],
        pomorTier: activePomorTier,
      });
      return;
    }
    onChangeFlags({ ...flags, [key]: !flags[key] });
  };

  return (
    <article
      className={`mds-b07-card ${isSelected ? 'selected' : ''} ${isPlaying ? 'playing' : ''}`}
      data-testid={`${spec.blockId.toLowerCase()}_expanded_dialect_coach_card`}
    >
      {/* 헤더: 사투리 코치 배지 + 규칙 카운트 + 성별 토글 + 개별 접기/펼치기 */}
      <div className="mds-b07-header">
        <div className="mds-b07-title-col">
          <div className="mds-b07-title-row">
            <span className="mds-b07-id-badge">{spec.blockId}</span>
            <h3 className="mds-b07-title">
              {spec.flag} {activeShortTitle}{' '}
              <span className="mds-b07-title-sub">{activeSubtitle}</span>
            </h3>
            {isCached && <span className="mds-b07-cache-pill">⚡캐시</span>}
          </div>
          <p className="mds-b07-subtitle">
            {isPomorBgOn ? (
              <>
                {activeFamilyLabel} · 🇧🇬 불가리아 bg-BG (
                {pomorUseFemale ? 'Kalina' : 'Borislav'}{' '}
                {activePomorVoiceCfg.playbackRate.toFixed(2)}x
                {isPomorSynthOn ? ' · 🎛️ 신떼저음' : ' · Edge'} · 파열음 г[ɡ] 100%) ·{' '}
                {activePomorParams.label} · 초카니예(ч→ц) {flags.rule2 ? 'ON' : 'OFF'} ·{' '}
                {isPomorForcedStressOn ? '⚡ о→о́ ON' : 'о→о́ OFF'}
              </>
            ) : isPomorUkOn ? (
              <>
                {activeFamilyLabel} · 🇺🇦 완전오까니예 uk-UA (
                {pomorUseFemale ? 'Polina' : 'Ostap'}{' '}
                {activePomorVoiceCfg.playbackRate.toFixed(2)}x
                {isPomorSynthOn ? ' · 🎛️ 신떼저음' : ' · Edge'}) ·{' '}
                {activePomorParams.label} · 초카니예(ч→ц) {flags.rule2 ? 'ON' : 'OFF'} ·{' '}
                {isPomorForcedStressOn ? '⚡ о→о́ ON' : 'о→о́ OFF'}
              </>
            ) : isPomor && isPomorSynthOn ? (
              <>
                {activeFamilyLabel} · 🇷🇺 Synth Svetlana (Pitch/Rate{' '}
                {activePomorParams.rate.toFixed(2)}x) ·{' '}
                {activePomorParams.label} · 초카니예(ч→ц) {flags.rule2 ? 'ON' : 'OFF'} ·{' '}
                {isPomorForcedStressOn ? '⚡ о→о́ ON' : 'о→о́ OFF'}
              </>
            ) : isPomor ? (
              <>
                {activeFamilyLabel} · 🇷🇺 {voiceShort} ({compiled.effectiveRate.toFixed(2)}x) ·{' '}
                {activePomorParams.label} · 초카니예(ч→ц) {flags.rule2 ? 'ON' : 'OFF'} ·{' '}
                {isPomorForcedStressOn ? '⚡ о→о́ ON' : 'о→о́ OFF'}
              </>
            ) : (
              <>
                {activeFamilyLabel} · {voiceShort} ({compiled.effectiveRate.toFixed(2)}x)
                {isFrysk
                  ? ` · 📚 ${FRYSK_NUANCE_SOURCE_TOTAL.toLocaleString()}어 뉘앙스 사전(${FRYSK_NUANCE_DICT_SIZE.toLocaleString()}표제어) · ${fryskPresetLabel}`
                  : ' · Display↔Speech 2단 파이프라인'}
              </>
            )}
          </p>
        </div>

        <div className="mds-b07-header-right">
          {isB02 && (
            <button
              type="button"
              className={`mds-b07-toggle-chip ${isSavoMode ? 'active-mint' : ''}`}
              aria-pressed={isSavoMode}
              onClick={handleToggleSavoMode}
              title={
                isSavoMode
                  ? '현재 🌲 사보 사투리(Savolaismurteet · 0.95x) 활성 — 클릭 시 패레호올레나(Perho · 0.92x)로 복귀'
                  : '클릭 시 핀란드 동부 🌲 사보 사투리(Savolaismurteet · 0.95x)로 즉시 전환'
              }
              data-testid="b02_savo_toggle_btn"
            >
              🌲 사보사투리 {isSavoMode ? 'ON' : 'OFF'}
            </button>
          )}
          {isB04 && (
            <button
              type="button"
              className={`mds-b07-toggle-chip ${isKuyaviaMode ? 'active-amber' : ''}`}
              aria-pressed={isKuyaviaMode}
              onClick={handleToggleKuyaviaMode}
              title={
                isKuyaviaMode
                  ? '현재 🌾 쿠야비 사투리(Gwara kujawska · Zofia 0.94x · Łoj!) 활성 — 클릭 시 비엘코폴스카(Poznań · Marek 1.05x)로 복귀'
                  : '클릭 시 폴란드 중부 🌾 쿠야비 사투리(Gwara kujawska · Zofia 0.94x · Łoj!)로 즉시 전환'
              }
              data-testid="b04_kuyavia_toggle_btn"
            >
              🌾 쿠야비사투리 {isKuyaviaMode ? 'ON' : 'OFF'}
            </button>
          )}
          {isPomor && (
            <>
              <button
                type="button"
                className={`mds-b07-toggle-chip ${isPomorUkOn ? 'active-mint' : ''}`}
                aria-pressed={isPomorUkOn}
                onClick={() => handleSelectPomorEngine('uk')}
                title="🇺🇦 우크라이나 (uk-UA Ostap/Polina · 완전 오까니예 5단 정밀 필터)"
                data-testid="n42_pomor_engine_uk_btn"
              >
                🇺🇦 우크라이나 (uk-UA)
              </button>
              <button
                type="button"
                className={`mds-b07-toggle-chip ${isPomorBgOn ? 'active-coral' : ''}`}
                aria-pressed={isPomorBgOn}
                onClick={() => handleSelectPomorEngine('bg')}
                title="🇧🇬 불가리아 (bg-BG Borislav/Kalina · 파열음 г[ɡ] 100% + 범용 8단계 매핑 · 낯선 외부 문장 완벽 통용)"
                data-testid="n42_pomor_engine_bg_btn"
              >
                🇧🇬 불가리아 (bg-BG)
              </button>
              <button
                type="button"
                className={`mds-b07-toggle-chip ${pomorEngine === 'ru' ? 'active-sky' : ''}`}
                aria-pressed={pomorEngine === 'ru'}
                onClick={() => handleSelectPomorEngine('ru')}
                title="🇷🇺 러시아 (ru-RU Svetlana/Dmitry · 기존 표준 러시아어 기반 경로)"
                data-testid="n42_pomor_engine_ru_btn"
              >
                🇷🇺 러시아 (ru-RU)
              </button>
              <button
                type="button"
                className={`mds-b07-toggle-chip ${isPomorSynthOn ? 'active-sky' : ''}`}
                aria-pressed={isPomorSynthOn}
                onClick={handleTogglePomorSynth}
                title={
                  isPomorSynthOn
                    ? isPomorBgOn
                      ? `현재 🎛️ 신떼사이즈 ON (🇧🇬 불가리아 bg-BG · Borislav 0.94/0.90/0.86x · Kalina 0.88/0.84/0.82x · preservesPitch=false) — 클릭 시 Edge 0.95x로 복귀`
                      : isPomorUkOn
                        ? `현재 🎛️ 신떼사이즈 ON (🇺🇦 uk-UA · Ostap 0.94/0.90/0.86x · Polina 0.88/0.84/0.82x · preservesPitch=false) — 클릭 시 Edge 0.95x로 복귀`
                        : `현재 🎛️ 신떼사이즈 ON (Svetlana 고속저음 · Pitch/Rate ${activePomorParams.rate.toFixed(2)}x) — 클릭 시 일반 Edge TTS(Svetlana 0.95x)로 복귀`
                    : '클릭 시 포모르 탭 전용 🎛️ 신떼사이즈 저음 합성(preservesPitch=false)으로 전환'
                }
                data-testid="n42_pomor_synth_toggle_btn"
              >
                🎛️ 신떼사이즈 {isPomorSynthOn ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                className={`mds-b07-toggle-chip ${isPomorForcedStressOn ? 'active-amber' : ''}`}
                aria-pressed={isPomorForcedStressOn}
                onClick={handleTogglePomorForcedStress}
                title={
                  isPomorForcedStressOn
                    ? '현재 ⚡ 매핑강세강화 (о→о́ 강제 주입 · 1단어 2중 강세 금지) ON'
                    : '클릭 시 ⚡ 매핑강세강화 (о→о́ 표기) 활성화'
                }
                data-testid="n42_pomor_forced_stress_toggle_btn"
              >
                ⚡ 매핑강세강화 (о→о́) {isPomorForcedStressOn ? 'ON' : 'OFF'}
              </button>
              {isPomorBgOn && (
                <button
                  type="button"
                  className={`mds-b07-toggle-chip ${isPomorBgSoftenAdjOn ? 'active-mint' : ''}`}
                  aria-pressed={isPomorBgSoftenAdjOn}
                  onClick={handleTogglePomorBgSoftenAdj}
                  title="bg-BG 형용사 어말 -ий(Добрий·старий·северний) 강세 쏠림 완화 (-ий → -и)"
                  data-testid="n42_pomor_bg_soften_adj_btn"
                >
                  🫧 -ий 완화 {isPomorBgSoftenAdjOn ? 'ON' : 'OFF'}
                </button>
              )}
            </>
          )}
          <span className="mds-b07-rule-count-badge">
            {isFrysk ? (
              <>
                사전매칭 {compiled.fryskNuanceMatchedCount ?? 0}어
                {compiled.ttsAdjustedCount > 0 ? ` · TTS치환 ${compiled.ttsAdjustedCount}` : ''}
              </>
            ) : (
              <>
                규칙 {compiled.appliedCount}건
                {compiled.ttsAdjustedCount > 0 ? ` · TTS보정 ${compiled.ttsAdjustedCount}` : ''}
              </>
            )}
          </span>
          {onToggleGender && (
            <button
              type="button"
              className={`mds-b07-gender-btn ${isPomor && isPomorSynthOn ? 'mds-b07-toggle-chip active-sky' : ''}`}
              onClick={
                isPomor && isPomorSynthOn && pomorEngine === 'ru'
                  ? handleTogglePomorSynth
                  : handleGenderToggleClick
              }
              title={
                isPomorBgOn
                  ? `N42 불가리아 bg-BG 화자 전환 (${POMOR_BG_BORISLAV_VOICE} / ${POMOR_BG_KALINA_VOICE})`
                  : isPomorUkOn
                    ? `N42 완전 오까니예 uk-UA 화자 전환 (${POMOR_UK_OSTAP_VOICE} / ${POMOR_UK_POLINA_VOICE})`
                    : isPomor && isPomorSynthOn
                      ? `현재 🎛️ Synth Svetlana (Pitch/Rate ${activePomorParams.rate.toFixed(2)}x) 활성 — 클릭 시 일반 Svetlana (0.95x) Edge TTS로 복귀`
                      : `${spec.blockId} 화자 성별 전환 (${activePrimaryVoiceName} / ${activeSecondaryVoiceName})`
              }
              data-testid={`${spec.blockId.toLowerCase()}_gender_toggle_btn`}
            >
              {genderLabel}
            </button>
          )}
          <button
            type="button"
            className="mds-b07-gender-btn"
            onClick={() => setIsCoachCollapsed((prev) => !prev)}
            aria-expanded={!isCoachCollapsed}
            data-testid={`${spec.blockId.toLowerCase()}_panel_collapse_btn`}
          >
            {isCoachCollapsed ? '📂 펼치기' : '📦 접기'}
          </button>
        </div>
      </div>

      {/* 접힘 상태: 1줄 요약 + 즉시 듣기 버튼만 깔끔히 표시 */}
      {isCoachCollapsed ? (
        <div className="mds-b07-action-row" style={{ marginTop: '6px' }}>
          <p
            className="mds-b07-stage-text text-stressed"
            lang={spec.langAttr}
            style={{ flex: 1, margin: 0 }}
            data-testid={`${spec.blockId.toLowerCase()}_collapsed_preview`}
          >
            {compiled.displayText}
          </p>
          <button
            type="button"
            onClick={() => void handleDirectSpeakClick()}
            className="mds-b07-action-btn btn-play"
            data-testid={`${spec.blockId.toLowerCase()}_collapsed_play_btn`}
          >
            {isPomor && isPomorSynthOn
              ? isDirectPlaying
                ? '⏹ 재생 중지'
                : '🎛️ 신떼사이즈 듣기'
              : isDirectPlaying
                ? '⏹ 재생 중지'
                : '▶ 현지인 듣기'}
          </button>
        </div>
      ) : (
        <>
          {/* 1행: 프리셋 3종 버튼 */}
          <div
            className="mds-b07-toggle-row"
            role="group"
            aria-label={`${spec.blockId} ${activeDisplayName} 프리셋 3종`}
          >
            {activePresets.map((preset) => {
              const isActive = isPomor
                ? (preset.id === 'max' ? activePomorTier === 'ultra' : preset.id === activePomorTier)
                : flagsMatchPreset(flags, preset.toggles);
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() =>
                    onChangeFlags({
                      ...flags,
                      rule1: preset.toggles[0],
                      rule2: preset.toggles[1],
                      rule3: preset.toggles[2],
                      rule4: preset.toggles[3],
                      ...(isPomor
                        ? {
                            pomorTier:
                              preset.id === 'max'
                                ? 'ultra'
                                : preset.id === 'basic'
                                  ? 'basic'
                                  : 'enhanced',
                          }
                        : {}),
                    })
                  }
                  className={`mds-b07-toggle-chip ${
                    isActive
                      ? preset.id === 'max'
                        ? 'active-coral'
                        : preset.id === 'enhanced'
                          ? 'active-mint'
                          : 'active-sky'
                      : ''
                  }`}
                  data-testid={`${spec.blockId.toLowerCase()}_preset_${preset.id}`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* 2행: 개별 음운 규칙 4종 ON/OFF 토글 칩 */}
          <div
            className="mds-b07-toggle-row"
            role="group"
            aria-label={`${spec.blockId} 개별 음운 규칙 4종 토글`}
          >
            {activeToggles.map((tg) => {
              const isOn = flags[tg.key];
              return (
                <button
                  key={tg.key}
                  type="button"
                  aria-pressed={isOn}
                  onClick={() => toggleFlag(tg.key)}
                  className={`mds-b07-toggle-chip ${isOn ? tg.color : ''}`}
                  data-testid={`${spec.blockId.toLowerCase()}_toggle_${tg.key}`}
                >
                  {tg.label} {isOn ? 'ON' : 'OFF'}
                </button>
              );
            })}
          </div>

          {/* 핵심 3단 비교 박스: ① 표준어 대조 원문 -> ② 방언/정자체 표기문 (Display) -> ③ TTS 안전 발화문 (Speech) */}
          <div className="mds-b07-three-stage">
            <div className="mds-b07-stage-row">
              <span className="mds-b07-stage-pill pill-display">
                {isFrysk
                  ? `① 네덜란드 표준어 대조 (${spec.standardRefLabel})`
                  : `① 표준어 원문 (${spec.standardRefLabel})`}
              </span>
              <p
                className="mds-b07-stage-text text-display"
                lang={isFrysk ? 'nl-NL' : spec.langAttr}
                data-testid={`${spec.blockId.toLowerCase()}_standard_text`}
              >
                {isFrysk ? (standardReferenceText || compiled.standardText) : compiled.standardText}
              </p>
            </div>

            <div className="mds-b07-stage-row stage-divider">
              <span className="mds-b07-stage-pill pill-stressed">
                {isFrysk
                  ? `② 서프리슬란트어 정자체 (Frysk · ${fryskPresetLabel} · 사전매칭 ${compiled.fryskNuanceMatchedCount ?? 0}어)`
                  : `② 방언 표기문 (Display · 적용 규칙 ${compiled.appliedCount}건)`}
              </span>
              <p
                className="mds-b07-stage-text text-stressed"
                lang={spec.langAttr}
                data-testid={`${spec.blockId.toLowerCase()}_dialect_text`}
              >
                {compiled.displayText}
              </p>
            </div>

            <div className="mds-b07-stage-row stage-divider">
              <span className="mds-b07-stage-pill pill-p2g">
                {isPomorBgOn
                  ? `③ TTS 안전 발화문 (Speech · 🇧🇬 불가리아 bg-BG · ${pomorUseFemale ? 'Kalina' : 'Borislav'} · ${activePomorVoiceCfg.playbackRate.toFixed(2)}x${isPomorSynthOn ? ' · 🎛️ 신떼저음' : ' · Edge'} · 범용 8단계)`
                  : isPomorUkOn
                    ? `③ TTS 안전 발화문 (Speech · 🇺🇦 완전오까니예 uk-UA · ${pomorUseFemale ? 'Polina' : 'Ostap'} · ${activePomorVoiceCfg.playbackRate.toFixed(2)}x${isPomorSynthOn ? ' · 🎛️ 신떼저음' : ' · Edge'})`
                    : isPomor && isPomorSynthOn
                      ? `③ TTS 안전 발화문 (Speech · 🇷🇺 Synth Svetlana · Pitch/Rate ${activePomorParams.rate.toFixed(2)}x)`
                      : isFrysk
                        ? `③ TTS 안전 발화문 (Speech · ${voiceShort} · ${compiled.effectiveRate.toFixed(2)}x · nl-NL 6대 치환)`
                        : `③ TTS 안전 발화문 (Speech · ${voiceShort} · ${compiled.effectiveRate.toFixed(2)}x)`}
              </span>
              <p
                className="mds-b07-stage-text text-p2g"
                lang={isPomorBgOn ? 'bg-BG' : isPomorUkOn ? 'uk-UA' : spec.ttsLangAttr}
                data-testid={`${spec.blockId.toLowerCase()}_tts_text`}
              >
                {compiled.speechText}
              </p>
            </div>
          </div>

          {/* 액션 버튼 바: [▶ 현지인 듣기] [🧠 3단 체화] [⚖️ 표준↔방언 귀비교] [🧩 문법] [단어 칩 접기] */}
          <div className="mds-b07-action-row">
            <button
              type="button"
              onClick={() => void handleDirectSpeakClick()}
              className="mds-b07-action-btn btn-play"
              data-testid={`${spec.blockId.toLowerCase()}_play_button`}
            >
              {isPomor && isPomorSynthOn
                ? isDirectPlaying
                  ? '⏹ 재생 중지'
                  : '🎛️ 신떼사이즈 듣기'
                : isDirectPlaying
                  ? '⏹ 재생 중지'
                  : '▶ 현지인 듣기'}
            </button>

            {onRun3StepCycle && (
              <button
                type="button"
                onClick={() => void onRun3StepCycle(compiled.speechText, compiled.displayText)}
                className="mds-b07-action-btn btn-cycle"
                data-testid={`${spec.blockId.toLowerCase()}_3step_cycle_button`}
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
                  standardReferenceText
                    ? `표준어(${standardReferenceText}) → ${spec.blockId} 방언 연속 귀비교`
                    : `${spec.standardRefLabel} → ${spec.blockId} 방언 연속 귀비교`
                }
                data-testid={`${spec.blockId.toLowerCase()}_compare_button`}
              >
                {isComparing ? '⚖️ 비교 재생 중...' : '⚖️ 표준↔방언 귀비교'}
              </button>
            )}

            {onOpenGrammarTab && (
              <button
                type="button"
                onClick={onOpenGrammarTab}
                className="mds-b07-action-btn btn-grammar"
                data-testid={`${spec.blockId.toLowerCase()}_open_grammar_button`}
              >
                🧩 문법
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCoachDrawer((v) => !v)}
              className="mds-b07-action-btn btn-drawer"
              data-testid={`${spec.blockId.toLowerCase()}_coach_drawer_toggle`}
            >
              {showCoachDrawer ? '단어 칩 접기' : '단어 칩 펼치기'}
            </button>
          </div>

          {/* 하단 1:1 단어 칩 드로어 */}
          {showCoachDrawer && (
            <div className="mds-b07-coach-drawer">
              <div className="mds-b07-coach-heading">
                {isFrysk
                  ? `${spec.flag} ${activeDisplayName} 1:1 뉘앙스 단어 칩 — 단어를 누르면 네덜란드어 원형·1~3순위 전체 뉘앙스 확인 및 단독 nl-NL TTS 발화를 실행합니다`
                  : `${spec.flag} ${activeDisplayName} 1:1 단어 칩 — 단어를 누르면 해당 단어의 방언 규칙 확인 및 단독 TTS 발화를 실행합니다`}
              </div>

              <div className="mds-b07-word-chips">
                {compiled.chips.map((chip, idx) => {
                  const isChipSelected = idx === selectedWordIdx;
                  const showNlToFy =
                    isFrysk &&
                    chip.nlOrigin &&
                    chip.nlOrigin.toLowerCase() !== chip.compiled.toLowerCase();
                  return (
                    <button
                      key={`${chip.original}_${chip.compiled}_${idx}`}
                      type="button"
                      onClick={() => {
                        setSelectedWordIdx(idx);
                        if (isPomor && isPomorSynthOn) {
                          unlockPomorAudioContext();
                        }
                        const transformedSpeech = chip.ttsText || chip.compiled;
                        const transformedDisplay = chip.compiled || chip.ttsText;
                        void onSpeakDialectText(
                          transformedSpeech,
                          transformedDisplay,
                          compiled.effectiveRate,
                          {
                            isWordChip: true,
                            chipLabel: transformedDisplay,
                            bypassStandardDict: isPomor,
                          },
                        );
                      }}
                      title={
                        isFrysk && chip.allNuances && chip.allNuances.length > 0
                          ? `NL '${chip.nlOrigin ?? chip.original}' → ${chip.compiled} [1~3순위: ${chip.allNuances.join(', ')}] · TTS: ${chip.ttsText}`
                          : chip.ttsAdjusted
                            ? `${chip.original} → 표기: ${chip.compiled} / TTS: ${chip.ttsText} (${chip.ruleTag})`
                            : chip.changed && chip.ruleTag
                              ? `${chip.original} → ${chip.compiled} (${chip.ruleTag})`
                              : chip.original
                      }
                      className={`mds-b07-word-chip ${
                        isChipSelected
                          ? 'chip-selected'
                          : chip.changed || (isFrysk && chip.nuanceMatched)
                            ? 'chip-rule'
                            : 'chip-plain'
                      }`}
                      lang={spec.langAttr}
                      data-testid={`${spec.blockId.toLowerCase()}_word_chip_${idx}`}
                    >
                      {showNlToFy ? (
                        <>
                          <span>{chip.nlOrigin}</span>
                          <span className="mds-b07-word-arrow"> → {chip.compiled}</span>
                        </>
                      ) : (
                        <>
                          <span>{chip.original}</span>
                          {chip.changed && chip.original !== chip.compiled && (
                            <span className="mds-b07-word-arrow"> → {chip.compiled}</span>
                          )}
                        </>
                      )}
                      {isFrysk && chip.allNuances && chip.allNuances.length > 1 && (
                        <span style={{ opacity: 0.78, fontSize: '0.78em', marginLeft: '4px' }}>
                          ({chip.allNuances.length}뉘앙스)
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {activeChip && (
                <div
                  className="mds-b07-word-detail"
                  data-testid={`${spec.blockId.toLowerCase()}_word_detail_card`}
                >
                  <div className="mds-b07-word-detail-top">
                    <span className="mds-b07-word-detail-title" lang={spec.langAttr}>
                      {isFrysk && activeChip.nlOrigin ? (
                        <>
                          <span style={{ opacity: 0.8 }}>NL: {activeChip.nlOrigin}</span>{' '}
                          <span className="mds-b07-word-detail-tts">
                            → Frysk: {activeChip.compiled} · TTS: {activeChip.ttsText}
                          </span>
                        </>
                      ) : (
                        <>
                          {activeChip.original}{' '}
                          <span className="mds-b07-word-detail-tts">
                            → 표기: {activeChip.compiled} · TTS: {activeChip.ttsText}
                          </span>
                        </>
                      )}
                    </span>
                    <span className="mds-b07-stress-pos-badge">
                      {activeChip.ruleTag ? `적용 규칙: ${activeChip.ruleTag}` : '표준 철자 유지'}
                    </span>
                  </div>

                  {/* FY 전용: 5,000단어 뉘앙스 사전 1·2·3순위 전체 목록 + 개별 뉘앙스 즉시 TTS 발화 */}
                  {isFrysk && activeChip.allNuances && activeChip.allNuances.length > 0 && (
                    <div
                      className="mds-b07-toggle-row"
                      style={{ marginTop: '6px', marginBottom: '6px', alignItems: 'center' }}
                      role="group"
                      aria-label="서프리슬란트어 1~3순위 뉘앙스 즉시 듣기"
                      data-testid="fy_nuance_rank_pills"
                    >
                      <span
                        className="mds-b07-stage-pill pill-display"
                        style={{ fontSize: '0.72rem' }}
                      >
                        📚 뉘앙스 {activeChip.allNuances.length}종 (클릭 시 즉시 발화)
                      </span>
                      {activeChip.allNuances.map((nuance, nIdx) => {
                        const isPicked = nIdx === (activeChip.selectedNuanceIndex ?? 0);
                        const nuanceSpeech = convertFryskToNlSpeech(nuance, {
                          diacritics6: flags.rule1,
                          steelClusters: flags.rule2,
                          triphthongs: flags.rule3,
                          silentRBeforeAlveolar: flags.rule4,
                        });
                        return (
                          <button
                            key={`${nuance}_${nIdx}`}
                            type="button"
                            onClick={() =>
                              void onSpeakDialectText(
                                nuanceSpeech,
                                nuance,
                                compiled.effectiveRate,
                              )
                            }
                            className={`mds-b07-toggle-chip ${
                              isPicked ? 'active-sky' : ''
                            }`}
                            style={{ minHeight: '36px' }}
                            lang="fy"
                            title={`${nIdx + 1}순위 서프리슬란트어 '${nuance}' → nl-NL TTS '${nuanceSpeech}' 즉시 발화`}
                            data-testid={`fy_nuance_pill_${nIdx}`}
                          >
                            🔊 {nIdx + 1}순위: {nuance}
                            {nuanceSpeech !== nuance ? ` (${nuanceSpeech})` : ''}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="mds-b07-coach-tip">💬 {activeChip.coachTip}</p>
                </div>
              )}
            </div>
          )}

          {/* N42 포모르 전용 하단 엔진별 발성 코치 배지 */}
          {isPomorUkOn && (
            <div
              className="mds-b07-panel-box"
              style={{
                marginTop: '8px',
                backgroundColor: '#FFFBEB',
                borderColor: '#F59E0B',
              }}
              data-testid="n42_pomor_g_shadowing_coach_badge"
            >
              <p
                className="mds-b07-coach-tip"
                style={{ margin: 0, color: '#78350F', fontWeight: 600 }}
              >
                💡 발성 섀도잉 코치: &quot;uk-UA 완전 오까니예 엔진 특성상 어중 ґ(Коґда·дороґу·ґорячій 등)에 약한 [ɦ]가 섞일 수 있습니다. 따라 말할 때 ґ 자리는 한국어 ㄱ/그 파열음 [ɡ]로 단단히 끊어 발성해 보정하거나, 상단 🇧🇬 불가리아 (bg-BG) 버튼으로 즉시 전환하세요.&quot;
              </p>
            </div>
          )}
          {isPomorBgOn && (
            <div
              className="mds-b07-panel-box"
              style={{
                marginTop: '8px',
                backgroundColor: '#ECFDF5',
                borderColor: '#10B981',
              }}
              data-testid="n42_pomor_bg_coach_badge"
            >
              <p
                className="mds-b07-coach-tip"
                style={{ margin: 0, color: '#065F46', fontWeight: 600 }}
              >
                🇧🇬 불가리아 (bg-BG) 범용 8단계 엔진 활성: 모든 г가 [ɡ] 파열음 100%로 발화되며(щ→шч · -ого→-ово · ъ 안전 · ё→ьо/йо · 어두/모음뒤 е→йе · 어말 г→к), 낯선 외부 러시아어 문장도 자동 매핑됩니다. ({pomorUseFemale ? 'Kalina' : 'Borislav'} · {activePomorVoiceCfg.playbackRate.toFixed(2)}x{isPomorSynthOn ? ' · 🎛️ 신떼저음' : ' · Edge'})
              </p>
            </div>
          )}
        </>
      )}
    </article>
  );
});

ExpandedDialectCoachCard.displayName = 'ExpandedDialectCoachCard';
