import { GRAMMAR_COMPARE_CARDS } from '../engine/grammarEngine';
import { getBlockSpec, type RenderedBlockPacket } from '../engine/mdsSpecs';

interface GrammarCompareTabProps {
  packets: Record<string, RenderedBlockPacket>;
  onPlayPacket: (blockId: string) => void;
  onPlayCustomExample: (blockId: string, text: string) => void;
}

export function GrammarCompareTab({
  packets,
  onPlayPacket,
  onPlayCustomExample,
}: GrammarCompareTabProps) {
  const b2 = packets.B2;
  const b3 = packets.B3;
  const b4 = packets.B4;
  const b5 = packets.B5;
  const b8 = packets.B8;
  const b9 = packets.B9;

  return (
    <div className="mds-tab-stack">
      {/* Live Current Sentence Contrast Commentary */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#D5E8D4' }}>
        <h2 className="mds-section-title">현재 문장 실시간 대조 리포트</h2>
        <p className="mds-helper-text">
          현재 입력된 문장에서 표준어 ↔ 사투리·지역 변이(B2↔B3, B4↔B5, B8↔B9)가 어떻게 변환되었는지 나란히 비교하고 바로 들어볼 수 있습니다.
        </p>

        <div className="mds-live-compare-grid">
          {b2 && b3 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#FFC3A0' }}>
              <div className="mds-row-between">
                <strong>폴란드 표준(B2) vs 구랄(B3)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#FFD1DC' }}
                    onClick={() => onPlayPacket('B2')}
                  >
                    ▶ B2
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#FFC3A0' }}
                    onClick={() => onPlayPacket('B3')}
                  >
                    ▶ B3
                  </button>
                </div>
              </div>
              <p className="mds-compare-line">B2: {b2.displayText}</p>
              <p className="mds-compare-line">B3 UI: {b3.displayText}</p>
              <p className="mds-compare-code">B3 P2G: {b3.edgeTtsInputText}</p>
            </div>
          )}

          {b4 && b5 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#A2D2FF' }}>
              <div className="mds-row-between">
                <strong>모스크바(B4) vs 상트페테르부르크(B5)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#D0C4FF' }}
                    onClick={() => onPlayPacket('B4')}
                  >
                    ▶ B4
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#A2D2FF' }}
                    onClick={() => onPlayPacket('B5')}
                  >
                    ▶ B5
                  </button>
                </div>
              </div>
              <p className="mds-compare-line">B4: {b4.displayText}</p>
              <p className="mds-compare-line">B5 UI: {b5.displayText}</p>
              <p className="mds-compare-code">B5 P2G: {b5.edgeTtsInputText}</p>
            </div>
          )}

          {b8 && b9 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#E0BBE4' }}>
              <div className="mds-row-between">
                <strong>미국 영어(B8) vs 영국 영어(B9)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#B8E0F6' }}
                    onClick={() => onPlayPacket('B8')}
                  >
                    ▶ B8
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#E0BBE4' }}
                    onClick={() => onPlayPacket('B9')}
                  >
                    ▶ B9
                  </button>
                </div>
              </div>
              <p className="mds-compare-line">B8 US: {b8.displayText}</p>
              <p className="mds-compare-line">B9 UK: {b9.displayText}</p>
            </div>
          )}
        </div>
      </section>

      {/* 6 Language-Family Parallel Comparison Cards */}
      <div className="mds-compare-cards-grid">
        {GRAMMAR_COMPARE_CARDS.map((card) => {
          const specA = getBlockSpec(card.contrastBlockA);
          const specB = getBlockSpec(card.contrastBlockB);
          return (
            <article
              key={card.id}
              className="mds-panel"
              style={{ ['--card-pastel' as string]: card.pastelHex }}
            >
              <div className="mds-row-between mds-wrap-gap">
                <h3 className="mds-section-title">{card.familyTitle}</h3>
                <span className="mds-pastel-badge" style={{ backgroundColor: card.pastelHex }}>
                  {card.blocksLabel}
                </span>
              </div>

              <ul className="mds-highlight-list">
                {card.structuralHighlights.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>

              <div className="mds-compare-pair">
                <div className="mds-compare-example">
                  <div className="mds-row-between">
                    <span className="mds-pastel-badge" style={{ backgroundColor: specA.pastelHex }}>
                      {card.contrastExampleALabel}
                    </span>
                    <button
                      type="button"
                      className="mds-mini-btn"
                      style={{ backgroundColor: specA.pastelHex }}
                      onClick={() => onPlayCustomExample(card.contrastBlockA, card.contrastExampleA)}
                    >
                      ▶ 듣기
                    </button>
                  </div>
                  <p dir={specA.isRtl ? 'rtl' : 'ltr'}>{card.contrastExampleA}</p>
                </div>

                <div className="mds-compare-example">
                  <div className="mds-row-between">
                    <span className="mds-pastel-badge" style={{ backgroundColor: specB.pastelHex }}>
                      {card.contrastExampleBLabel}
                    </span>
                    <button
                      type="button"
                      className="mds-mini-btn"
                      style={{ backgroundColor: specB.pastelHex }}
                      onClick={() => onPlayCustomExample(card.contrastBlockB, card.contrastExampleB)}
                    >
                      ▶ 듣기
                    </button>
                  </div>
                  <p dir={specB.isRtl ? 'rtl' : 'ltr'}>{card.contrastExampleB}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
