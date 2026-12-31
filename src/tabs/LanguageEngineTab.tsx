import { useRef } from 'react';
import {
  CATCHPHRASE_BANK,
  MDS_BLOCKS,
  getBlockSpec,
  type BlockFilterMode,
  type GenderSlot,
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
} from '../engine/mdsSpecs';
import type { LatinPronunciationMode } from '../engine/latinItalianP2gEngine';
import type { SpbEraMode } from '../engine/spbEkanyeP2gEngine';
import type {
  EchoSilenceMs,
  ShadowingProgress,
} from '../services/polyglotTrainingRunner';
import { MasterLed25Deck } from '../components/MasterLed25Deck';
import { B07SpbNativeCoachCard } from '../components/B07SpbNativeCoachCard';
import { DutchDialectCoachCard } from '../components/DutchDialectCoachCard';
import { ExpandedDialectCoachCard } from '../components/ExpandedDialectCoachCard';
import { GeorgianCoachCard } from '../components/GeorgianCoachCard';
import { LanguageBlockCard } from '../components/LanguageBlockCard';
import { A35ErrorBoundary } from '../components/A35ErrorBoundary';
import { AutoDetectLanguageBoard } from '../components/AutoDetectLanguageBoard';
import type { SpbCompilerOptions } from '../engines/spb/spbStressDrivenP2gCompiler';
import type {
  LimburgFlags,
  NorthHollandFlags,
} from '../engines/dutch/dutchDialectCompiler';
import {
  getExpandedDialectPanelSpec,
  isExpandedDialectEngineId,
  type ExpandedDialectEngineId,
  type ExpandedDialectFlags,
  type ExpandedDialectFlagsMap,
} from '../engines/regional/expandedDialectPanelsCompiler';

interface LanguageEngineTabProps {
  inputText: string;
  isTranslating: boolean;
  currentBundle: MultilingualSentenceBundle;
  packets: Record<string, RenderedBlockPacket>;
  genders: Record<string, GenderSlot>;
  selectedBlockId: string;
  playingBlockId: string | null;
  filterMode: BlockFilterMode;
  showP2gDebug: boolean;
  latinMode: LatinPronunciationMode;
  spbEraMode: SpbEraMode;
  spbClassicShchEnabled: boolean;
  spbEkanyeEnabled: boolean;
  spbCompilerOptions: SpbCompilerOptions;
  n38Flags: LimburgFlags;
  n39Flags: NorthHollandFlags;
  allDialectCoachesCollapsed: boolean;
  expandedDialectFlags: ExpandedDialectFlagsMap;
  uzbekTajikEnabled: boolean;
  isLoadingTajikCompanion: boolean;
  interBlockSilenceMs: number;
  echoSilenceMs: EchoSilenceMs;
  trainingProgress: ShadowingProgress;
  cachedBlockIds: Set<string>;
  onInputChange: (val: string) => void;
  onTranslateSubmit: () => void;
  onSelectCatchphrase: (bundle: MultilingualSentenceBundle) => void;
  onCycleCatchphrase: () => void;
  onToggleAllDialectCoachesCollapsed: () => void;
  onToggleUzbekTajik: () => void;
  onSpeakTajikCompanion: (tajikText: string) => Promise<void>;
  onCompareUzbekVsTajik: (tajikText: string) => Promise<void>;
  onChangeFilter: (mode: BlockFilterMode) => void;
  onToggleP2gDebug: () => void;
  onToggleLatinMode: () => void;
  onToggleSpbEraMode: () => void;
  onToggleSpbClassicShch: () => void;
  onToggleSpbEkanye: () => void;
  onChangeSpbCompilerOptions: (next: SpbCompilerOptions) => void;
  onChangeN38Flags: (next: LimburgFlags) => void;
  onChangeN39Flags: (next: NorthHollandFlags) => void;
  onChangeExpandedDialectFlags: (
    engineId: ExpandedDialectEngineId,
    next: ExpandedDialectFlags,
  ) => void;
  onSpeakB07CustomText: (p2gText: string, displayText: string, voiceId?: string) => Promise<void>;
  onCompareMoscowVsSpb: (spbVoiceId?: string) => Promise<void>;
  onSpeakDutchCustomText: (
    blockId: 'N38' | 'N39',
    ttsText: string,
    displayText: string,
  ) => Promise<void>;
  onCompareDutchStandardVsDialect: (blockId: 'N38' | 'N39') => Promise<void>;
  onSpeakExpandedDialectText: (
    engineId: ExpandedDialectEngineId,
    ttsText: string,
    displayText: string,
    rateOverride?: number,
    meta?: { isWordChip?: boolean; chipLabel?: string },
  ) => Promise<void>;
  onCompareStandardVsExpandedDialect: (
    engineId: ExpandedDialectEngineId,
    ttsText: string,
    displayText: string,
    rateOverride?: number,
  ) => Promise<void>;
  onSpeakGeorgianCustomText: (ttsText: string, displayText: string) => Promise<void>;
  onSelectAndPlay: (blockId: string) => void;
  onPlayPacket: (blockId: string) => void;
  onStart3StepCycle: (
    blockId: string,
    b07Override?: { p2gText?: string; displayText?: string; voiceId?: string },
  ) => void;
  onToggleGender: (blockId: string) => void;
  onPlayAllFiltered: () => void;
  onStopPlayback: () => void;
  onOpenGrammarForBlock: (blockId: string) => void;
  copiedAllBlocks: boolean;
  onCopyAll25Blocks: () => void;
  copiedCompact28: boolean;
  onCopyCompact28Lines: () => void;
}

