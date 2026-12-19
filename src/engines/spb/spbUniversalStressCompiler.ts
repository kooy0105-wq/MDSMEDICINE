// MDSMEDICINE · 쥐룡기어 V1.03 — B07 전 단어 100% 강세 보장 + 오중 방화벽(5-Layer Firewall) 순수 컴파일러
// - 방화벽 1: B07_SSOT_MANIFEST (Object.freeze 런타임 불변 잠금)
// - 방화벽 2: resolveUniversalRussianStressIndex + assertUniversalStressCoverage (2음절+ 강세 누락 0%)
// - 방화벽 3: UI/네트워크 부수효과 0% 순수 함수 격리 (B06 및 타 24블록 완전 불가침)
// - 방화벽 4: spb_universal_stress_golden_v103.json (FW01~FW03) 자가검증 연동
// - 방화벽 5: sanitizeForEdgeTtsFirewall5 (강세 결합부호 \u0301 + 1841 구정서법 완전 정제, 캐시 키 b07_v103_fw5::)

import manifestRaw from '../../config/b07SsotManifest.json';
import stressRules from './spb_universal_stress_rules_v103.json';
import spbRulesJson from './spbRules.json';
import {
  normalizeOldOrthographyYatSafe,
  stripDuplicateAcuteOnYo,
} from './spbYatSafeNormalizer';

function deepFreeze<T>(obj: T): Readonly<T> {
  if (obj && typeof obj === 'object') {
    Object.freeze(obj);
    for (const val of Object.values(obj as Record<string, unknown>)) {
      if (val && typeof val === 'object' && !Object.isFrozen(val)) {
        deepFreeze(val);
      }
    }
  }
  return obj;
}

// [방화벽 1] 런타임 불변 잠금
export const B07_SSOT_MANIFEST = deepFreeze(manifestRaw);

export type UniversalStressSource =
  | 'yo_fixed'
  | 'confirmed_dict'
  | 'morphological_rule'
  | 'oov_statistical_fallback'
  | 'monosyllable'
  | 'non_vowel';

const RU_VOWELS = /[аеёиоуыэюя]/i;
const RU_VOWELS_EXT = /[аеёиоуыэюяѣіѵ]/i;
const COMBINING_ACUTE = '\u0301';

const YO_RESTORE_MAP = stressRules.yoAutoRestoreMap as Record<string, string>;
// [V1.04 Bug 4 해결] 2음절 어말 강세 탈취(весно́й, реки́, язы́к, поэ́т, водо́й 등) 원천 차단 확정 강세 사전
const V104_FINAL_STRESS_GUARD_DICT: Record<string, number> = {
  поэт: 1, поэта: 1, поэту: 1, поэтом: 1, поэте: 1, поэма: 1, поэзия: 1,
  сонет: 1, сонета: 1, сонеты: 1, отель: 1, модель: 1, рояль: 1, оазис: 1, какао: 1, трио: 0, боа: 1,
  радио: 0, кооперация: 3, координация: 3,
  светлый: 0, светлая: 0, светлой: 0, светлое: 0,
  весна: 1, весны: 1, весне: 1, весну: 1, весной: 1, весною: 1,
  река: 1, реки: 1, реке: 1, рекой: 1, рекою: 1,
  язык: 1, языка: 2, языку: 2, языком: 2, языке: 2,
  земля: 1, земли: 1, земле: 1, землёй: 1,
  стена: 1, стены: 1, стене: 1, стеной: 1,
  леса: 1, лесу: 1, лесов: 1, лесной: 1,
  тепло: 1, тепла: 1, тепле: 1, темно: 1, светло: 1,
  вода: 1, воды: 1, воде: 1, водой: 1, водою: 1,
  один: 1, одна: 1, одно: 1, одни: 1, одного: 2, одной: 1,
  холодный: 1, холодной: 1, холодная: 1, холодна: 2, холодно: 0,
  хорошо: 2, молоко: 2, молока: 2, молочка: 2,
  погода: 1, погоды: 1, погоде: 1, погоду: 1,
  поребрик: 1, поребрика: 1, подъезд: 1, подъезда: 1,
  родной: 1, родная: 1, родного: 1, собой: 1, само: 1, сама: 1,
  город: 0, города: 2, городов: 2, городской: 2,
  дорога: 1, дороги: 1, корова: 1, голова: 2, сторона: 2,
  москва: 1, москвы: 1, москве: 1, москву: 1, москвой: 1,
  всегда: 1, навсегда: 2, завсегда: 2, сегодня: 1, теперь: 1, сейчас: 1, весьма: 1,
  слеза: 1, слезы: 1, слезу: 1, беда: 1, беды: 1, мечта: 1, мечты: 1,
  песок: 1, песка: 1, неделя: 1, недели: 1, процентов: 1,
  читает: 1, звучит: 1, красивый: 1, красивая: 1,
  море: 0, дома: 0, только: 0, время: 0, еду: 0, елена: 1,
  семья: 1, семьи: 1, семье: 1, семью: 1,
  непременно: 2, петербург: 2, петербурга: 2, петербурге: 2, ленинград: 2,
  цветы: 1, звезда: 1, свеча: 1, бежать: 1, лежать: 1, стоять: 1,
  сказать: 1, смотреть: 1, любить: 1, ходить: 1, просить: 1, звонить: 1,
  писать: 1, читать: 1, играть: 1, гулять: 1, мечтать: 1, понять: 1,
  принять: 1, начать: 1, искать: 1, прийти: 1, пойти: 1, войти: 1, уйти: 1,
};
const EXPANDED_DICT: Record<string, number> = {
  ...(stressRules.expandedStressDict as Record<string, number>),
  ...V104_FINAL_STRESS_GUARD_DICT,
};
const BASE_CONFIRMED_DICT = spbRulesJson.stage6_four_tier_ekanye_compiler
  .confirmedStressDict as Record<string, number>;

