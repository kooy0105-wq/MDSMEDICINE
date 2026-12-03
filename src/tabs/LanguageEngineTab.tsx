import {
  CATCHPHRASE_BANK,
  MDS_BLOCKS,
  type BlockFilterMode,
  type GenderSlot,
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
} from '../engine/mdsSpecs';
import { MasterLed9Deck } from '../components/MasterLed9Deck';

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
  interBlockSilenceMs: number;
  cachedBlockIds: Set<string>;
  onInputChange: (val: string) => void;
  onTranslateSubmit: () => void;
  onSelectCatchphrase: (bundle: MultilingualSentenceBundle) => void;
  onCycleCatchphrase: () => void;
  onChangeFilter: (mode: BlockFilterMode) => void;
  onToggleP2gDebug: () => void;
  onSelectAndPlay: (blockId: string) => void;
  onPlayPacket: (blockId: string) => void;
  onToggleGender: (blockId: string) => void;
  onPlayAllFiltered: () => void;
  onStopPlayback: () => void;
  onOpenGrammarForBlock: (blockId: string) => void;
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
  interBlockSilenceMs,
  cachedBlockIds,
  onInputChange,
  onTranslateSubmit,
  onSelectCatchphrase,
  onCycleCatchphrase,
  onChangeFilter,
  onToggleP2gDebug,
  onSelectAndPlay,
  onPlayPacket,
  onToggleGender,
  onPlayAllFiltered,
  onStopPlayback,
  onOpenGrammarForBlock,
}: LanguageEngineTabProps) {
  const filteredBlocks = MDS_BLOCKS.filter((b) => {
    if (filterMode === 'standard') return !b.isDialect;
    if (filterMode === 'dialect') return b.isDialect;
    return true;
  });

  return (
    <div className="mds-tab-stack">
      {/* Free KO/EN Input & Translation Card */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#FFE4C4' }}>
        <div className="mds-row-between">
          <div>
            <h2 className="mds-section-title">자유 입력 · 9블록 실시간 병렬 번역</h2>
            <p className="mds-helper-text">
              한국어 또는 영어를 입력하면 FI·PL·구랄·RU·SPb·DE·AR·US·UK 9개 블록과 간체중국어로 동시 변환됩니다.
            </p>
          </div>
          <span className="mds-pastel-badge" style={{ backgroundColor: '#FFE4C4' }}>
            {currentBundle.categoryTag}
          </span>
        </div>

        <textarea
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
            {isTranslating ? '⏳ 9블록 번역 중...' : '🌐 9블록 번역 적용'}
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

      {/* Filter + Sequence Controls + 3x3 Master LED Deck */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#D6E6F2' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div className="mds-chip-row">
            <button
              type="button"
              className={`mds-filter-chip ${filterMode === 'all' ? 'active' : ''}`}
              style={filterMode === 'all' ? { backgroundColor: '#DFD3FF' } : undefined}
              onClick={() => onChangeFilter('all')}
            >
              전체 9블록
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${filterMode === 'standard' ? 'active' : ''}`}
              style={filterMode === 'standard' ? { backgroundColor: '#A8E6CF' } : undefined}
              onClick={() => onChangeFilter('standard')}
            >
              표준 7종
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${filterMode === 'dialect' ? 'active' : ''}`}
              style={filterMode === 'dialect' ? { backgroundColor: '#FFC3A0' } : undefined}
              onClick={() => onChangeFilter('dialect')}
            >
              사투리 2종 ★
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${showP2gDebug ? 'active' : ''}`}
              style={showP2gDebug ? { backgroundColor: '#FFF0C2' } : undefined}
              onClick={onToggleP2gDebug}
            >
              {showP2gDebug ? '🔬 P2G 표시 ON' : '🔬 P2G 미리보기'}
            </button>
          </div>

          <div className="mds-chip-row">
            <button
              type="button"
              className="mds-pastel-btn"
              style={{ backgroundColor: '#C7F2E3' }}
              onClick={onPlayAllFiltered}
            >
              ▶ 전체 순차 재생 ({(interBlockSilenceMs / 1000).toFixed(1)}s)
            </button>
            <button
              type="button"
              className="mds-pastel-btn"
              style={{ backgroundColor: '#FFCBC1' }}
              onClick={onStopPlayback}
              disabled={!playingBlockId}
            >
              ⏹ 정지
            </button>
          </div>
        </div>

        <MasterLed9Deck
          blocks={MDS_BLOCKS}
          genders={genders}
          selectedBlockId={selectedBlockId}
          playingBlockId={playingBlockId}
          cachedBlockIds={cachedBlockIds}
          onSelectAndPlay={onSelectAndPlay}
          onToggleGender={onToggleGender}
        />
      </section>

      {/* 9-Block Detailed Cards */}
      <section className="mds-block-cards-grid" aria-label="9개 언어 블록 상세 카드">
        {filteredBlocks.map((spec) => {
          const packet = packets[spec.id];
          if (!packet) return null;
          const isPlaying = playingBlockId === spec.id;
          const isSelected = selectedBlockId === spec.id;
          const slot = genders[spec.id] ?? 'primary';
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
                  {spec.isDialect && (
                    <span className="mds-pastel-badge" style={{ backgroundColor: '#FFF0C2' }}>
                      사투리·특수규범
                    </span>
                  )}
                </div>

                <div className="mds-card-actions">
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
                  <span className="mds-p2g-label">
                    {spec.id === 'B3' ? 'sk-SK Edge TTS P2G 입력:' : 'SPb 정서법 Edge TTS 입력:'}
                  </span>
                  <code>{packet.edgeTtsInputText}</code>
                </div>
              )}

              <div className="mds-card-meta-footer">
                <span>화자: {packet.voice}</span>
                <span>
                  배속: {packet.playbackRate.toFixed(2)}x · {spec.scriptLabel}
                </span>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