export function LanguageEngineTab({
  inputText,
  isTranslating,
  currentBundle,
  packets,
  genders,
  selectedBlockId,
  playingBlockId,
  filterMode,
  showP2gDebug,
  latinMode,
  spbEraMode,
  spbClassicShchEnabled,
  spbEkanyeEnabled,
  spbCompilerOptions,
  n38Flags,
  n39Flags,
  allDialectCoachesCollapsed,
  expandedDialectFlags,
  uzbekTajikEnabled,
  isLoadingTajikCompanion,
  interBlockSilenceMs,
  echoSilenceMs,
  trainingProgress,
  cachedBlockIds,
  onInputChange,
  onTranslateSubmit,
  onSelectCatchphrase,
  onCycleCatchphrase,
  onToggleAllDialectCoachesCollapsed,
  onToggleUzbekTajik,
  onSpeakTajikCompanion,
  onCompareUzbekVsTajik,
  onChangeFilter,
  onToggleP2gDebug,
  onToggleLatinMode,
  onToggleSpbEraMode,
  onToggleSpbClassicShch,
  onToggleSpbEkanye,
  onChangeSpbCompilerOptions,
  onChangeN38Flags,
  onChangeN39Flags,
  onChangeExpandedDialectFlags,
  onSpeakB07CustomText,
  onCompareMoscowVsSpb,
  onSpeakDutchCustomText,
  onCompareDutchStandardVsDialect,
  onSpeakExpandedDialectText,
  onCompareStandardVsExpandedDialect,
  onSpeakGeorgianCustomText,
  onSelectAndPlay,
  onPlayPacket,
  onStart3StepCycle,
  onToggleGender,
  onPlayAllFiltered,
  onStopPlayback,
  onOpenGrammarForBlock,
  copiedAllBlocks,
  onCopyAll25Blocks,
  copiedCompact28,
  onCopyCompact28Lines,
}: LanguageEngineTabProps) {
  const freeInputRef = useRef<HTMLTextAreaElement | null>(null);
  const filteredBlocks = MDS_BLOCKS.filter((b) => {
    if (filterMode === 'all') return true;
    return b.group === filterMode;
  });
  const activeFilterIds = new Set(filteredBlocks.map((b) => b.id));
  const standardCount = MDS_BLOCKS.filter((b) => b.group === 'standard').length;
  const dialectCount = MDS_BLOCKS.filter((b) => b.group === 'dialect_regional').length;
  const classicalCount = MDS_BLOCKS.filter((b) => b.group === 'classical_p2g').length;
  const selectedSlot = getBlockSpec(selectedBlockId).gridSlot;
  const trainingSlot = getBlockSpec(trainingProgress.targetBlockId ?? selectedBlockId).gridSlot;

  const getP2gBoxLabel = (blockId: string): string => {
    if (blockId === 'B02') {
      return expandedDialectFlags.B02?.savoMode
        ? '핀란드 사보(Savolaismurteet · 🌲 사보사투리 ON · 0.95x) 이중모음·자음겹침·슈바 P2G:'
        : '페래포흐욜라(Peräpohjola / Perho · 0.92x) 북부 사투리 P2G (d→r · ts→tt · h-음위전환):';
    }
    if (blockId === 'B04') {
      return expandedDialectFlags.B04?.kuyaviaMode
        ? '폴란드 쿠야비(Gwara kujawska · 🌾 쿠야비사투리 ON · Zofia 0.94x · Łoj!/o→łu) P2G:'
        : '포즈난 비엘코폴스카(Wielkopolska · Marek 1.05x · Tej/tera/fest) 사투리 P2G:';
    }
    if (blockId === 'B05') return 'sk-SK Edge TTS P2G 입력 (UI 폴란드 문자 유지):';
    if (blockId === 'B06') return '모스크바 표준 [ʂn] 대비 Edge P2G (UI 정서법 булочной 유지):';
    if (blockId === 'B07') {
      if (spbEkanyeEnabled) {
        return spbEraMode === 'classic1920'
          ? 'SPb 정통 에까니예(ьэ/йэ/э) · ч-н · шч Edge P2G (23세 ♀ 원음):'
          : '현대 SPb 정통 에까니예(ьэ/йэ/э) · ч-н Edge P2G (23세 ♀ 원음):';
      }
      return spbEraMode === 'classic1920'
        ? '1920 고전 SPb 안전 P2G (ч-н / шч / 경음 · 23세 ♀ 원음):'
        : '현대 SPb 안전 P2G (ч-н · 23세 원음):';
    }
    if (blockId === 'B09') return '북독일 저지(Plattdeutsch) 비구개음화(S-t/S-p) · un→unn P2G 입력:';
    if (blockId === 'B10') return 'ar-SA 어말 탄윈-파타 → نْ P2G 입력 (UI 정서법 جِدًّا 유지):';
    if (blockId === 'B12') return 'ar-DZ 알제리 다르자 날카로운 스타카토 + 고역 EQ(2.8kHz +2.5dB) 입력:';
    if (blockId === 'B13') return 'en-US 뉴욕 Non-rhotic & aw-raising(wawm/cawfee/baykuhree) P2G 입력:';
    if (blockId === 'B14') return 'en-CA 캐나다 현지화 (Canadian Raising · eh) 입력:';
    if (blockId === 'B15') return 'en-GB-RyanNeural 영국식 영어 (영국 시민 · 0.98x) 입력:';
    if (blockId === 'B16') return 'kn-IN 칸나다(+0x0380) 1:1 P2G 입력 (슈와 탈락 0%):';
    if (blockId === 'B18') {
      return latinMode === 'classical'
        ? 'it-IT 고전 라틴어(Classical · sùnt 보호) P2G 입력:'
        : 'it-IT 교회 라틴어(Ecclesiastical · sùnt 보호) P2G 입력:';
    }
    if (blockId === 'B21') return 'es-CO 콜롬비아식 강화(ahorita/vea/buñuelos/deliciosísimos) 입력:';
    if (blockId === 'B22') return 'es-AR 아르헨티나식 강화(Che/Voseo/facturas/re ricas) 입력:';
    if (blockId === 'B24') return '우즈벡 키릴 UI → 1:1 무손실 라틴 Edge TTS P2G 입력:';
    if (blockId === 'N01') return '실레시아 사투리(Ślōnsko godka) UI ō 유지 · TTS o 치환 P2G 입력:';
    if (blockId === 'N03') return '바이에른 사투리(Bairisch · de-AT-JonasNeural 0.95x) P2G 입력:';
    if (blockId === 'N04') return '슈바벤 사투리(Schwäbisch · st→scht · -le 지소사) P2G 입력:';
    if (blockId === 'N05') return '이집트 방언(Masri · ar-EG-ShakirNeural 0.98x) 구어 P2G 입력:';
    if (blockId === 'N06') return '카타르 방언(Khaliji · ar-QA-MoazNeural 0.97x) 걸프 P2G 입력:';
    if (blockId === 'N07') return '티베트어 UI(བོད་སྐད་) 유지 · 음성 ne-NP 데바나가리 P2G 자동 전송:';
    if (blockId === 'N11') return '16세기 고전 차가타이어(چاغاتای RTL) → 고전 전사·낭독(uz-UZ 0.90x):';
    if (blockId === 'N37') return '네덜란드 표준어(ABN · nl-NL · 160자 무끊김) 원어 발음 P2G:';
    if (blockId === 'FY') return '서프리슬란트어(Frysk · fy 정자체 ↔ nl-NL 6대 치환 · Maarten/Fenna 0.95x) P2G:';
    if (blockId === 'N38') return '네덜란드 림뷔르흐(Limburgs · nl-BE Zachte G · 0.94x · 160자 무끊김) P2G:';
    if (blockId === 'N39') return '네덜란드 북홀란드(Noord-Hollands · nl-NL · 0.96x · 160자 무끊김) P2G:';
    if (blockId === 'N40') return '스웨덴 달라르나(Dalmål · sv-SE) 고형 모음·멜로디 억양 P2G:';
    if (blockId === 'N41') return '북부 노르웨이(Nordnorsk · nb-NO) 애포코페·preservesPitch=false P2G:';
    if (blockId === 'N43') return '북부 러시아 포모르(Поморский · N42 · ru-RU) 오카니예(О보존) P2G:';
    if (blockId === 'N44') return '에스토니아어(Eesti · N43 · et-EE) 3단계 장단(Q3) 운율 P2G:';
    if (blockId === 'N45') return '스위스 발리스 독일어(Walliserdeutsch · N44 · de-CH) 고형 알레만 P2G:';
    if (blockId === 'N46') return '코이네 그리스어(Κοινή · N45 · el-GR) 고전 낭송·운율 P2G:';
    if (blockId === 'N47') return '성서 히브리어(עברית מקראית · N46 · he-IL) 티베리아스 낭송 P2G:';
    if (blockId === 'KA') return '조지아어(ქართული · N47 · ka-GE · 0.96x · 240자 무끊김) 순수 음헤드룰리 TTS:';
    if (blockId === 'N48') return '라트비아어 리가 여성 전담(lv-LV-EveritaNeural ♀ 고정) 운율 P2G:';
    if (blockId === 'N49') return '리투아니아어 👑 49왕관 성역(Lietuvių · lt-LT) 장단·성조 P2G:';
    return 'Edge TTS P2G 입력:';
  };

  return (
    <div className="mds-tab-stack">
      {/* Free KO/EN Input & 49-Block Parallel Translation */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#FFE4C4' }}>
        <div className="mds-row-between">
          <div>
            <h2 className="mds-section-title">자유 입력 · 전언어 49블록 (7×7) 실시간 병렬 번역</h2>
            <p className="mds-helper-text">
              한국어·네덜란드어·서프리슬란트어(Frysk)·조지아어·영어·러시아어·아랍어·스웨덴어·노르웨이어·에스토니아어·그리스어·히브리어·라트비아어·리투아니아어 등 어떤 언어든 <strong>sl=auto</strong>로 자동 번역되며, 49블록(표준 {standardCount} + 사투리·고전·특수 P2G {dialectCount + classicalCount})이 100% 차별화 변환됩니다.
            </p>
          </div>
          <span className="mds-pastel-badge" style={{ backgroundColor: '#FFE4C4' }}>
            {currentBundle.categoryTag}
          </span>
        </div>

        <AutoDetectLanguageBoard
          isTranslating={isTranslating}
          charCount={inputText.trim().length}
        />

        <textarea
          ref={freeInputRef}
          className="mds-textarea"
          rows={2}
          value={inputText}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder="한국어·네덜란드어·조지아어·영어·러시아어·아랍어 등 어떤 언어든 입력하세요..."
          aria-label="번역할 다국어 문장 자유 입력"
        />

        <div className="mds-action-row">
          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#C7F2E3' }}
            onClick={onTranslateSubmit}
            disabled={isTranslating || !inputText.trim()}
          >
            {isTranslating ? '⏳ 49블록 번역 중...' : '🌐 49블록 번역 적용'}
          </button>

          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#FFD6E0', color: '#1A1D24' }}
            onClick={() => {
              onInputChange('');
              window.setTimeout(() => freeInputRef.current?.focus(), 0);
            }}
            aria-label="자유 입력창 내용 즉시 지우기"
          >
            🗑️ 지우기
          </button>

          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#FFF0C2' }}
            onClick={onCycleCatchphrase}
          >
            🎲 다음 핵심 예문
          </button>

          <button
            type="button"
            className="mds-pastel-btn"
            style={{
              backgroundColor: allDialectCoachesCollapsed ? '#D4F4DD' : '#E2E8F0',
              color: '#1A1D24',
            }}
            onClick={onToggleAllDialectCoachesCollapsed}
            aria-pressed={allDialectCoachesCollapsed}
            data-testid="toggle_all_dialect_coaches_btn"
          >
            {allDialectCoachesCollapsed
              ? '📂 모든 사투리 코치 펼치기'
              : '📦 모든 사투리 코치 접기'}
          </button>

          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#F9D5E5' }}
            onClick={() => onOpenGrammarForBlock(selectedBlockId)}
          >
            🧩 {selectedSlot} 문법 시각화
          </button>

          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#C4FAF8' }}
            onClick={onCopyAll25Blocks}
            aria-label="현재 49블록 전체 번역본과 IPA를 클립보드에 복사"
          >
            {copiedAllBlocks ? '✅ 49블록 복사 완료!' : '📋 49블록 전체 복사'}
          </button>

          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#FFF3B0' }}
            onClick={onCopyCompact28Lines}
            aria-label="한국어 영어 중국어 3줄과 49개 번역 원문만 순수 52줄로 간략 복사"
          >
            {copiedCompact28 ? '✅ 간략 52줄 복사 완료!' : '📄 간략 복사'}
          </button>
        </div>

        <div className="mds-chip-scroll" role="list" aria-label="기본 예문 뱅크">
          {CATCHPHRASE_BANK.map((cp) => {
            const active = cp.id === currentBundle.id;
            return (
              <button
                key={cp.id}
                type="button"
                className={`mds-filter-chip ${active ? 'active' : ''}`}
                style={active ? { backgroundColor: '#FFE4C4' } : undefined}
                onClick={() => onSelectCatchphrase(cp)}
              >
                {cp.titleKo}
              </button>
            );
          })}
        </div>
      </section>

      {/* Filter + Sequence Controls + 4x4 Master LED 16-Block Deck */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#D6E6F2' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div className="mds-chip-row">
            <button
              type="button"
              className={`mds-filter-chip ${filterMode === 'all' ? 'active' : ''}`}
              style={filterMode === 'all' ? { backgroundColor: '#DFD3FF' } : undefined}
              onClick={() => onChangeFilter('all')}
            >
              전체 {MDS_BLOCKS.length}
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${filterMode === 'standard' ? 'active' : ''}`}
              style={filterMode === 'standard' ? { backgroundColor: '#A8E6CF' } : undefined}
              onClick={() => onChangeFilter('standard')}
            >
              표준 {standardCount}
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${filterMode === 'dialect_regional' ? 'active' : ''}`}
              style={filterMode === 'dialect_regional' ? { backgroundColor: '#FFC3A0' } : undefined}
              onClick={() => onChangeFilter('dialect_regional')}
            >
              사투리·지역 {dialectCount}
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${filterMode === 'classical_p2g' ? 'active' : ''}`}
              style={filterMode === 'classical_p2g' ? { backgroundColor: '#FFDCA8' } : undefined}
              onClick={() => onChangeFilter('classical_p2g')}
            >
              고전·특수 P2G {classicalCount} ★
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${showP2gDebug ? 'active' : ''}`}
              style={showP2gDebug ? { backgroundColor: '#FFF0C2' } : undefined}
              onClick={onToggleP2gDebug}
            >
              {showP2gDebug ? '🔬 P2G ON' : '🔬 P2G'}
            </button>
            <button
              type="button"
              className="mds-filter-chip active"
              style={{ backgroundColor: '#F4C2C2' }}
              onClick={onToggleLatinMode}
            >
              G27 라틴: {latinMode === 'classical' ? '고전(기본)' : '교회'}
            </button>
          </div>

          <div className="mds-chip-row">
            <button
              type="button"
              className="mds-pastel-btn"
              style={{
                backgroundColor:
                  trainingProgress.active && trainingProgress.mode === 'cycle_3step'
                    ? '#FFCBC1'
                    : '#DFD3FF',
              }}
              onClick={() =>
                trainingProgress.active && trainingProgress.mode === 'cycle_3step'
                  ? onStopPlayback()
                  : onStart3StepCycle(selectedBlockId)
              }
            >
              {trainingProgress.active && trainingProgress.mode === 'cycle_3step'
                ? `■ 3단 체화 정지 (${selectedSlot})`
                : `🧠 3단 체화 (한→느림→원속) · ${selectedSlot}`}
            </button>
            <button
              type="button"
              className="mds-pastel-btn"
              style={{ backgroundColor: '#C7F2E3' }}
              onClick={onPlayAllFiltered}
            >
              ▶ {filteredBlocks.length}블록 순차 재생 ({(interBlockSilenceMs / 1000).toFixed(1)}s)
            </button>
            <button
              type="button"
              className="mds-pastel-btn"
              style={{ backgroundColor: '#FFCBC1' }}
              onClick={onStopPlayback}
              disabled={!playingBlockId && !trainingProgress.active}
            >
              ⏹ 정지
            </button>
          </div>
        </div>
        {trainingProgress.active && trainingProgress.mode === 'cycle_3step' && (
          <div className="mds-shadowing-status-pill" role="status" aria-live="polite">
            <span>
              {trainingProgress.phase === 'ko_intro'
                ? `🧠 ${trainingSlot} 3단 체화 1/3 · 한국어 의미 각인`
                : trainingProgress.phase === 'slow_target'
                  ? `🧠 ${trainingSlot} 3단 체화 2/3 · 0.85x 느림 해부`
                  : trainingProgress.phase === 'echo_wait'
                    ? `🧠 ${trainingSlot} 따라 말하기 ${(trainingProgress.echoRemainingMs / 1000).toFixed(1)}s (에코 ${(echoSilenceMs / 1000).toFixed(1)}s)`
                    : `🧠 ${trainingSlot} 3단 체화 3/3 · 원속도 리듬 고정`}
            </span>
          </div>
        )}

        <MasterLed25Deck
          blocks={MDS_BLOCKS}
          genders={genders}
          selectedBlockId={selectedBlockId}
          playingBlockId={playingBlockId}
          activeFilterIds={activeFilterIds}
          cachedBlockIds={cachedBlockIds}
          onSelectAndPlay={onSelectAndPlay}
          onToggleGender={onToggleGender}
        />
      </section>

      {/* 49-Block Detailed Cards */}
      <section className="mds-block-cards-grid" aria-label="49개 언어 블록 상세 카드">
        {filteredBlocks.map((spec) => {
          const packet = packets[spec.id];
          if (!packet) return null;
          const isPlaying = playingBlockId === spec.id;
          const isSelected = selectedBlockId === spec.id;
          const slot = genders[spec.id] ?? 'primary';

          if (isExpandedDialectEngineId(spec.id)) {
            const panelSpec = getExpandedDialectPanelSpec(spec.id);
            const rawStandardSource =
              spec.id === 'FY'
                ? (currentBundle.rawBlockTexts.FY ?? packet.displayText)
                : (currentBundle.rawBlockTexts[panelSpec.standardRefId] ??
                  currentBundle.rawBlockTexts[spec.id] ??
                  packet.displayText);
            const standardRef =
              packets[panelSpec.standardRefId]?.displayText ??
              currentBundle.rawBlockTexts[panelSpec.standardRefId];
            return (
              <A35ErrorBoundary
                key={spec.id}
                sectionTitle={`${panelSpec.blockId} ${panelSpec.name} 코치`}
                onReset={onStopPlayback}
              >
                <ExpandedDialectCoachCard
                  engineId={spec.id}
                  standardSourceText={rawStandardSource}
                  standardReferenceText={standardRef}
                  flags={expandedDialectFlags[spec.id]}
                  onChangeFlags={(next) => onChangeExpandedDialectFlags(spec.id, next)}
                  allCoachesCollapsed={allDialectCoachesCollapsed}
                  genderSlot={slot}
                  activeVoice={packet.voice}
                  isSelected={isSelected}
                  isPlaying={isPlaying}
                  isCached={cachedBlockIds.has(spec.id)}
                  onToggleGender={() => onToggleGender(spec.id)}
                  onStopPlayback={onStopPlayback}
                  onSpeakDialectText={(ttsText, displayText, rateOverride, meta) =>
                    onSpeakExpandedDialectText(spec.id, ttsText, displayText, rateOverride, meta)
                  }
                  onCompareStandardVsDialect={(ttsText, displayText, rateOverride) =>
                    onCompareStandardVsExpandedDialect(spec.id, ttsText, displayText, rateOverride)
                  }
                  onOpenGrammarTab={() => onOpenGrammarForBlock(spec.id)}
                  onRun3StepCycle={(ttsText, displayText) =>
                    onStart3StepCycle(spec.id, { p2gText: ttsText, displayText })
                  }
                />
              </A35ErrorBoundary>
            );
          }

          if (spec.id === 'B07') {
            const rawSpbSource =
              currentBundle.rawBlockTexts.B07 ??
              currentBundle.rawBlockTexts.B06 ??
              packet.displayText;
            const moscowRef = packets.B06?.displayText ?? currentBundle.rawBlockTexts.B06;
            return (
              <A35ErrorBoundary
                key={spec.id}
                sectionTitle="B07 상트페테르부르크 사투리 코치"
                onReset={onStopPlayback}
              >
                <B07SpbNativeCoachCard
                  russianSourceText={rawSpbSource}
                  moscowReferenceText={moscowRef}
                  options={spbCompilerOptions}
                  onChangeOptions={onChangeSpbCompilerOptions}
                  allCoachesCollapsed={allDialectCoachesCollapsed}
                  genderSlot={slot}
                  activeVoice={packet.voice}
                  playbackRate={packet.playbackRate}
                  isSelected={isSelected}
                  isPlaying={isPlaying}
                  isCached={cachedBlockIds.has('B07')}
                  onToggleGender={() => onToggleGender('B07')}
                  onSpeakSpbText={onSpeakB07CustomText}
                  onCompareMoscowVsSpb={onCompareMoscowVsSpb}
                  onOpenGrammarTab={() => onOpenGrammarForBlock('B07')}
                  onRun3StepCycle={(p2gText, displayText, voiceId) =>
                    onStart3StepCycle('B07', { p2gText, displayText, voiceId })
                  }
                />
              </A35ErrorBoundary>
            );
          }

          if (spec.id === 'N38' || spec.id === 'N39') {
            const rawDutchSource =
              currentBundle.rawBlockTexts[spec.id] ??
              currentBundle.rawBlockTexts.N37 ??
              packet.displayText;
            const standardDutchRef =
              packets.N37?.displayText ?? currentBundle.rawBlockTexts.N37;
            return (
              <A35ErrorBoundary
                key={spec.id}
                sectionTitle={
                  spec.id === 'N38'
                    ? 'N38 네덜란드 림뷔르흐 방언 코치'
                    : 'N39 네덜란드 북홀란드 방언 코치'
                }
                onReset={onStopPlayback}
              >
                <DutchDialectCoachCard
                  blockId={spec.id}
                  standardDutchSourceText={rawDutchSource}
                  standardDutchReferenceText={standardDutchRef}
                  limburgFlags={n38Flags}
                  northHollandFlags={n39Flags}
                  onChangeLimburgFlags={onChangeN38Flags}
                  onChangeNorthHollandFlags={onChangeN39Flags}
                  allCoachesCollapsed={allDialectCoachesCollapsed}
                  genderSlot={slot}
                  activeVoice={packet.voice}
                  playbackRate={packet.playbackRate}
                  isSelected={isSelected}
                  isPlaying={isPlaying}
                  isCached={cachedBlockIds.has(spec.id)}
                  onToggleGender={() => onToggleGender(spec.id)}
                  onSpeakDutchText={(ttsText, displayText) =>
                    onSpeakDutchCustomText(spec.id as 'N38' | 'N39', ttsText, displayText)
                  }
                  onCompareStandardVsDialect={() =>
                    onCompareDutchStandardVsDialect(spec.id as 'N38' | 'N39')
                  }
                  onOpenGrammarTab={() => onOpenGrammarForBlock(spec.id)}
                  onRun3StepCycle={(ttsText, displayText) =>
                    onStart3StepCycle(spec.id, { p2gText: ttsText, displayText })
                  }
                />
              </A35ErrorBoundary>
            );
          }

          if (spec.id === 'KA') {
            const rawGeorgianSource =
              currentBundle.rawBlockTexts.KA ?? packet.displayText;
            return (
              <A35ErrorBoundary
                key={spec.id}
                sectionTitle="N47 조지아어 (ქართული) 음헤드룰리 코치"
                onReset={onStopPlayback}
              >
                <GeorgianCoachCard
                  georgianSourceText={rawGeorgianSource}
                  allCoachesCollapsed={allDialectCoachesCollapsed}
                  genderSlot={slot}
                  activeVoice={packet.voice}
                  playbackRate={packet.playbackRate}
                  isSelected={isSelected}
                  isPlaying={isPlaying}
                  isCached={cachedBlockIds.has('KA')}
                  onToggleGender={() => onToggleGender('KA')}
                  onSpeakGeorgianText={onSpeakGeorgianCustomText}
                  onOpenGrammarTab={() => onOpenGrammarForBlock('KA')}
                  onRun3StepCycle={(ttsText, displayText) =>
                    onStart3StepCycle('KA', { p2gText: ttsText, displayText })
                  }
                />
              </A35ErrorBoundary>
            );
          }

          return (
            <LanguageBlockCard
              key={spec.id}
              spec={spec}
              packet={packet}
              slot={slot}
              isPlaying={isPlaying}
              isSelected={isSelected}
              showP2gDebug={showP2gDebug}
              latinMode={latinMode}
              p2gBoxLabel={getP2gBoxLabel(spec.id)}
              uzbekTajikEnabled={spec.id === 'B24' ? uzbekTajikEnabled : false}
              tajikCompanionText={
                spec.id === 'B24' ? currentBundle.tajikCompanionText : undefined
              }
              isLoadingTajik={spec.id === 'B24' ? isLoadingTajikCompanion : false}
              onToggleLatinMode={onToggleLatinMode}
              onToggleUzbekTajik={spec.id === 'B24' ? onToggleUzbekTajik : undefined}
              onSpeakTajikCompanion={
                spec.id === 'B24'
                  ? (tgText) => void onSpeakTajikCompanion(tgText)
                  : undefined
              }
              onCompareUzbekVsTajik={
                spec.id === 'B24'
                  ? (tgText) => void onCompareUzbekVsTajik(tgText)
                  : undefined
              }
              onToggleGender={onToggleGender}
              onStart3StepCycle={onStart3StepCycle}
              onOpenGrammarForBlock={onOpenGrammarForBlock}
              onPlayPacket={onPlayPacket}
            />
          );
        })}
      </section>
    </div>
  );
}
