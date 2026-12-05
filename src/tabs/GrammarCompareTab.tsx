import { GRAMMAR_COMPARE_CARDS } from '../engine/grammarEngine';
import { getBlockSpec, type RenderedBlockPacket } from '../engine/mdsSpecs';
import type { LatinPronunciationMode } from '../engine/latinItalianP2gEngine';

interface GrammarCompareTabProps {
  packets: Record<string, RenderedBlockPacket>;
  latinMode: LatinPronunciationMode;
  onPlayPacket: (blockId: string) => void;
  onPlayCustomExample: (blockId: string, text: string) => void;
}

export function GrammarCompareTab({
  packets,
  latinMode,
  onPlayPacket,
  onPlayCustomExample,
}: GrammarCompareTabProps) {
  const b2 = packets.B2;
  const b3 = packets.B3;
  const b4 = packets.B4;
  const b5 = packets.B5;
  const b8 = packets.B8;
  const b9 = packets.B9;
  const b10 = packets.B10;
  const b11 = packets.B11;
  const b13 = packets.B13;
  const b14 = packets.B14;

  return (
    <div className="mds-tab-stack">
      {/* Live Current Sentence Contrast Commentary */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#D5E8D4' }}>
        <h2 className="mds-section-title">현재 문장 실시간 대조 리포트 (16블록)</h2>
        <p className="mds-helper-text">
          표준어 ↔ 사투리·지역 변이(B2↔B3, B4↔B5, B8↔B9, B13↔B14) 및 고전 P2G(B10 산스크리트, B11 라틴어)를 나란히 비교·청취할 수 있습니다.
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
                <strong>모스크바(B4) vs 상트페테르(B5)</strong>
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
              <p className="mds-compare-line">B4 UI: {b4.displayText}</p>
              {b4.displayText !== b4.edgeTtsInputText && (
                <p className="mds-compare-code">B4 [ʂn] P2G: {b4.edgeTtsInputText}</p>
              )}
              <p className="mds-compare-line">B5 UI: {b5.displayText}</p>
              <p className="mds-compare-code">B5 에까니예 P2G: {b5.edgeTtsInputText}</p>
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

          {b10 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#FFDCA8' }}>
              <div className="mds-row-between">
                <strong>산스크리트(B10) 데바나가리 → 칸나다 P2G</strong>
                <button
                  type="button"
                  className="mds-mini-btn"
                  style={{ backgroundColor: '#FFDCA8' }}
                  onClick={() => onPlayPacket('B10')}
                >
                  ▶ B10
                </button>
              </div>
              <p className="mds-compare-line">UI: {b10.displayText}</p>
              <p className="mds-compare-code">kn-IN P2G: {b10.edgeTtsInputText}</p>
            </div>
          )}

          {b11 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#F4C2C2' }}>
              <div className="mds-row-between">
                <strong>라틴어(B11) → it-IT ({latinMode === 'classical' ? '고전' : '교회'})</strong>
                <button
                  type="button"
                  className="mds-mini-btn"
                  style={{ backgroundColor: '#F4C2C2' }}
                  onClick={() => onPlayPacket('B11')}
                >
                  ▶ B11
                </button>
              </div>
              <p className="mds-compare-line">UI: {b11.displayText}</p>
              <p className="mds-compare-code">it-IT P2G: {b11.edgeTtsInputText}</p>
            </div>
          )}

          {b13 && b14 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#BEE9E8' }}>
              <div className="mds-row-between">
                <strong>카스티야(B13) vs 아르헨티나(B14)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#FFDFBA' }}
                    onClick={() => onPlayPacket('B13')}
                  >
                    ▶ B13
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#BEE9E8' }}
                    onClick={() => onPlayPacket('B14')}
                  >
                    ▶ B14
                  </button>
                </div>
              </div>
              <p className="mds-compare-line">B13 ES: {b13.displayText}</p>
              <p className="mds-compare-line">B14 AR: {b14.displayText}</p>
            </div>
          )}
        </div>
      </section>

      {/* 8 Language-Family Parallel Comparison Cards */}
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
