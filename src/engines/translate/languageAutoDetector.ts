// MDSMEDICINE · 쥐룡기어 V1.04 — 전 언어 범용 자동 번역(sl=auto) 메타 & 코드 정규화 모듈
// - 기존 클라이언트 휴리스틱 실시간 언어 감지(네덜란드어→ES 99%, 조지아어→PL 70% 오인식) 완전 삭제
// - 모든 원문 번역 요청은 Google GTX / Clients5의 sl=auto(자동 원문 인식)에 100% 위임

export interface DetectedLanguageResult {
  code: 'auto';
  nameKo: string;
  nativeName: string;
  flag: string;
  confidence: number;
  source: 'auto';
}

export const AUTO_UNIVERSAL_LANGUAGE_MODE: Readonly<DetectedLanguageResult> = Object.freeze({
  code: 'auto',
  nameKo: '모든 언어 자동 번역 지원',
  nativeName: 'sl=auto',
  flag: '🌐',
  confidence: 100,
  source: 'auto',
});

export function normalizeLangCodeForGtx(code: string): string {
  const norm = (code || '').trim().toLowerCase();
  if (!norm || norm === 'auto') return 'auto';
  if (norm === 'zh' || norm === 'zh-cn' || norm === 'zh-hans') return 'zh-CN';
  if (norm === 'zh-tw' || norm === 'zh-hant') return 'zh-TW';
  return norm.split('-')[0];
}
