import React, { useEffect, useMemo, useState } from 'react';
import {
  compileSpbDialectSentence,
  DEFAULT_SPB_COMPILER_OPTIONS,
  SPB_3500_DICT_COUNT,
  SPB_ERA_META,
  type EkanyeBoostLevel,
  type SpbCompilerOptions,
  type SpbDialectEra,
  type SpbWordCoachBreakdown,
} from '../engines/spb/spbStressDrivenP2gCompiler';
import type { GenderSlot } from '../engine/mdsSpecs';
import {
  setActiveB07BoostLevelForCache,
  setActiveB07EraModeForCache,
  stopAllVoicePlayback,
} from '../engine/edgeAudioService';
import {
  resolveB07EdgeVoice,
  type SpbVoiceGender,
} from '../engines/spb/spbVoiceGenderResolver';

export interface B07SpbNativeCoachCardProps {
  russianSourceText: string;            // 번역된 러시아어 문장 (프리셋 & 자유입력 모두)
  moscowReferenceText?: string;         // B06 모스크바 비교 재생용 참조 (읽기 전용)
  options?: SpbCompilerOptions;         // App 전역 동기화 옵션
  onChangeOptions?: (next: SpbCompilerOptions) => void;
  genderSlot?: GenderSlot;
  activeVoice?: string;
  playbackRate?: number;
  isSelected?: boolean;
  isPlaying?: boolean;
  isCached?: boolean;
  onToggleGender?: () => void;
  onSpeakSpbText: (p2gText: string, displayText: string, voiceId?: string) => Promise<void> | void;
  onSpeakMoscowCompare?: (moscowText: string) => Promise<void> | void;
  onCompareMoscowVsSpb?: (spbVoiceId?: string) => Promise<void> | void;
  onOpenGrammarTab?: () => void;
  onRun3StepCycle?: (p2gText: string, displayText: string, voiceId?: string) => Promise<void> | void;
  allCoachesCollapsed?: boolean;
}

