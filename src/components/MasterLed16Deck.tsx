import type { GenderSlot, LanguageBlockSpec } from '../engine/mdsSpecs';

interface MasterLed16DeckProps {
  blocks: LanguageBlockSpec[];
  genders: Record<string, GenderSlot>;
  selectedBlockId: string;
  playingBlockId: string | null;
  activeFilterIds: Set<string>;
  cachedBlockIds: Set<string>;
  onSelectAndPlay: (blockId: string) => void;
  onToggleGender: (blockId: string) => void;
}

export function MasterLed16Deck({
  blocks,
  genders,
  selectedBlockId,
  playingBlockId,
  activeFilterIds,
  cachedBlockIds,
  onSelectAndPlay,
  onToggleGender,
}: MasterLed16DeckProps) {
  return (
    <div className="mds-led16-wrapper">
      <div className="mds-row-between">
        <span className="mds-led16-heading">
          4×4 마스터 LED 오디오 데크 · 16블록 (단건 터치 즉시 발화)
        </span>
        <span className="mds-pastel-badge" style={{ backgroundColor: '#E5D9F2' }}>
          {activeFilterIds.size} / 16
        </span>
      </div>

      <div className="mds-led-deck-16" role="group" aria-label="4x4 마스터 LED 오디오 데크 16블록">
        {blocks.map((spec) => {
          const isPlaying = playingBlockId === spec.id;
          const isSelected = selectedBlockId === spec.id;
          const isCached = cachedBlockIds.has(spec.id);
          const isFilteredOut = !activeFilterIds.has(spec.id);
          const slot = genders[spec.id] ?? 'primary';
          const genderSymbol = slot === 'primary' ? spec.primarySymbol : spec.secondarySymbol;

          return (
            <div
              key={spec.id}
              className={`mds-led16-pad ${isPlaying ? 'playing' : ''} ${isSelected ? 'selected' : ''} ${isFilteredOut ? 'dimmed' : ''}`}
              style={{
                ['--pad-pastel' as string]: spec.pastelHex,
              }}
              onClick={() => onSelectAndPlay(spec.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectAndPlay(spec.id);
                }
              }}
            >
              <div className="mds-led16-top">
                <span className="mds-led16-id-group">
                  <span
                    className={`mds-led-dot ${isPlaying ? 'lit' : isCached ? 'cached' : ''}`}
                    title={isPlaying ? '재생 중' : isCached ? '캐시됨' : '대기'}
                  />
                  <span className="mds-led16-id">{spec.id}</span>
                </span>
                {spec.usesP2gEngine ? (
                  <span className="mds-led16-p2g" style={{ backgroundColor: spec.pastelHex }}>
                    P2G
                  </span>
                ) : (
                  <span className="mds-led16-rate">{spec.defaultRate.toFixed(2)}x</span>
                )}
              </div>

              <div className="mds-led16-name">{spec.deckTitle}</div>
              <div className="mds-led16-sub">{spec.deckSubtitle}</div>

              <div className="mds-led16-footer">
                <span className="mds-led16-rate">
                  {spec.usesP2gEngine ? `${spec.defaultRate.toFixed(2)}x` : ''}
                </span>
                <button
                  type="button"
                  className="mds-led16-gender-btn"
                  style={{ backgroundColor: spec.pastelHex }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleGender(spec.id);
                  }}
                  aria-label={`${spec.nameKo} 화자 성별 전환`}
                >
                  {genderSymbol}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