const COMPILED_MORPH_RULES = stressRules.morphologicalStressRules.map((rule) => ({
  ...rule,
  rx: new RegExp(rule.regex, 'i'),
}));

export function getRussianVowelIndices(word: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (RU_VOWELS.test(word[i])) out.push(i);
  }
  return out;
}

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

// ── [방화벽 2] 전 단어 100% 강세 보장 해석기 (2음절 이상 절대 -1 반환 금지!) ──
export function resolveUniversalRussianStressIndex(rawWord: string): {
  restoredWord: string;
  stressSylIdx: number;
  vowelIndices: number[];
  source: UniversalStressSource;
} {
  const clean = rawWord.replace(/\u0301/g, '');
  const lower = clean.toLowerCase();

  // 1) 'ё' 복원 (днем -> днём, еще -> ещё)
  const restoredWord = Object.prototype.hasOwnProperty.call(YO_RESTORE_MAP, lower)
    ? preserveCase(clean, YO_RESTORE_MAP[lower])
    : clean;
  const restoredLower = restoredWord.toLowerCase();
  const vowelIndices = getRussianVowelIndices(restoredLower);
  const sylCount = vowelIndices.length;

  if (sylCount === 0) {
    return { restoredWord, stressSylIdx: -1, vowelIndices, source: 'non_vowel' };
  }
  if (sylCount === 1) {
    return { restoredWord, stressSylIdx: 0, vowelIndices, source: 'monosyllable' };
  }

  // 2) 'ё'는 100% 강세
  const yoPos = restoredLower.indexOf('ё');
  if (yoPos >= 0) {
    return {
      restoredWord,
      stressSylIdx: vowelIndices.indexOf(yoPos),
      vowelIndices,
      source: 'yo_fixed',
    };
  }

  // 3) 확장 확정 사전 조회 (신규 V1.03 확장 사전 우선 → 기존 V4 confirmedStressDict 병합)
  if (Object.prototype.hasOwnProperty.call(EXPANDED_DICT, restoredLower)) {
    const idx = Math.min(EXPANDED_DICT[restoredLower], sylCount - 1);
    return { restoredWord, stressSylIdx: idx, vowelIndices, source: 'confirmed_dict' };
  }
  if (Object.prototype.hasOwnProperty.call(BASE_CONFIRMED_DICT, restoredLower)) {
    const idx = Math.min(BASE_CONFIRMED_DICT[restoredLower], sylCount - 1);
    return { restoredWord, stressSylIdx: idx, vowelIndices, source: 'confirmed_dict' };
  }

  // 4) 형태소·접미사 13대 강세 규칙 매칭
  for (const rule of COMPILED_MORPH_RULES) {
    if (rule.rx.test(restoredLower)) {
      if (rule.mode === 'first') {
        return { restoredWord, stressSylIdx: 0, vowelIndices, source: 'morphological_rule' };
      }
      if (rule.mode === 'last') {
        return {
          restoredWord,
          stressSylIdx: sylCount - 1,
          vowelIndices,
          source: 'morphological_rule',
        };
      }
      if (rule.mode === 'offsetFromEnd' && typeof rule.offset === 'number') {
        const idx = Math.max(0, Math.min(sylCount - 1, sylCount - rule.offset));
        return { restoredWord, stressSylIdx: idx, vowelIndices, source: 'morphological_rule' };
      }
    }
  }

  // 5) [방화벽 2 핵심] 미등록 OOV 통계적 강세 폴백 — 2음절 이상 단어 강세 누락 0%!
  const fallbackIdx =
    sylCount === 2
      ? stressRules.oovStatisticalFallback.twoSyllablesIndex
      : Math.max(
          0,
          sylCount - stressRules.oovStatisticalFallback.threeOrMoreSyllablesOffsetFromEnd,
        );

  return {
    restoredWord,
    stressSylIdx: fallbackIdx,
    vowelIndices,
    source: 'oov_statistical_fallback',
  };
}

