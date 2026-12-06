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
  const b01 = packets.B01;
  const b02 = packets.B02;
  const b03 = packets.B03;
  const b04 = packets.B04;
  const b05 = packets.B05;
  const b06 = packets.B06;
  const b07 = packets.B07;
  const b08 = packets.B08;
  const b09 = packets.B09;
  const b10 = packets.B10;
  const b11 = packets.B11;
  const b12 = packets.B12;
  const b13 = packets.B13;
  const b14 = packets.B14;
  const b15 = packets.B15;
  const b16 = packets.B16;
  const b18 = packets.B18;
  const b20 = packets.B20;
  const b21 = packets.B21;
  const b22 = packets.B22;

  return (
    <div className="mds-tab-stack">
      {/* Live Current Sentence Contrast Commentary (25 Blocks) */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#D5E8D4' }}>
        <h2 className="mds-section-title">현재 문장 실시간 대조 리포트 (25블록)</h2>
        <p className="mds-helper-text">
          표준어 ↔ 사투리·지역 변이(핀란드·폴란드·러시아·독일·아랍·영미·스페인어) 및 고전 P2G(B16 산스크리트, B18 라틴어)를 나란히 비교·청취할 수 있습니다.
        </p>

        <div className="mds-live-compare-grid">
          {b01 && b02 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#B5EAD7' }}>
              <div className="mds-row-between">
                <strong>핀란드 표준(B01) vs 페래포흐욜라(B02)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#A8E6CF' }}
                    onClick={() => onPlayPacket('B01')}
                  >
                    ▶ B01
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#B5EAD7' }}
                    onClick={() => onPlayPacket('B02')}
                  >
                    ▶ B02
                  </button>
                </div>
              </div>
              <p className="mds-compare-line">B01 STD: {b01.displayText}</p>
              <p className="mds-compare-line">B02 북부★: {b02.displayText}</p>
            </div>
          )}

          {b03 && b04 && b05 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#FFC3A0' }}>
              <div className="mds-row-between">
                <strong>폴란드 표준(B03) · 비엘코(B04) · 구랄(B05)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#FFD1DC' }}
                    onClick={() => onPlayPacket('B03')}
                  >
                    ▶ B03
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#FFD8BE' }}
                    onClick={() => onPlayPacket('B04')}
                  >
                    ▶ B04
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#FFC3A0' }}
                    onClick={() => onPlayPacket('B05')}
                  >
                    ▶ B05
                  </button>
                </div>
              </div>
              <p className="mds-compare-line">B03 STD: {b03.displayText}</p>
              <p className="mds-compare-line">B04 포즈난★: {b04.displayText}</p>
              <p className="mds-compare-line">B05 구랄 UI: {b05.displayText}</p>
              <p className="mds-compare-code">B05 sk-SK P2G: {b05.edgeTtsInputText}</p>
            </div>
          )}

          {b06 && b07 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#A2D2FF' }}>
              <div className="mds-row-between">
                <strong>모스크바(B06) vs 상트페테르(B07)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#D0C4FF' }}
                    onClick={() => onPlayPacket('B06')}
                  >
                    ▶ B06
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#A2D2FF' }}
                    onClick={() => onPlayPacket('B07')}
                  >
                    ▶ B07
                  </button>
                </div>
              </div>
              <p className="mds-compare-line">B06 UI: {b06.displayText}</p>
              {b06.displayText !== b06.edgeTtsInputText && (
                <p className="mds-compare-code">B06 [ʂn] P2G: {b06.edgeTtsInputText}</p>
              )}
              <p className="mds-compare-line">B07 UI: {b07.displayText}</p>
              <p className="mds-compare-code">B07 에까니예 P2G: {b07.edgeTtsInputText}</p>
            </div>
          )}

          {b08 && b09 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#C9E4CA' }}>
              <div className="mds-row-between">
                <strong>독일 표준(B08) vs 북독일 저지(B09)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#D4F0C7' }}
                    onClick={() => onPlayPacket('B08')}
                  >
                    ▶ B08
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#C9E4CA' }}
                    onClick={() => onPlayPacket('B09')}
                  >
                    ▶ B09
                  </button>
                </div>
              </div>
              <p className="mds-compare-line">B08 STD: {b08.displayText}</p>
              <p className="mds-compare-line">B09 Platt★: {b09.displayText}</p>
            </div>
          )}

          {b10 && b11 && b12 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#B8F2E6' }}>
              <div className="mds-row-between">
                <strong>아랍 MSA(B10) · 모로코(B11) · 알제리⚡(B12)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#FFE5B4' }}
                    onClick={() => onPlayPacket('B10')}
                  >
                    ▶ B10
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#E0BBE4' }}
                    onClick={() => onPlayPacket('B11')}
                  >
                    ▶ B11
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#B8F2E6' }}
                    onClick={() => onPlayPacket('B12')}
                  >
                    ▶ B12⚡
                  </button>
                </div>
              </div>
              <p className="mds-compare-line" dir="rtl">B10 MSA: {b10.displayText}</p>
              <p className="mds-compare-line" dir="rtl">B11 MA★: {b11.displayText}</p>
              <p className="mds-compare-line" dir="rtl">B12 DZ⚡★: {b12.displayText}</p>
            </div>
          )}

          {b13 && b14 && b15 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#B8E0F6' }}>
              <div className="mds-row-between">
                <strong>뉴욕(B13) · 캐나다(B14) · 영국 RP(B15)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#B8E0F6' }}
                    onClick={() => onPlayPacket('B13')}
                  >
                    ▶ B13
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#D6ECFF' }}
                    onClick={() => onPlayPacket('B14')}
                  >
                    ▶ B14
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#E5D9F2' }}
                    onClick={() => onPlayPacket('B15')}
                  >
                    ▶ B15
                  </button>
                </div>
              </div>
              <p className="mds-compare-code">B13 NYC P2G: {b13.edgeTtsInputText}</p>
              <p className="mds-compare-line">B14 CA: {b14.displayText}</p>
              <p className="mds-compare-line">B15 UK RP: {b15.displayText}</p>
            </div>
          )}

          {b16 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#FFDCA8' }}>
              <div className="mds-row-between">
                <strong>산스크리트(B16) 데바나가리 → 칸나다 P2G</strong>
                <button
                  type="button"
                  className="mds-mini-btn"
                  style={{ backgroundColor: '#FFDCA8' }}
                  onClick={() => onPlayPacket('B16')}
                >
                  ▶ B16
                </button>
              </div>
              <p className="mds-compare-line">UI: {b16.displayText}</p>
              <p className="mds-compare-code">kn-IN P2G: {b16.edgeTtsInputText}</p>
            </div>
          )}

          {b18 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#F4C2C2' }}>
              <div className="mds-row-between">
                <strong>라틴어(B18) → it-IT ({latinMode === 'classical' ? '고전' : '교회'})</strong>
                <button
                  type="button"
                  className="mds-mini-btn"
                  style={{ backgroundColor: '#F4C2C2' }}
                  onClick={() => onPlayPacket('B18')}
                >
                  ▶ B18
                </button>
              </div>
              <p className="mds-compare-line">UI: {b18.displayText}</p>
              <p className="mds-compare-code">it-IT P2G: {b18.edgeTtsInputText}</p>
            </div>
          )}

          {b20 && b21 && b22 && (
            <div className="mds-mini-compare-card" style={{ ['--card-pastel' as string]: '#FDE4CF' }}>
              <div className="mds-row-between">
                <strong>카스티야(B20) · 콜롬비아(B21) · 아르헨(B22)</strong>
                <div className="mds-card-actions">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#FFDFBA' }}
                    onClick={() => onPlayPacket('B20')}
                  >
                    ▶ B20
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#FDE4CF' }}
                    onClick={() => onPlayPacket('B21')}
                  >
                    ▶ B21
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: '#BEE9E8' }}
                    onClick={() => onPlayPacket('B22')}
                  >
                    ▶ B22
                  </button>
                </div>
              </div>
              <p className="mds-compare-line">B20 ES: {b20.displayText}</p>
              <p className="mds-compare-line">B21 CO★: {b21.displayText}</p>
              <p className="mds-compare-line">B22 AR★: {b22.displayText}</p>
            </div>
          )}
        </div>
      </section>

      {/* 9 Language-Family Parallel Comparison Cards */}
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
