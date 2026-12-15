import { COMPARE_FAMILY_GROUPS } from '../engine/grammarEngine';
import { getBlockSpec, type RenderedBlockPacket } from '../engine/mdsSpecs';
import type { LatinPronunciationMode } from '../engine/latinItalianP2gEngine';

interface GrammarCompareTabProps {
  packets: Record<string, RenderedBlockPacket>;
  playingBlockId: string | null;
  latinMode: LatinPronunciationMode;
  onPlayPacket: (blockId: string) => void;
}

export function GrammarCompareTab({
  packets,
  playingBlockId,
  latinMode,
  onPlayPacket,
}: GrammarCompareTabProps) {
  return (
    <div className="mds-tab-stack">
      {/* Live Current Sentence Contrast Report (SSOT: ALL 9 Families / ALL 36 Blocks G01..G36) */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#D5E8D4' }}>
        <h2 className="mds-section-title">현재 문장 실시간 대조 리포트 (전 36블록 · 9개 어군)</h2>
        <p className="mds-helper-text">
          모든 문장·화자·배속·P2G가 현재 엔진 상태와 100% 실시간 동기화됩니다. 표준어 ↔ 사투리·지역 변이(N01~N06 포함) 및 고전·특수 P2G(N07 티베트어, N11 타지키스탄어, B16 산스크리트, B18 라틴어 {latinMode === 'classical' ? '고전' : '교회'}, B24 우즈벡 키릴)를 한눈에 비교·청취하세요.
        </p>

        <div className="mds-live-compare-grid">
          {COMPARE_FAMILY_GROUPS.map((group) => (
            <div
              key={`live_${group.id}`}
              className="mds-mini-compare-card"
              style={{ ['--card-pastel' as string]: group.pastelHex }}
            >
              <div className="mds-row-between mds-wrap-gap">
                <strong>{group.shortTitle}</strong>
                <div className="mds-card-actions">
                  {group.blockIds.map((blockId) => {
                    const spec = getBlockSpec(blockId);
                    const isPlaying = playingBlockId === blockId;
                    return (
                      <button
                        key={`mini_btn_${blockId}`}
                        type="button"
                        className="mds-mini-btn"
                        style={{ backgroundColor: spec.pastelHex }}
                        onClick={() => onPlayPacket(blockId)}
                        aria-label={`${spec.id} ${spec.nameKo} 실시간 대조 발음 듣기`}
                      >
                        {isPlaying
                          ? `🔊 ${spec.gridSlot}`
                          : spec.useSharpCrispEq
                            ? `▶ ${spec.gridSlot}⚡`
                            : `▶ ${spec.gridSlot}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {group.blockIds.map((blockId) => {
                const spec = getBlockSpec(blockId);
                const pkt = packets[blockId];
                if (!pkt) return null;
                const hasP2gDiff = pkt.displayText !== pkt.edgeTtsInputText;

                if (spec.isRtl) {
                  return (
                    <div key={`mini_line_${blockId}`} className="mds-compare-rtl-item">
                      <span className="mds-compare-rtl-label" dir="ltr">
                        {spec.gridSlot} {spec.deckTitle}
                        {spec.useSharpCrispEq ? ' ⚡★' : spec.isDialect ? ' ★' : ''}
                      </span>
                      <p className="mds-compare-line arabic-rtl" dir="rtl">
                        {pkt.displayText}
                      </p>
                    </div>
                  );
                }

                return (
                  <div key={`mini_line_${blockId}`}>
                    <p className="mds-compare-line">
                      <strong>{spec.gridSlot}</strong> ({spec.deckTitle}): {pkt.displayText}
                    </p>
                    {hasP2gDiff && (
                      <p className="mds-compare-code">
                        ↳ {spec.gridSlot} P2G: {pkt.edgeTtsInputText}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>

      {/* 9 Language-Family Parallel Comparison Cards (SSOT: ALL 36 Blocks G01..G36, ZERO Hardcoded Stale Text) */}
      <div className="mds-compare-cards-grid">
        {COMPARE_FAMILY_GROUPS.map((group) => (
          <article
            key={group.id}
            className="mds-panel"
            style={{ ['--card-pastel' as string]: group.pastelHex }}
          >
            <div className="mds-row-between mds-wrap-gap">
              <h3 className="mds-section-title">{group.familyTitle}</h3>
              <span className="mds-pastel-badge" style={{ backgroundColor: group.pastelHex }}>
                {group.blocksLabel}
              </span>
            </div>

            <ul className="mds-highlight-list">
              {group.structuralHighlights.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>

            <div className="mds-compare-pair">
              {group.blockIds.map((blockId) => {
                const spec = getBlockSpec(blockId);
                const pkt = packets[blockId];
                if (!pkt) return null;
                const isPlaying = playingBlockId === blockId;
                const hasP2gDiff = pkt.displayText !== pkt.edgeTtsInputText;

                return (
                  <div
                    key={`card_blk_${blockId}`}
                    className={`mds-compare-example ${isPlaying ? 'playing' : ''}`}
                  >
                    <div className="mds-row-between mds-wrap-gap">
                      <span
                        className="mds-pastel-badge"
                        style={{ backgroundColor: spec.pastelHex }}
                        dir="ltr"
                      >
                        {spec.gridSlot} {spec.nameKo}
                      </span>
                      <button
                        type="button"
                        className="mds-mini-btn"
                        style={{ backgroundColor: spec.pastelHex }}
                        onClick={() => onPlayPacket(blockId)}
                        aria-label={`${spec.id} ${spec.nameKo} 발음 듣기`}
                      >
                        {isPlaying ? '🔊 재생중' : '▶ 듣기'}
                      </button>
                    </div>

                    <p
                      className={spec.isRtl ? 'arabic-rtl' : undefined}
                      dir={spec.isRtl ? 'rtl' : 'ltr'}
                    >
                      {pkt.displayText}
                    </p>

                    {hasP2gDiff && (
                      <p className="mds-compare-code" dir="ltr">
                        P2G: {pkt.edgeTtsInputText}
                      </p>
                    )}

                    <div className="mds-compare-voice-meta" dir="ltr">
                      <span>화자: {pkt.voice}</span>
                      <span>
                        배속 {pkt.playbackRate.toFixed(2)}x · {spec.nativeSubtitle}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
