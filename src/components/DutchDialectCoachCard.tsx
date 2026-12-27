import React, { useEffect, useMemo, useState } from 'react';
import {
  LIMBURG_PRESETS,
  NORTH_HOLLAND_PRESETS,
  NORTH_HOLLAND_PRESET_ORDER,
  ZAANS_DIALECT_META,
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
  allCoachesCollapsed?: boolean;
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
    a.svarabhaktiAndDropN === b.svarabhaktiAndDropN &&
    Boolean(a.frisianDiphthongs) === Boolean(b.frisianDiphthongs) &&
    Boolean(a.dWeakeningAndDiminutive) === Boolean(b.dWeakeningAndDiminutive) &&
    Boolean(a.zaansDialect) === Boolean(b.zaansDialect)
  );
}

function getDutchCoachTip(blockId: 'N38' | 'N39', chip: DutchWordChip): string {
  if (!chip.changed && !chip.ttsAdjusted) {
    return blockId === 'N38'
      ? '림뷔르흐 방언에서도 원형을 유지하되, nl-BE(벨기에 네덜란드어)의 부드러운 연구개 Zachte G와 성조 억양으로 발화합니다.'
      : '북홀란드 방언에서도 원형을 유지합니다. (warme·sterke 등 2음절 이상 단어는 4중 방화벽으로 삽입모음 오강세 wa-RÉÉ-me를 원천 차단)';
  }
  const tag = chip.ruleTag || '';
  if (blockId === 'N38') {
    if (tag.includes('TTS') || chip.ttsAdjusted) {
      return `화면(Display)에는 정통 림뷔르흐 표기(${chip.compiled})를 유지하되, 1~2중 TTS 방화벽(ich→iech, mit→met, mer→maar, wao→woor, ech→echt, ao→oo 등)을 거쳐 발화 문자열(${chip.ttsText})로 안전하게 전송합니다.`;
    }
    if (tag.includes('sj구개음')) {
      return '림뷔르흐 핵심 자음 변화: 어두 st/sp/sm/sl/sn이 구개음화되어 sjt/sjp/sjm/sjl/sjn([ʃ])로 부드럽게 발음됩니다.';
    }
    if (tag.includes('미이중모음화')) {
      return '림뷔르흐 고지대 미이중모음화(ui→oe, ij→ie: huis→hoes, buiten→boete, tijd→tied, kijken→kieke)가 적용되었습니다.';
    }
    if (tag.includes('어휘') || tag.includes('기능어')) {
      return '마스트리흐트·림뷔르흐 고빈도 기능어·핵심 어휘(Display: iech/mit/mer/wao/hoes/kalle → Speech: iech/met/maar/woor/hoes/kalle)가 적용되었습니다.';
    }
    if (tag.includes('고지대모음') || tag.includes('aa→ao')) {
      return '림뷔르흐 남부 고지대 원순화(Display aa→ao / Speech oo, warme→wèrme)로 2중 방화벽을 통해 이중모음 찢어짐 없이 깊은 남부 음색을 구현합니다.';
    }
    if (tag.includes('-en탈락')) {
      return '어말 -en 탈락 시 3중 방화벽으로 개음절 장모음을 이중 모음(smaake, loope, eete 등)으로 복원해 영어식 오독([eɪ])을 전역 차단합니다.';
    }
    return '림뷔르흐 고지대 음운 규칙이 적용되었습니다.';
  }

  if (tag.includes('자안담(Zaans)')) {
    return '자안담 방언(Zaans · Zaanstreek) 고유 어휘·모음층(allegaar, bar, krasse, skaft, skeep, kèès/kees, broodjies)과 17~19세기 풍차 산업지대 구어 전통이 반영되었습니다.';
  }
  if (tag.includes('-d-약화') || tag.includes('축소사')) {
    return '북홀란드·자안담 구어 핵심 특징인 모음 간 -d- 약화(oude→ouwe, goede→goeie, rode→rooie) 및 친근한 -ie/-jies 축소사(huisie, broodjies, koekies)가 적용되었습니다.';
  }
  if (tag.includes('ui/ij') || tag.includes('미이중모음화')) {
    return '서프리슬란트(West Frisian) 기층의 단모음 보존(ui→uu, ij→ie: buiten→buute, huis→huus, kijken→kieke)이 반영되었습니다.';
  }
  if (tag.includes('aa→èè')) {
    return '서프리슬란트 기층·자안담 전설 모음화(Display aa→èè/ee: kaas→kèès, water→wèter)를 적용하되, 2중 방화벽으로 Speech에서는 èè를 정식 장모음 ee(kees, weter)로 안전 치환합니다.';
  }
  if (tag.includes('단음절삽입모음')) {
    return '4중 방화벽: 단음절 어말 자음군(melk→mellek, kerk→kerrek, warm→warrem)에만 삽입모음(Svarabhakti)을 허용하고 2음절 형용사(warme, sterke)는 원형을 보존합니다.';
  }
  if (tag.includes('sch→sk')) {
    return '북홀란드·자안담·서프리슬란트 경음화(sch→sk)가 적용되었습니다. (3중 방화벽으로 skepen→skepe는 영어식 skeepe 오독 차단)';
  }
  if (tag.includes('v→f') || tag.includes('z→s')) {
    return '암스테르담·자안담 해안 마찰음 무성화: 유성 v→f, z→s(verse→ferse, vrienden→friende, Zaan→Saan)로 또렷하게 발음됩니다.';
  }
  if (tag.includes('-en탈락')) {
    return '3중 방화벽: 어말 -en 탈락 시 개음절 단일 모음을 장모음 이중 표기(smaake, praate, loope, eete)로 복원해 영어식 오독([eɪ])을 100% 차단합니다.';
  }
  return '북홀란드 해안·자안담 방언 음운 규칙이 적용되었습니다.';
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
  allCoachesCollapsed = false,
}) => {
  const [selectedWordIdx, setSelectedWordIdx] = useState<number>(0);
  const [showCoachDrawer, setShowCoachDrawer] = useState<boolean>(true);
  const [isCoachCollapsed, setIsCoachCollapsed] = useState<boolean>(allCoachesCollapsed);
  const [isComparing, setIsComparing] = useState<boolean>(false);
  const [isDirectLoading, setIsDirectLoading] = useState<boolean>(false);

  useEffect(() => {
    setIsCoachCollapsed(allCoachesCollapsed);
  }, [allCoachesCollapsed]);

  const isLimburg = blockId === 'N38';
  const isZaansActive = !isLimburg && Boolean(northHollandFlags.zaansDialect);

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
  const effectiveRate = isZaansActive ? ZAANS_DIALECT_META.rate : playbackRate;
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
  // [서프리슬란트 시골] - [암스테르담 해안 ★] - [자안담 방언] - [🔥 북홀란드 방파제 극강]
  const northHollandPresetList: NorthHollandPresetId[] = NORTH_HOLLAND_PRESET_ORDER;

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
              {isLimburg
                ? '네덜란드 림뷔르흐 방언 ★'
                : isZaansActive
                  ? '네덜란드 북홀란드 · 자안담 방언 (Zaans) ★'
                  : '네덜란드 북홀란드 방언 ★'}{' '}
              <span className="mds-b07-title-sub">
                {isLimburg
                  ? '(Zachte G · 마스트리흐트 고지대 코치)'
                  : isZaansActive
                    ? '(Zaanstreek 풍차 산업지대 · 서프리슬란트 기층)'
                    : '(암스테르담·자안담·서프리슬란트 해안 코치)'}
              </span>
            </h3>
            {isCached && <span className="mds-b07-cache-pill">⚡캐시</span>}
          </div>
          <p className="mds-b07-subtitle">
            {isLimburg
              ? `Limburgs · ${voiceShort} (${effectiveRate.toFixed(2)}x) · Zachte G · 5중 TTS 방화벽 · 260자 무끊김`
              : isZaansActive
                ? `Zaans (Zaanstreek) · ${voiceShort} (${effectiveRate.toFixed(2)}x) · sch→sk·무성화·-d-약화·5중 TTS 방화벽`
                : `Noord-Hollands · ${voiceShort} (${effectiveRate.toFixed(2)}x) · 무성화·경음화·전설화 · 5중 TTS 방화벽`}
          </p>
        </div>

        <div className="mds-b07-header-right">
          <span className="mds-b07-rule-count-badge">
            규칙 {compiled.appliedCount}건
            {compiled.ttsSanitizedCount > 0 ? ` · TTS보정 ${compiled.ttsSanitizedCount}` : ''}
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
          <button
            type="button"
            className="mds-b07-gender-btn"
            onClick={() => setIsCoachCollapsed((v) => !v)}
            aria-expanded={!isCoachCollapsed}
            title={isCoachCollapsed ? '사투리 코치 패널 펼치기' : '사투리 코치 패널 접기'}
            data-testid={`${blockId.toLowerCase()}_collapse_toggle_btn`}
          >
            {isCoachCollapsed ? '📂 펼치기' : '📦 접기'}
          </button>
        </div>
      </div>

      {isCoachCollapsed ? (
        <div
          className="mds-b07-action-row"
          style={{ marginTop: 8, alignItems: 'center', justifyContent: 'space-between' }}
          data-testid={`${blockId.toLowerCase()}_collapsed_preview`}
        >
          <p
            className="mds-b07-stage-text text-stressed"
            lang={isLimburg ? 'nl-BE' : 'nl-NL'}
            style={{ margin: 0, flex: 1, minWidth: 0 }}
          >
            {compiled.dialectText}
          </p>
          <button
            type="button"
            onClick={() => void handleDirectSpeakClick()}
            className="mds-b07-action-btn btn-play"
            data-testid={`${blockId.toLowerCase()}_collapsed_play_button`}
          >
            {isDirectPlaying ? '🔊 재생 중...' : '▶ 현지인 듣기'}
          </button>
        </div>
      ) : (
        <>

      {/* 1행: 프리셋 버튼 (N39: [서프리슬란트 시골] - [암스테르담 해안 ★] - [자안담 방언] - [🔥 북홀란드 방파제 극강]) */}
      <div
        className="mds-b07-toggle-row"
        role="group"
        aria-label={isLimburg ? 'N38 림뷔르흐 프리셋 3종' : 'N39 북홀란드 프리셋 4종 (자안담 방언 포함)'}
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
                        : presetId === 'zaandam_zaans'
                          ? 'active-butter'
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

      {/* 2행: 개별 음운 매핑 ON/OFF 토글 버튼 */}
      <div
        className="mds-b07-toggle-row"
        role="group"
        aria-label={isLimburg ? 'N38 림뷔르흐 개별 음운 토글 4종' : 'N39 북홀란드·자안담 개별 음운 토글 7종'}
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
              st/sp/sm/sl/sn → sj {limburgFlags.sjPalatalization ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={limburgFlags.ichLexicon}
              onClick={() => toggleLimburgFlag('ichLexicon')}
              className={`mds-b07-toggle-chip ${limburgFlags.ichLexicon ? 'active-sky' : ''}`}
              data-testid="n38_toggle_ich"
            >
              iech/mèt/hoes/kalle 어휘 {limburgFlags.ichLexicon ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={limburgFlags.highlandVowels}
              onClick={() => toggleLimburgFlag('highlandVowels')}
              className={`mds-b07-toggle-chip ${limburgFlags.highlandVowels ? 'active-butter' : ''}`}
              data-testid="n38_toggle_highland_vowels"
            >
              aa→ao/oo 고지대 원순화 {limburgFlags.highlandVowels ? 'ON' : 'OFF'}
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
              aa→èè/ee 전설화 {northHollandFlags.westFrisianAe ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={Boolean(northHollandFlags.frisianDiphthongs)}
              onClick={() => toggleNorthHollandFlag('frisianDiphthongs')}
              className={`mds-b07-toggle-chip ${northHollandFlags.frisianDiphthongs ? 'active-sky' : ''}`}
              data-testid="n39_toggle_frisian_diphthongs"
            >
              ui/ij 미이중모음화 {northHollandFlags.frisianDiphthongs ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={Boolean(northHollandFlags.dWeakeningAndDiminutive)}
              onClick={() => toggleNorthHollandFlag('dWeakeningAndDiminutive')}
              className={`mds-b07-toggle-chip ${northHollandFlags.dWeakeningAndDiminutive ? 'active-mint' : ''}`}
              data-testid="n39_toggle_d_weakening"
            >
              -d-약화 &amp; -ie축소사 {northHollandFlags.dWeakeningAndDiminutive ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={northHollandFlags.svarabhaktiAndDropN}
              onClick={() => toggleNorthHollandFlag('svarabhaktiAndDropN')}
              className={`mds-b07-toggle-chip ${northHollandFlags.svarabhaktiAndDropN ? 'active-pink' : ''}`}
              data-testid="n39_toggle_svarabhakti"
            >
              단음절 삽입모음 &amp; -en 탈락 {northHollandFlags.svarabhaktiAndDropN ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              aria-pressed={Boolean(northHollandFlags.zaansDialect)}
              onClick={() => toggleNorthHollandFlag('zaansDialect')}
              className={`mds-b07-toggle-chip ${northHollandFlags.zaansDialect ? 'active-coral' : ''}`}
              data-testid="n39_toggle_zaans"
            >
              자안담(Zaans) 고유어휘 {northHollandFlags.zaansDialect ? 'ON' : 'OFF'}
            </button>
          </>
        )}
      </div>

      {/* 자안담 방언(Zaans / Zaanstreek) 활성화 시 언어학적·역사적 코치 배너 */}
      {isZaansActive && (
        <div
          className="mds-b07-word-detail"
          style={{ marginBottom: '10px' }}
          data-testid="n39_zaans_profile_panel"
        >
          <div className="mds-b07-word-detail-top">
            <span className="mds-b07-word-detail-title">
              🌬️ {ZAANS_DIALECT_META.label} ({ZAANS_DIALECT_META.subLabel})
            </span>
            <span className="mds-b07-stress-pos-badge">
              {ZAANS_DIALECT_META.region}
            </span>
          </div>
          <p className="mds-b07-coach-tip" style={{ marginTop: '6px' }}>
            <strong>계통·기층:</strong> {ZAANS_DIALECT_META.classification}. {ZAANS_DIALECT_META.frisianSubstrate}
          </p>
          <p className="mds-b07-coach-tip" style={{ marginTop: '4px' }}>
            <strong>역사적 배경:</strong> {ZAANS_DIALECT_META.culturalBackground}
          </p>
          <p className="mds-b07-coach-tip" style={{ marginTop: '4px' }}>
            <strong>문법·어휘:</strong> {ZAANS_DIALECT_META.lexicalAndGrammaticalFeatures.join(' · ')}
          </p>
          <div className="mds-b07-word-chips" style={{ marginTop: '8px' }}>
            {ZAANS_DIALECT_META.signatureWords.map((sw) => (
              <button
                key={sw.word}
                type="button"
                className="mds-b07-word-chip chip-rule"
                lang="nl-NL"
                title={`${sw.word} (${sw.meaningKo}) — ${sw.note}`}
                onClick={() => void onSpeakDutchText(sw.tts, sw.word)}
                data-testid={`n39_zaans_word_${sw.word}`}
              >
                <span>{sw.word}</span>
                <span className="mds-b07-word-arrow"> · {sw.meaningKo}</span>
              </button>
            ))}
          </div>
        </div>
      )}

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
            ② {isLimburg ? '림뷔르흐' : isZaansActive ? '자안담 (Zaans)' : '북홀란드'} 방언 표기문 (Display · 적용 규칙 {compiled.appliedCount}건)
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
            ③ TTS 최종 발화문 (Speech · {voiceShort} · {effectiveRate.toFixed(2)}x · 5중 TTS 방화벽 · 260자 무끊김)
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
              : isZaansActive
                ? '🔊 자안담(Zaans) 재생 중...'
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
                : isZaansActive
                  ? '⚖️ 표준→자안담 귀비교'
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

      {/* 하단 1:1 단어 칩 드로어 (클릭 즉시 전역 TTS 안전화 문자열로 단독 발음) */}
      {showCoachDrawer && (
        <div className="mds-b07-coach-drawer">
          <div className="mds-b07-coach-heading">
            {isLimburg
              ? '🇳🇱 림뷔르흐 1:1 단어 칩 — 단어를 누르면 전역 TTS 안전 보정본으로 nl-BE(Zachte G) 단독 발음합니다'
              : isZaansActive
                ? '🇳🇱 자안담(Zaans) 1:1 단어 칩 — 단어를 누르면 전역 TTS 안전 보정본으로 단독 발음합니다'
                : '🇳🇱 북홀란드 1:1 단어 칩 — 단어를 누르면 전역 TTS 안전 보정본으로 단독 발음합니다'}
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
                    void onSpeakDutchText(chip.ttsText, chip.compiled);
                  }}
                  title={
                    chip.ttsAdjusted
                      ? `${chip.original} → 표기: ${chip.compiled} / TTS: ${chip.ttsText} (${chip.ruleTag})`
                      : chip.changed && chip.ruleTag
                        ? `${chip.original} → ${chip.compiled} (${chip.ruleTag})`
                        : chip.original
                  }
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
                    → 표기: {activeChip.compiled} · TTS: {activeChip.ttsText}
                  </span>
                </span>
                <span className="mds-b07-stress-pos-badge">
                  {activeChip.ruleTag
                    ? `적용 규칙: ${activeChip.ruleTag}`
                    : '표준 철자 유지'}
                </span>
              </div>
              <p className="mds-b07-coach-tip">💬 {getDutchCoachTip(blockId, activeChip)}</p>
            </div>
          )}
        </div>
      )}
        </>
      )}
    </article>
  );
});

DutchDialectCoachCard.displayName = 'DutchDialectCoachCard';