export const B07SpbNativeCoachCard: React.FC<B07SpbNativeCoachCardProps> = React.memo(({
  russianSourceText,
  moscowReferenceText,
  options,
  onChangeOptions,
  genderSlot = 'primary',
  playbackRate = 0.98,
  isSelected = false,
  isPlaying = false,
  isCached = false,
  onToggleGender,
  onSpeakSpbText,
  onSpeakMoscowCompare,
  onCompareMoscowVsSpb,
  onOpenGrammarTab,
  onRun3StepCycle,
  allCoachesCollapsed = false,
}) => {
  const [localOpts, setLocalOpts] = useState<SpbCompilerOptions>(DEFAULT_SPB_COMPILER_OPTIONS);
  const opts = options ?? localOpts;

  const [selectedWordIdx, setSelectedWordIdx] = useState<number>(0);
  const [showCoachDrawer, setShowCoachDrawer] = useState<boolean>(true);
  const [isCoachCollapsed, setIsCoachCollapsed] = useState<boolean>(allCoachesCollapsed);
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [isDirectSpbLoading, setIsDirectSpbLoading] = useState<boolean>(false);

  useEffect(() => {
    setIsCoachCollapsed(allCoachesCollapsed);
  }, [allCoachesCollapsed]);

  const spbGender: SpbVoiceGender = genderSlot === 'secondary' ? 'male' : 'female';
  const voiceMeta = resolveB07EdgeVoice(spbGender);

  const currentEraMode: SpbDialectEra = opts.eraMode ?? 'era_2026';
  const currentBoostLevel: EkanyeBoostLevel = opts.ekanyeBoostLevel ?? 'enhanced';

  useEffect(() => {
    setSelectedWordIdx(0);
  }, [russianSourceText, currentEraMode]);

  useEffect(() => {
    // 성별 전환 즉시 이전 로딩/비교 잠금 상태를 해제해 남성/여성 전환 직후 즉시 재생 보장
    setIsDirectSpbLoading(false);
    setIsComparing(false);
  }, [genderSlot]);

  useEffect(() => {
    setActiveB07EraModeForCache(currentEraMode);
    setActiveB07BoostLevelForCache(currentBoostLevel);
  }, [currentEraMode, currentBoostLevel]);

  const packet = useMemo(
    () => compileSpbDialectSentence(russianSourceText, opts),
    [russianSourceText, opts],
  );

  const activeWord: SpbWordCoachBreakdown | undefined =
    packet.wordBreakdowns[selectedWordIdx] ?? packet.wordBreakdowns[0];

  const toggleOpt = (key: keyof SpbCompilerOptions) => {
    if (key === 'ekanyeBoostLevel' || key === 'eraMode') return;
    const currentVal =
      key === 'enableIceOkanyeBoost'
        ? (opts.enableIceOkanyeBoost ?? true)
        : key === 'enableUltraLoanwordOkanye'
          ? (opts.enableUltraLoanwordOkanye ?? true)
          : Boolean(opts[key]);
    const next: SpbCompilerOptions = { ...opts, [key]: !currentVal };
    if (onChangeOptions) {
      onChangeOptions(next);
    } else {
      setLocalOpts(next);
    }
  };

  const setEraMode = (era: SpbDialectEra) => {
    setActiveB07EraModeForCache(era);
    setActiveB07BoostLevelForCache(currentBoostLevel);
    const next: SpbCompilerOptions = {
      ...opts,
      eraMode: era,
      enableClassicalChto: era === 'era_1920',
      enableArchaicLexicon: era === 'era_1841',
    };
    if (onChangeOptions) {
      onChangeOptions(next);
    } else {
      setLocalOpts(next);
    }
  };

  const setBoostLevel = (level: EkanyeBoostLevel) => {
    setActiveB07EraModeForCache(currentEraMode);
    setActiveB07BoostLevelForCache(level);
    const next: SpbCompilerOptions = {
      ...opts,
      enableEkanye: true,
      ekanyeBoostLevel: level,
    };
    if (onChangeOptions) {
      onChangeOptions(next);
    } else {
      setLocalOpts(next);
    }
  };

  const handleGenderToggleClick = () => {
    // 성별 전환 시 진행 중이던 이전 음성·AbortController를 즉시 정리
    stopAllVoicePlayback();
    setIsDirectSpbLoading(false);
    setIsComparing(false);
    onToggleGender?.();
  };

  const handleDirectSpbClick = async () => {
    if (isComparing) return;
    setActiveB07EraModeForCache(currentEraMode);
    setActiveB07BoostLevelForCache(currentBoostLevel);
    setIsDirectSpbLoading(true);
    try {
      await onSpeakSpbText(packet.ttsP2gText, packet.displayText, voiceMeta.voiceId);
    } finally {
      setIsDirectSpbLoading(false);
    }
  };

  const handleMoscowCompareClick = async () => {
    if (isComparing) return;
    setActiveB07EraModeForCache(currentEraMode);
    setActiveB07BoostLevelForCache(currentBoostLevel);
    setIsComparing(true);
    try {
      if (onCompareMoscowVsSpb) {
        await onCompareMoscowVsSpb(voiceMeta.voiceId);
      } else if (onSpeakMoscowCompare && moscowReferenceText) {
        await onSpeakMoscowCompare(moscowReferenceText);
        await new Promise((r) => window.setTimeout(r, 450));
        await onSpeakSpbText(packet.ttsP2gText, packet.displayText, voiceMeta.voiceId);
      }
    } finally {
      setIsComparing(false);
    }
  };

  // 두 버튼이 동시에 '재생 중...'으로 바뀌지 않도록 재생 상태를 완전히 분리
  const isDirectSpbPlaying = !isComparing && (isDirectSpbLoading || isPlaying);

  const genderLabel = voiceMeta.badgeLabel;
  const voiceShort = voiceMeta.shortLabel;
  const eraMeta = SPB_ERA_META[currentEraMode];
  const displayStageLabel =
    currentEraMode === 'era_1841'
      ? '① 번역본 전광판 (1841 고어 · 구정서법 ѣ/ъ/і/ѳ)'
      : currentEraMode === 'era_1920'
        ? '① 번역본 전광판 (1920 근대체 · 페트로그라드)'
        : '① 번역본 전광판 (2026 현대체 · SPb 원문)';

  const isLivingHyperMax = opts.enableEkanye && currentBoostLevel === 'living_spb_hyper_max';
  const isAlive2Ice = opts.enableEkanye && currentBoostLevel === 'spb_alive_2_ice';
  const isUltraClassic = opts.enableEkanye && currentBoostLevel === 'ultra_classic';
  const isEnhanced = opts.enableEkanye && currentBoostLevel === 'enhanced';
  const iceOkanyeEnabled = opts.enableIceOkanyeBoost ?? true;
  const ultraLoanwordOkanyeEnabled = (opts.enableUltraLoanwordOkanye ?? true) && opts.enableHardForeignE;
  const effectivePlaybackRate =
    isLivingHyperMax || isAlive2Ice ? 0.96 : isEnhanced ? 0.97 : playbackRate;

  return (
    <article
      className={`mds-b07-card ${isSelected ? 'selected' : ''} ${isPlaying ? 'playing' : ''}`}
      data-testid="b07_spb_native_coach_card"
    >
      {/* 헤더: 피테르 현지인 사투리 코치 배지 + 화자 토글 */}
      <div className="mds-b07-header">
        <div className="mds-b07-title-col">
          <div className="mds-b07-title-row">
            <span className="mds-b07-id-badge">B07</span>
            <h3 className="mds-b07-title">
              상트페테르부르크 사투리 ★ <span className="mds-b07-title-sub">(3대 시대 · {SPB_3500_DICT_COUNT.toLocaleString()}어휘 코치)</span>
            </h3>
            {isCached && <span className="mds-b07-cache-pill">⚡캐시</span>}
          </div>
          <p className="mds-b07-subtitle">
            {isAlive2Ice
              ? `❄️ 살아숨쉰2 (Е→ЬЭЭ/ЬЭ · Я→ЬЙЭЭ/ЬЙЭ · 모음뒤·어두ЙЭ · 🧊발트 귀족 О 보존 ${
                  iceOkanyeEnabled ? 'ON' : 'OFF'
                })`
              : isLivingHyperMax
                ? '🔥 살아숨쉰1 초극강모드 (전 단어 범용 · 80~110자 호흡 병합 · О 잠금)'
                : isUltraClassic
                  ? `에까니예 극강 (1920s Ultra · 연음 ь 복원 · 🧊외래어 О 보존 ${
                      ultraLoanwordOkanyeEnabled ? 'ON' : 'OFF'
                    })`
                  : isEnhanced
                    ? '에까니예 강화 ★ (핵심 SPb 에까니예 · 0.97x · О 잠금)'
                    : eraMeta.subtitle}{' '}
            · {voiceShort} ({effectivePlaybackRate.toFixed(2)}x)
          </p>
        </div>

        <div className="mds-b07-header-right">
          <span className="mds-b07-rule-count-badge">
            {eraMeta.shortLabel} · 규칙 {packet.activeRuleCount}건
          </span>
          {onToggleGender && (
            <button
              type="button"
              className="mds-b07-gender-btn"
              onClick={handleGenderToggleClick}
              title="B07 화자 성별 전환 (ru-RU-SvetlanaNeural ♀ / ru-RU-DmitryNeural ♂)"
              data-testid="b07_gender_toggle_btn"
            >
              {genderLabel}
            </button>
          )}
          <button
            type="button"
            className="mds-b07-gender-btn"
            onClick={() => setIsCoachCollapsed((v) => !v)}
            aria-expanded={!isCoachCollapsed}
            title={isCoachCollapsed ? '사투리 코치 패널 펼치기' : '사투리 코치 패널 접기'}
            data-testid="b07_collapse_toggle_btn"
          >
            {isCoachCollapsed ? '📂 펼치기' : '📦 접기'}
          </button>
        </div>
      </div>

      {isCoachCollapsed ? (
        <div
          className="mds-b07-action-row"
          style={{ marginTop: 8, alignItems: 'center', justifyContent: 'space-between' }}
          data-testid="b07_collapsed_preview"
        >
          <p
            className="mds-b07-stage-text text-display"
            lang="ru"
            style={{ margin: 0, flex: 1, minWidth: 0 }}
          >
            {packet.displayText}
          </p>
          <button
            type="button"
            onClick={() => void handleDirectSpbClick()}
            disabled={isComparing}
            className="mds-b07-action-btn btn-play"
            data-testid="b07_collapsed_play_btn"
          >
            {isDirectSpbPlaying ? '🔊 재생 중...' : '▶ 피테르 듣기'}
          </button>
        </div>
      ) : (
        <>

      {/* V1.03 신설: 3대 시대 상호 배타 토글 (1841고어체 ON / 1920근대체 ON / 2026현대체 ON — 에까니예 4단계와 독립 조합) */}
      <div className="mds-b07-toggle-row" role="group" aria-label="B07 3대 시대 선택 (상호 배타)">
        <button
          type="button"
          onClick={() => setEraMode('era_1841')}
          aria-pressed={currentEraMode === 'era_1841'}
          className="mds-b07-toggle-chip"
          style={
            currentEraMode === 'era_1841'
              ? {
                  background: 'linear-gradient(135deg, #F8E3B4 0%, #ECCB8C 100%)',
                  color: '#2B1B10',
                  borderColor: '#B58938',
                  boxShadow: '0 0 0 1px rgba(181, 137, 56, 0.35)',
                  fontWeight: 800,
                }
              : { borderColor: 'rgba(181, 137, 56, 0.35)' }
          }
          data-testid="b07_era_1841"
        >
          🏛️ {currentEraMode === 'era_1841' ? '1841고어체 ON' : '1841고어체'}
        </button>
        <button
          type="button"
          onClick={() => setEraMode('era_1920')}
          aria-pressed={currentEraMode === 'era_1920'}
          className="mds-b07-toggle-chip"
          style={
            currentEraMode === 'era_1920'
              ? {
                  background: 'linear-gradient(135deg, #FFD2C2 0%, #FFB8A3 100%)',
                  color: '#2E1612',
                  borderColor: '#C96A4B',
                  boxShadow: '0 0 0 1px rgba(201, 106, 75, 0.35)',
                  fontWeight: 800,
                }
              : { borderColor: 'rgba(201, 106, 75, 0.35)' }
          }
          data-testid="b07_era_1920"
        >
          🕰️ {currentEraMode === 'era_1920' ? '1920근대체 ON' : '1920근대체'}
        </button>
        <button
          type="button"
          onClick={() => setEraMode('era_2026')}
          aria-pressed={currentEraMode === 'era_2026'}
          className="mds-b07-toggle-chip"
          style={
            currentEraMode === 'era_2026'
              ? {
                  background: 'linear-gradient(135deg, #C7F2E3 0%, #A9E4F7 100%)',
                  color: '#112A36',
                  borderColor: '#3B95B5',
                  boxShadow: '0 0 0 1px rgba(59, 149, 181, 0.35)',
                  fontWeight: 800,
                }
              : { borderColor: 'rgba(59, 149, 181, 0.35)' }
          }
          data-testid="b07_era_2026"
        >
          🏙️ {currentEraMode === 'era_2026' ? '2026현대체 ON' : '2026현대체'}
        </button>
      </div>

      {/* 에까니예 강도 4단계 선택 칩 (표준 / 강화★ 기본 / 극강 / 모든 ьэ 귀족극강 👑 — 시대 버튼과 독립 작동) */}
      <div className="mds-b07-toggle-row" role="group" aria-label="에까니예 4단계 강도 선택">
        <button
          type="button"
          onClick={() => setBoostLevel('standard')}
          className={`mds-b07-toggle-chip ${
            opts.enableEkanye && currentBoostLevel === 'standard' ? 'active-sky' : ''
          }`}
          data-testid="b07_ekanye_level_standard"
        >
          에까니예: 표준(Standard)
        </button>
        <button
          type="button"
          onClick={() => setBoostLevel('enhanced')}
          className={`mds-b07-toggle-chip ${
            opts.enableEkanye && currentBoostLevel === 'enhanced' ? 'active-mint' : ''
          }`}
          data-testid="b07_ekanye_level_enhanced"
        >
          에까니예: 강화(Enhanced ★ · 0.97x)
        </button>
        <button
          type="button"
          onClick={() => setBoostLevel('ultra_classic')}
          className={`mds-b07-toggle-chip ${
            opts.enableEkanye && currentBoostLevel === 'ultra_classic' ? 'active-coral' : ''
          }`}
          data-testid="b07_ekanye_level_ultra"
        >
          에까니예: 극강(1920s Ultra)
        </button>
        <button
          type="button"
          onClick={() => setBoostLevel('aristocrat_soft_e')}
          className="mds-b07-toggle-chip"
          style={
            opts.enableEkanye && currentBoostLevel === 'aristocrat_soft_e'
              ? {
                  background: 'linear-gradient(135deg, #FFE8A3 0%, #FFD6E0 100%)',
                  color: '#2B1B17',
                  borderColor: '#D4AF37',
                  boxShadow: '0 0 0 1px rgba(212, 175, 55, 0.35)',
                }
              : {
                  borderColor: 'rgba(255, 214, 224, 0.45)',
                }
          }
          data-testid="b07_ekanye_level_aristocrat"
        >
          에까니예: 모든 ьэ 귀족극강 👑
        </button>
      </div>

      {/* 살아숨쉰1 + ❄️ 살아숨쉰2 얼음버튼 나란히 배치 (살아숨쉰1 바로 오른쪽에 ❄️ 살아숨쉰2) */}
      <div
        className="mds-b07-toggle-row mds-b07-alive-row"
        style={{ marginTop: 6 }}
        role="group"
        aria-label="살아숨쉰1 초극강모드 및 살아숨쉰2 얼음버튼"
      >
        <button
          type="button"
          id="spb_alive_1"
          onClick={() => setBoostLevel('living_spb_hyper_max')}
          aria-pressed={isLivingHyperMax}
          className="mds-b07-toggle-chip"
          style={
            isLivingHyperMax
              ? {
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  padding: '9px 12px',
                  borderRadius: 14,
                  background: 'linear-gradient(135deg, #FFEDD5 0%, #FECACA 52%, #FDE68A 100%)',
                  color: '#431407',
                  borderColor: '#EA580C',
                  boxShadow: '0 0 0 1.5px rgba(234, 88, 12, 0.42), 0 4px 12px rgba(234, 88, 12, 0.18)',
                  fontWeight: 800,
                }
              : {
                  width: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  padding: '9px 12px',
                  borderRadius: 14,
                  background: 'linear-gradient(135deg, rgba(255, 237, 213, 0.22) 0%, rgba(254, 202, 202, 0.22) 100%)',
                  borderColor: 'rgba(234, 88, 12, 0.45)',
                  fontWeight: 700,
                }
          }
          data-testid="b07_ekanye_level_living_hyper_max"
        >
          <span>
            🔥 살아숨쉰1 {isLivingHyperMax ? '· ON (0.96x)' : ''}
          </span>
          <span style={{ fontSize: '0.68rem', opacity: 0.88, fontWeight: 600 }}>
            초극강모드 (평탄IK-1·130ms호흡·음운어 에까니예)
          </span>
        </button>

        <button
          type="button"
          id="spb_alive_2_ice"
          onClick={() => setBoostLevel('spb_alive_2_ice')}
          aria-pressed={isAlive2Ice}
          className={`mds-b07-toggle-chip mds-b07-ice-btn ${isAlive2Ice ? 'active-ice' : ''}`}
          data-testid="b07_ekanye_level_spb_alive_2_ice"
        >
          <span>
            ❄️ 살아숨쉰2 {isAlive2Ice ? '· ON (0.96x)' : ''}
          </span>
          <span style={{ fontSize: '0.68rem', opacity: 0.9, fontWeight: 600 }}>
            Е→ЬЭЭ/ЬЭ · Я→ЬЙЭЭ/ЬЙЭ · 모음뒤·어두ЙЭ · 발트 귀족 О 보존
          </span>
        </button>
      </div>

      {/* 실시간 음운 규범 토글 칩 */}
      <div className="mds-b07-toggle-row">
        <button
          type="button"
          onClick={() => toggleOpt('enableEkanye')}
          className={`mds-b07-toggle-chip ${opts.enableEkanye ? 'active-mint' : ''}`}
        >
          에까니예 {opts.enableEkanye ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => toggleOpt('enableChnPreservation')}
          className={`mds-b07-toggle-chip ${opts.enableChnPreservation ? 'active-sky' : ''}`}
        >
          чн [tɕn] {opts.enableChnPreservation ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => toggleOpt('enableShchAffricate')}
          className={`mds-b07-toggle-chip ${opts.enableShchAffricate ? 'active-aqua' : ''}`}
        >
          щ→шч {opts.enableShchAffricate ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          onClick={() => toggleOpt('enableHardForeignE')}
          className={`mds-b07-toggle-chip ${opts.enableHardForeignE ? 'active-pink' : ''}`}
        >
          외래어 е→э {opts.enableHardForeignE ? 'ON' : 'OFF'}
        </button>
        <button
          type="button"
          id="spb_ice_okanye_boost"
          disabled={!isAlive2Ice && !isUltraClassic}
          aria-pressed={isAlive2Ice ? iceOkanyeEnabled : isUltraClassic ? ultraLoanwordOkanyeEnabled : false}
          onClick={() => {
            if (isAlive2Ice) {
              toggleOpt('enableIceOkanyeBoost');
            } else if (isUltraClassic) {
              toggleOpt('enableUltraLoanwordOkanye');
            }
          }}
          title={
            isAlive2Ice
              ? '❄️ 살아숨쉰2 전용: 모든 러시아어 단어의 비강세 о를 단어당 최대 1회 안전 하이픈으로 발트 귀족 [о]로 보존합니다 (강세 о́ 자동 보호).'
              : isUltraClassic
                ? '에까니예 극강(1920s Ultra) 외래어 о 보존: по-эт, ради-о, со-нет 등 외래어·문어체 한정 하이픈 오까니예를 켜거나 끕니다.'
                : '불가침 잠금: 🧊 발트 귀족 О 보존은 ❄️ 살아숨쉰2(전 단어) 및 3번 극강(외래어 한정)에서만 작동하며, 표준·강화★·귀족극강·살아숨쉰1에는 적용되지 않습니다.'
          }
          className={`mds-b07-toggle-chip ${
            isAlive2Ice && iceOkanyeEnabled
              ? 'active-ice-chip'
              : isUltraClassic && ultraLoanwordOkanyeEnabled
                ? 'active-sky'
                : ''
          }`}
          data-testid="b07_toggle_ice_okanye"
        >
          {isAlive2Ice
            ? `🧊 발트 귀족 О 보존 ${iceOkanyeEnabled ? 'ON' : 'OFF'}`
            : isUltraClassic
              ? `🧊 외래어 О 보존 ${ultraLoanwordOkanyeEnabled ? 'ON' : 'OFF'}`
              : '🧊 발트 귀족 О 보존 (살아숨쉰2 전용)'}
        </button>
      </div>

      {/* 핵심 3단 전광판: ① 번역본 전광판 -> ② 강세문장 -> ③ TTS읽힘문장 */}
      <div className="mds-b07-three-stage">
        <div className="mds-b07-stage-row">
          <span className="mds-b07-stage-pill pill-display">
            {displayStageLabel}
          </span>
          <p className="mds-b07-stage-text text-display" lang="ru">
            {packet.displayText}
          </p>
        </div>

        <div className="mds-b07-stage-row stage-divider">
          <span className="mds-b07-stage-pill pill-stressed">
            ② 강세문장 (전 단어 강세 위치 파악)
          </span>
          <p className="mds-b07-stage-text text-stressed" lang="ru">
            {packet.stressedText}
          </p>
        </div>

        <div className="mds-b07-stage-row stage-divider">
          <span className="mds-b07-stage-pill pill-p2g">
            ③ TTS읽힘문장 (SPb P2G 최종 발화{currentEraMode === 'era_1841' ? ' · 502방지 현대정규화' : ''})
          </span>
          <p className="mds-b07-stage-text text-p2g" lang="ru">
            {packet.ttsP2gText}
          </p>
        </div>
      </div>

      {/* 액션 버튼 행 */}
      <div className="mds-b07-action-row">
        <button
          type="button"
          onClick={() => void handleDirectSpbClick()}
          disabled={isComparing}
          className="mds-b07-action-btn btn-play"
          data-testid="b07_direct_play_btn"
        >
          {isDirectSpbPlaying ? '🔊 피테르 재생 중...' : '▶ 피테르 현지인 듣기'}
        </button>
        {onRun3StepCycle && (
          <button
            type="button"
            onClick={() => void onRun3StepCycle(packet.ttsP2gText, packet.displayText, voiceMeta.voiceId)}
            className="mds-b07-action-btn btn-cycle"
            data-testid="b07_3step_cycle_btn"
          >
            🧠 3단 체화
          </button>
        )}
        {(onCompareMoscowVsSpb || (onSpeakMoscowCompare && moscowReferenceText)) && (
          <button
            type="button"
            onClick={() => void handleMoscowCompareClick()}
            disabled={isComparing}
            className="mds-b07-action-btn btn-compare"
            data-testid="b07_compare_moscow_btn"
          >
            {isComparing ? '⚖️ 비교 재생 중...' : '⚖️ 모스크바→SPb 귀비교'}
          </button>
        )}
        {onOpenGrammarTab && (
          <button
            type="button"
            onClick={onOpenGrammarTab}
            className="mds-b07-action-btn btn-grammar"
          >
            🧩 문법
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowCoachDrawer((v) => !v)}
          className="mds-b07-action-btn btn-drawer"
        >
          {showCoachDrawer ? '현지인 코치 접기' : '현지인 코치 펼치기'}
        </button>
      </div>

      {/* 피테르 현지인 1:1 단어별 강세·규칙 코칭 드로어 */}
      {showCoachDrawer && (
        <div className="mds-b07-coach-drawer">
          <div className="mds-b07-coach-heading">
            🎓 피테르 현지인({voiceMeta.badgeLabel}) 단어별 강세·사투리 1:1 레슨 — 단어를 누르면 해당 단어만 SPb 발음으로 들려줍니다
          </div>

          {/* 단어 칩 목록 — [V8 SSOT] 단일 컴파일러의 packet.wordTokens[]만 직접 렌더링·발화 (중복 변환 0%) */}
          <div className="mds-b07-word-chips">
            {packet.wordTokens.map((wt, idx) => {
              const isChipSelected = idx === selectedWordIdx;
              return (
                <button
                  key={`${wt.uiWord}_${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedWordIdx(idx);
                    void onSpeakSpbText(wt.ttsWord, wt.uiWord, voiceMeta.voiceId);
                  }}
                  className={`mds-b07-word-chip ${
                    isChipSelected ? 'chip-selected' : wt.ruleApplied ? 'chip-rule' : 'chip-plain'
                  }`}
                  lang="ru"
                >
                  <span>{wt.stressedWord}</span>
                  {wt.ttsWord !== wt.uiWord && (
                    <span className="mds-b07-word-arrow"> → {wt.ttsWord}</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 선택된 단어의 상세 강세 & SPb 규칙 카드 */}
          {activeWord && (
            <div className="mds-b07-word-detail">
              <div className="mds-b07-word-detail-top">
                <span className="mds-b07-word-detail-title" lang="ru">
                  {activeWord.stressedWord}{' '}
                  <span className="mds-b07-word-detail-tts">→ TTS: {activeWord.ttsP2gWord}</span>
                </span>
                <span className="mds-b07-stress-pos-badge">
                  {activeWord.stressPositionLabel}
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

          {/* SPb 어휘 치환 내역 (해당 시 표시) */}
          {packet.lexicalHits.length > 0 && (
            <div className="mds-b07-lexical-box">
              <div className="mds-b07-lexical-title">
                🏙️ 모스크바 → 피테르(SPb) 현지 어휘 교체 내역
              </div>
              {packet.lexicalHits.map((lh, i) => (
                <div key={`${lh.moscowForm}_${i}`} className="mds-b07-lexical-item">
                  • <span className="mds-b07-lexical-old">{lh.moscowForm}</span> →{' '}
                  <strong className="mds-b07-lexical-new">{lh.spbForm}</strong> ({lh.noteKo})
                </div>
              ))}
            </div>
          )}
        </div>
      )}
        </>
      )}
    </article>
  );
});

B07SpbNativeCoachCard.displayName = 'B07SpbNativeCoachCard';
