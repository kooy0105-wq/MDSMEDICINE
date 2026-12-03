import type { GenderSlot, LanguageBlockSpec } from '../engine/mdsSpecs';

interface MasterLed9DeckProps {
  blocks: LanguageBlockSpec[];
  genders: Record<string, GenderSlot>;
  selectedBlockId: string;
  playingBlockId: string | null;
  cachedBlockIds: Set<string>;
  onSelectAndPlay: (blockId: string) => void;
  onToggleGender: (blockId: string) => void;
}

export function MasterLed9Deck({
  blocks,
  genders,
  selectedBlockId,
  playingBlockId,
  cachedBlockIds,
  onSelectAndPlay,
  onToggleGender,
}: MasterLed9DeckProps) {
  return (
    <div className="mds-led-deck" role="group" aria-label="3x3 마스터 LED 오디오 데크">
      {blocks.map((spec) => {
        const isPlaying = playingBlockId === spec.id;
        const isSelected = selectedBlockId === spec.id;
        const isCached = cachedBlockIds.has(spec.id);
        const slot = genders[spec.id] ?? 'primary';
        const genderSymbol = slot === 'primary' ? spec.primarySymbol : spec.secondarySymbol;

        return (
          <div
            key={spec.id}
            className={`mds-led-pad ${isPlaying ? 'playing' : ''} ${isSelected ? 'selected' : ''}`}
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
            <div className="mds-led-top">
              <span className="mds-pastel-badge" style={{ backgroundColor: spec.pastelHex }}>
                {spec.id}
              </span>
              <span
                className={`mds-led-dot ${isPlaying ? 'lit' : isCached ? 'cached' : ''}`}
                title={isPlaying ? '재생 중' : isCached ? '캐시됨' : '대기'}
              />
            </div>

            <div className="mds-led-name">{spec.nameKo}</div>
            <div className="mds-led-sub">{spec.nativeSubtitle}</div>

            <div className="mds-led-footer">
              <span className="mds-led-rate">{spec.defaultRate.toFixed(2)}x</span>
              <button
                type="button"
                className="mds-led-gender-btn"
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
  );
}
