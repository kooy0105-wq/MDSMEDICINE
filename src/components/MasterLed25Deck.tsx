import type { GenderSlot, LanguageBlockSpec } from '../engine/mdsSpecs';

interface MasterLed25DeckProps {
  blocks: LanguageBlockSpec[];
  genders: Record<string, GenderSlot>;
  selectedBlockId: string;
  playingBlockId: string | null;
  activeFilterIds: Set<string>;
  cachedBlockIds: Set<string>;
  onSelectAndPlay: (blockId: string) => void;
  onToggleGender: (blockId: string) => void;
}

export function MasterLed25Deck({
  blocks,
  genders,
  selectedBlockId,
  playingBlockId,
  activeFilterIds,
  cachedBlockIds,
  onSelectAndPlay,
  onToggleGender,
}: MasterLed25DeckProps) {
  return (
    <div className="mds-led25-wrapper">
      <div className="mds-led25-heading">
        7×7 마스터 LED 오디오 데크 (G01~G36 · N37~N49 · 49블록 · G09 🔒 · N48 ♀고정 · N49 👑 · 탭 즉시 발화)
      </div>
      <div className="mds-led-deck-25" role="grid" aria-label="7×7 49블록 마스터 오디오 데크">
        {blocks.map((spec) => {
          const isSelected = selectedBlockId === spec.id;
          const isPlaying = playingBlockId === spec.id;
          const isIncluded = activeFilterIds.has(spec.id);
          const isCached = cachedBlockIds.has(spec.id);
          const isGenderLocked = spec.genderLocked === 'female';
          const slot = isGenderLocked ? 'primary' : (genders[spec.id] ?? 'primary');
          const symbol = isGenderLocked
            ? '♀'
            : slot === 'primary'
              ? spec.primarySymbol
              : spec.secondarySymbol;

          return (
            <div
              key={spec.id}
              role="button"
              tabIndex={0}
              className={`mds-led25-pad ${spec.isCrownSanctuary ? 'crown' : ''} ${isSelected ? 'selected' : ''} ${isPlaying ? 'playing' : ''} ${!isIncluded ? 'dimmed' : ''}`}
              style={{ ['--pad-pastel' as string]: spec.pastelHex }}
              onClick={() => onSelectAndPlay(spec.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectAndPlay(spec.id);
                }
              }}
              title={`${spec.gridSlot} · ${spec.nameKo}`}
              aria-label={`${spec.gridSlot} ${spec.nameKo} 선택 및 재생`}
            >
              <div className="mds-led25-top">
                <span className="mds-led25-id-group">
                  <span
                    className={`mds-led-dot ${isPlaying ? 'lit' : isCached ? 'cached' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="mds-led25-id">{spec.gridSlot}</span>
                </span>
                {spec.lockedImmutable ? (
                  <span
                    className="mds-led25-p2g"
                    style={{ backgroundColor: spec.pastelHex }}
                    title="G09 상트페테르부르크 6중 불가침 방화벽 잠금"
                  >
                    🔒
                  </span>
                ) : spec.isCrownSanctuary ? (
                  <span
                    className="mds-led25-p2g"
                    style={{ backgroundColor: '#F5C542' }}
                    title="N49 리투아니아어 · 7×7 49번째 피날레 성역 왕관 블록"
                  >
                    👑
                  </span>
                ) : spec.useSharpCrispEq ? (
                  <span
                    className="mds-led25-p2g"
                    style={{ backgroundColor: spec.pastelHex }}
                    title="알제리 날카로운 고역 명료도 EQ + P2G"
                  >
                    EQ
                  </span>
                ) : spec.usesP2gEngine ? (
                  <span
                    className="mds-led25-p2g"
                    style={{ backgroundColor: spec.pastelHex }}
                    title={spec.p2gBadgeText ?? 'P2G 발음 엔진'}
                  >
                    P2G
                  </span>
                ) : null}
              </div>

              <div className="mds-led25-name">{spec.deckTitle}</div>
              <div className="mds-led25-sub">{spec.deckSubtitle}</div>

              <div className="mds-led25-footer">
                <span className="mds-led25-rate">{spec.defaultRate.toFixed(2)}x</span>
                <button
                  type="button"
                  className={`mds-led25-gender-btn ${isGenderLocked ? 'locked' : ''}`}
                  style={{ backgroundColor: spec.pastelHex }}
                  disabled={isGenderLocked}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isGenderLocked) onToggleGender(spec.id);
                  }}
                  aria-label={
                    isGenderLocked
                      ? `${spec.nameKo} 여성 화자 고정 (lv-LV-EveritaNeural)`
                      : `${spec.nameKo} 화자 성별 전환 (현재 ${symbol})`
                  }
                  title={
                    isGenderLocked
                      ? '여성 화자 고정 (lv-LV-EveritaNeural ♀)'
                      : `화자 전환 (${slot === 'primary' ? '1순위' : '2순위'} ${symbol})`
                  }
                >
                  {symbol}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