// ── ② 강세문장(전 단어 강세 위치 파악) 생성기 ───────────────────────────────────
export function formatWordWithAcuteStress(rawWord: string): string {
  const { restoredWord, stressSylIdx, vowelIndices } = resolveUniversalRussianStressIndex(rawWord);
  // 'ё' 포함 단어는 이미 강세 확정 -> 절대 결합 강세 부호(\u0301) 중복 부착 금지!
  if (/ё/i.test(restoredWord)) return stripDuplicateAcuteOnYo(restoredWord);
  // 2음절 이상 단어에는 반드시 결합 강세 부호(\u0301) 부착 (1음절 'вы' 등 제외)
  if (vowelIndices.length < 2 || stressSylIdx < 0) return restoredWord;
  const charPos = vowelIndices[stressSylIdx];
  if (charPos === undefined || restoredWord[charPos].toLowerCase() === 'ё') return restoredWord;
  return stripDuplicateAcuteOnYo(
    restoredWord.slice(0, charPos + 1) + COMBINING_ACUTE + restoredWord.slice(charPos + 1),
  );
}

// ── [방화벽 2 무결성 검증] 문장 내 2음절 이상 단어 강세 누락 0% 단언 ────────────
export function assertUniversalStressCoverage(stressedSentence: string): boolean {
  const words = stressedSentence.match(/[А-Яа-яЁёѢѣІіѲѳѴѵ\u0301]+/g) ?? [];
  for (const w of words) {
    const clean = w.replace(/\u0301/g, '');
    let vCount = 0;
    for (let i = 0; i < clean.length; i++) {
      if (RU_VOWELS_EXT.test(clean[i])) vCount += 1;
    }
    if (vCount >= 2 && !w.includes(COMBINING_ACUTE) && !/ё/i.test(clean)) {
      return false;
    }
  }
  return true;
}

// ── [방화벽 2 자동 보정] 혹시라도 누락된 2음절+ 단어가 있으면 즉시 폴백 강세 주입 ──
export function enforceUniversalStressCoverage(stressedSentence: string): string {
  const cleanedYo = stripDuplicateAcuteOnYo(stressedSentence);
  if (assertUniversalStressCoverage(cleanedYo)) return cleanedYo;
  return stripDuplicateAcuteOnYo(
    cleanedYo.replace(/[А-Яа-яЁё\u0301]+/g, (token) => {
      const clean = token.replace(/\u0301/g, '');
      const vCount = getRussianVowelIndices(clean).length;
      if (vCount >= 2 && !token.includes(COMBINING_ACUTE) && !/ё/i.test(clean)) {
        return formatWordWithAcuteStress(clean);
      }
      return token;
    }),
  );
}

// ── [방화벽 5] Edge TTS 전송 직전 강세부호·야트(Ѣ) 정음·구정서법 완전 정제 ────────
export function sanitizeForEdgeTtsFirewall5(p2gText: string): string {
  return normalizeOldOrthographyYatSafe(p2gText.replace(/\u0301/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}
