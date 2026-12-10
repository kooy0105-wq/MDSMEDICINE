// MDSMEDICINE · 쥐룡기어 V1.03 — B07 야트(Ѣ) 정음 철칙 & ё 중복 강세 방지 순수 정규화 모듈
// - 유일한 경음 예외: цѣ → цэ (ц 자체가 역사적 경음)
// - 나머지 모든 ѣ는 반드시 연음 'е'로 정규화 (강세 위치 лѣ́стницы → лестницы, 절대 лэстницы 금지!)
// - 4대 구문자 정음 매핑: і→и, ѳ→ф, ѵ→и, 어말 경음부호(ъ)만 제거(어중 ъ 보존)
// - ② 강세문장 ё 위 중복 강세 결합부호(\u0301) 완전 제거

import prosodyCfg from './spb_yat_and_aristocrat_prosody_v2.json';
import yatGoldenV2 from './spb_yat_aristocrat_golden_v2.json';

export const YAT_PROSODY_CONFIG_V2 = prosodyCfg;
export const YAT_ARISTOCRAT_GOLDEN_V2 = yatGoldenV2;

// ── [야트(Ѣ) 및 4대 구문자 정음 정규화기 — TTS 502 방지 + 경음화 오작동 0%] ─────
export function normalizeOldOrthographyYatSafe(text: string): string {
  return text
    // 1) 유일한 경음 예외: цѣ → цэ (ц 자체가 역사적 경음)
    .replace(/цѣ/g, 'цэ')
    .replace(/Цѣ/g, 'Цэ')
    .replace(/ЦѢ/g, 'ЦЭ')
    // 2) 나머지 모든 ѣ는 반드시 연음 'е'로 정규화 (절대 경음 'э'로 바꾸지 않음!)
    .replace(/ѣ/g, 'е')
    .replace(/Ѣ/g, 'Е')
    // 3) І, Ѳ, Ѵ 정음 매핑
    .replace(/і/g, 'и')
    .replace(/І/g, 'И')
    .replace(/ѳ/g, 'ф')
    .replace(/Ѳ/g, 'Ф')
    .replace(/ѵ/g, 'и')
    .replace(/Ѵ/g, 'И')
    // 4) 어말 경음부호(ъ)만 제거 (어중 объезжая의 ъ는 보존!)
    .replace(/ъ(?=$|[\s.,!?;:»”)—–-])/gi, '');
}

// ── [② 강세문장 ё 중복 강세(\u0301) 방지 가드] ──────────────────────────────────
export function stripDuplicateAcuteOnYo(stressedText: string): string {
  return stressedText
    .replace(/ё\u0301/g, 'ё')
    .replace(/Ё\u0301/g, 'Ё');
}
