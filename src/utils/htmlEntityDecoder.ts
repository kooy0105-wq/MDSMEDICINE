// MDSMEDICINE · 쥐룡기어 V1.02 — 전역 HTML 엔티티 디코더
// Google GTX / MyMemory 등 모든 온라인 번역 응답 및 Edge TTS 전송 직전 1순위로 실행하여
// &#39;, &#x27;, &apos;, &quot;, &amp; 등 HTML 코드가 UI와 TTS에 절대 노출되지 않도록 복원합니다.

const NAMED_HTML_ENTITIES: Record<string, string> = {
  apos: "'",
  quot: '"',
  lt: '<',
  gt: '>',
  lsquo: '\u2018',
  rsquo: '\u2019',
  ldquo: '\u201C',
  rdquo: '\u201D',
  nbsp: ' ',
  amp: '&',
};

function decodeHtmlEntitiesOnce(input: string): string {
  // 1) 10진수 숫자 엔티티 (&#39; -> ')
  let out = input.replace(/&#(\d+);/g, (match, decStr: string) => {
    const codePoint = Number.parseInt(decStr, 10);
    if (!Number.isFinite(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
      return match;
    }
    try {
      return String.fromCodePoint(codePoint);
    } catch {
      return match;
    }
  });

  // 2) 16진수 숫자 엔티티 (&#x27; / &#X27; -> ')
  out = out.replace(/&#x([0-9a-fA-F]+);/gi, (match, hexStr: string) => {
    const codePoint = Number.parseInt(hexStr, 16);
    if (!Number.isFinite(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
      return match;
    }
    try {
      return String.fromCodePoint(codePoint);
    } catch {
      return match;
    }
  });

  // 3) 명명 엔티티 (&apos;, &quot;, &lt;, &gt;, &lsquo;, &rsquo;, &nbsp;, &amp; 등)
  out = out.replace(
    /&(apos|quot|lt|gt|lsquo|rsquo|ldquo|rdquo|nbsp|amp);/gi,
    (match, name: string) => NAMED_HTML_ENTITIES[name.toLowerCase()] ?? match,
  );

  return out;
}

/**
 * HTML 숫자(10진수/16진수) 및 명명 엔티티를 원문 유니코드 문자로 안전 복원한다.
 * 이중 인코딩(&amp;#39; -> &#39; -> ')까지 완치하기 위해 최대 2회 디코딩한다.
 */
export function decodeHtmlEntities(text: string): string {
  if (!text) return '';
  if (!text.includes('&')) return text;

  const pass1 = decodeHtmlEntitiesOnce(text);
  if (pass1 === text || !pass1.includes('&')) {
    return pass1;
  }
  return decodeHtmlEntitiesOnce(pass1);
}

export function hasRawHtmlEntity(text: string): boolean {
  if (!text || !text.includes('&')) return false;
  return /&#\d+;|&#x[0-9a-fA-F]+;|&(?:apos|quot|amp|lt|gt|lsquo|rsquo|nbsp);/i.test(text);
}
