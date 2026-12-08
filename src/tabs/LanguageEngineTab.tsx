import { useRef } from 'react';
import {
  CATCHPHRASE_BANK,
  MDS_BLOCKS,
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
import type { SpbCompilerOptions } from '../engines/spb/spbStressDrivenP2gCompiler';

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
  interBlockSilenceMs: number;
  echoSilenceMs: EchoSilenceMs;
  trainingProgress: ShadowingProgress;
  cachedBlockIds: Set<string>;
  onInputChange: (val: string) => void;
  onTranslateSubmit: () => void;
  onSelectCatchphrase: (bundle: MultilingualSentenceBundle) => void;
  onCycleCatchphrase: () => void;
  onChangeFilter: (mode: BlockFilterMode) => void;
  onToggleP2gDebug: () => void;
  onToggleLatinMode: () => void;
  onToggleSpbEraMode: () => void;
  onToggleSpbClassicShch: () => void;
  onToggleSpbEkanye: () => void;
  onChangeSpbCompilerOptions: (next: SpbCompilerOptions) => void;
  onSpeakB07CustomText: (p2gText: string, displayText: string) => Promise<void>;
  onCompareMoscowVsSpb: () => Promise<void>;
  onSelectAndPlay: (blockId: string) => void;
  onPlayPacket: (blockId: string) => void;
  onStart3StepCycle: (blockId: string) => void;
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
  interBlockSilenceMs,
  echoSilenceMs,
  trainingProgress,
  cachedBlockIds,
  onInputChange,
  onTranslateSubmit,
  onSelectCatchphrase,
  onCycleCatchphrase,
  onChangeFilter,
  onToggleP2gDebug,
  onToggleLatinMode,
  onToggleSpbEraMode,
  onToggleSpbClassicShch,
  onToggleSpbEkanye,
  onChangeSpbCompilerOptions,
  onSpeakB07CustomText,
  onCompareMoscowVsSpb,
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

  const getP2gBoxLabel = (blockId: string): string => {
    if (blockId === 'B02') return '페래포흐욜라(Peräpohjola) 북부 사투리 P2G (h-음위전환 · d-탈락):';
    if (blockId === 'B04') return '포즈난 비엘코폴스카(Wielkopolska) 사투리 P2G (Tej/tera/fest):';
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
    return 'Edge TTS P2G 입력:';
  };

  return (
    <div className="mds-tab-stack">
      {/* Free KO/EN Input & 25-Block Parallel Translation */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#FFE4C4' }}>
        <div className="mds-row-between">
          <div>
            <h2 className="mds-section-title">자유 입력 · 25블록 실시간 병렬 번역</h2>
            <p className="mds-helper-text">
              한국어 또는 영어를 입력하면 핀란드·폴란드·러시아·독일·아랍·영미·인도아리아·고전·로망스·중앙아시아 25블록과 간체중국어로 동시 변환됩니다.
            </p>
          </div>
          <span className="mds-pastel-badge" style={{ backgroundColor: '#FFE4C4' }}>
            {currentBundle.categoryTag}
          </span>
        </div>

        <textarea
          ref={freeInputRef}
          className="mds-textarea"
          rows={2}
          value={inputText}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder="한국어 또는 영어 문장을 입력하세요..."
          aria-label="번역할 한국어 또는 영어 문장 입력"
        />

        <div className="mds-action-row">
          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#C7F2E3' }}
            onClick={onTranslateSubmit}
            disabled={isTranslating || !inputText.trim()}
          >
            {isTranslating ? '⏳ 25블록 번역 중...' : '🌐 25블록 번역 적용'}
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
            style={{ backgroundColor: '#F9D5E5' }}
            onClick={() => onOpenGrammarForBlock(selectedBlockId)}
          >
            🧩 {selectedBlockId} 문법 시각화
          </button>

          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#C4FAF8' }}
            onClick={onCopyAll25Blocks}
            aria-label="현재 25블록 전체 번역본과 IPA를 클립보드에 복사"
          >
            {copiedAllBlocks ? '✅ 25블록 복사 완료!' : '📋 25블록 전체 복사'}
          </button>

          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#FFF3B0' }}
            onClick={onCopyCompact28Lines}
            aria-label="한국어 영어 중국어 3줄과 25개 번역 원문만 순수 28줄로 간략 복사"
          >
            {copiedCompact28 ? '✅ 간략 28줄 복사 완료!' : '📄 간략 복사'}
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
              B18 라틴: {latinMode === 'classical' ? '고전(기본)' : '교회'}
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
                ? `■ 3단 체화 정지 (${selectedBlockId})`
                : `🧠 3단 체화 (한→느림→원속) · ${selectedBlockId}`}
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
                ? `🧠 ${trainingProgress.targetBlockId ?? selectedBlockId} 3단 체화 1/3 · 한국어 의미 각인`
                : trainingProgress.phase === 'slow_target'
                  ? `🧠 ${trainingProgress.targetBlockId ?? selectedBlockId} 3단 체화 2/3 · 0.85x 느림 해부`
                  : trainingProgress.phase === 'echo_wait'
                    ? `🧠 ${trainingProgress.targetBlockId ?? selectedBlockId} 따라 말하기 ${(trainingProgress.echoRemainingMs / 1000).toFixed(1)}s (에코 ${(echoSilenceMs / 1000).toFixed(1)}s)`
                    : `🧠 ${trainingProgress.targetBlockId ?? selectedBlockId} 3단 체화 3/3 · 원속도 리듬 고정`}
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

      {/* 25-Block Detailed Cards */}
      <section className="mds-block-cards-grid" aria-label="25개 언어 블록 상세 카드">
        {filteredBlocks.map((spec) => {
          const packet = packets[spec.id];
          if (!packet) return null;
          const isPlaying = playingBlockId === spec.id;
          const isSelected = selectedBlockId === spec.id;
          const slot = genders[spec.id] ?? 'primary';

          if (spec.id === 'B07') {
            const rawSpbSource =
              currentBundle.rawBlockTexts.B07 ??
              currentBundle.rawBlockTexts.B06 ??
              packet.displayText;
            const moscowRef = packets.B06?.displayText ?? currentBundle.rawBlockTexts.B06;
            return (
              <B07SpbNativeCoachCard
                key={spec.id}
                russianSourceText={rawSpbSource}
                moscowReferenceText={moscowRef}
                options={spbCompilerOptions}
                onChangeOptions={onChangeSpbCompilerOptions}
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
                onRun3StepCycle={() => onStart3StepCycle('B07')}
              />
            );
          }

          const genderLabel =
            slot === 'primary'
              ? `1순위 ${spec.primarySymbol}`
              : `2순위 ${spec.secondarySymbol}`;
          const hasP2gDiff = packet.displayText !== packet.edgeTtsInputText;

          return (
            <article
              key={spec.id}
              className={`mds-block-card ${isPlaying ? 'playing' : ''} ${isSelected ? 'selected' : ''}`}
              style={{ ['--card-pastel' as string]: spec.pastelHex }}
            >
              <div className="mds-row-between mds-wrap-gap">
                <div className="mds-card-title-group">
                  <span className="mds-pastel-badge" style={{ backgroundColor: spec.pastelHex }}>
                    {spec.id}
                  </span>
                  <strong>{spec.nameKo}</strong>
                  <span className="mds-muted-tag">{spec.nativeSubtitle}</span>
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
                  {spec.id === 'B07' && (
                    <>
                      <button
                        type="button"
                        className="mds-mini-btn"
                        style={{ backgroundColor: spbEkanyeEnabled ? '#A8E6CF' : '#EDE0D4' }}
                        onClick={onToggleSpbEkanye}
                        aria-label="SPb 정통 에까니예 P2G 토글"
                      >
                        정통 에까니예 {spbEkanyeEnabled ? 'ON' : 'OFF'}
                      </button>
                      <button
                        type="button"
                        className="mds-mini-btn"
                        style={{ backgroundColor: spbEraMode === 'classic1920' ? '#A2D2FF' : '#D6E6F2' }}
                        onClick={onToggleSpbEraMode}
                        aria-label="SPb 1920 고전 방언과 현대 방언 전환"
                      >
                        {spbEraMode === 'classic1920' ? '🏛️ 1920 고전 SPb (기본)' : '🏙️ 현대 SPb'}
                      </button>
                      <button
                        type="button"
                        className="mds-mini-btn"
                        style={{ backgroundColor: spbClassicShchEnabled ? '#A2D2FF' : '#EDE0D4' }}
                        onClick={onToggleSpbClassicShch}
                        aria-label="SPb 고전 щ→шч 발음 토글"
                      >
                        щ→шч:{spbClassicShchEnabled ? 'ON' : 'OFF'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#D6E6F2' }}
                    onClick={() => onToggleGender(spec.id)}
                    aria-label={`${spec.nameKo} 성별 전환`}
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
                  <span className="mds-p2g-label">{getP2gBoxLabel(spec.id)}</span>
                  <code>{packet.edgeTtsInputText}</code>
                </div>
              )}

              <div className="mds-card-meta-footer">
                <span>화자: {packet.voice}</span>
                <span>
                  {spec.id === 'B07'
                    ? `배속 ${packet.playbackRate.toFixed(2)}x · SPb 정통 에까니예 (23세 ${
                        (genders[spec.id] ?? 'primary') === 'primary'
                          ? spec.primarySymbol
                          : spec.secondarySymbol
                      } 원음)`
                    : spec.useSharpCrispEq
                      ? `배속 ${packet.playbackRate.toFixed(2)}x · ⚡ 날카로운 고역 EQ (+2.5dB 2.8kHz)`
                      : `배속: ${packet.playbackRate.toFixed(2)}x · ${spec.scriptLabel}`}
                </span>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
