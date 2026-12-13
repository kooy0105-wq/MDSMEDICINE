// MDSMEDICINE · 쥐룡기어 V1.02 — 실시간 로컬 언어 자동인식기 (<5ms) + Google GTX sl=auto 확정 병합

import profilesData from './language_detection_profiles_v1.json';

export interface LanguageDetectionProfile {
  code: string;
  nameKo: string;
  nativeName: string;
  script: string;
  flag: string;
  scriptRegex?: string;
  uniqueCharsRegex?: string;
  stopwords?: string[];
}

export interface DetectedLanguageResult {
  code: string;         // ISO 639-1 ('ru', 'es', 'ko', 'en', 'pl', 'fi', 'de', 'ar', ...)
  nameKo: string;       // '러시아어', '스페인어', ...
  nativeName: string;   // 'Русский', 'Español', ...
  flag: string;         // '🇷🇺', '🇪🇸', ...
  confidence: number;   // 0 ~ 100
  source: 'local_instant' | 'gtx_confirmed';
}

const PROFILES: LanguageDetectionProfile[] = profilesData.supportedProfiles;

const EXTRA_GTX_LANGUAGE_META: Record<string, { nameKo: string; nativeName: string; flag: string }> = {
  hi: { nameKo: '힌디어', nativeName: 'हिन्दी', flag: '🇮🇳' },
  uk: { nameKo: '우크라이나어', nativeName: 'Українська', flag: '🇺🇦' },
  it: { nameKo: '이탈리아어', nativeName: 'Italiano', flag: '🇮🇹' },
  nl: { nameKo: '네덜란드어', nativeName: 'Nederlands', flag: '🇳🇱' },
  sv: { nameKo: '스웨덴어', nativeName: 'Svenska', flag: '🇸🇪' },
  tr: { nameKo: '터키어', nativeName: 'Türkçe', flag: '🇹🇷' },
  vi: { nameKo: '베트남어', nativeName: 'Tiếng Việt', flag: '🇻🇳' },
  th: { nameKo: '태국어', nativeName: 'ภาษาไทย', flag: '🇹🇭' },
  bo: { nameKo: '티베트어', nativeName: 'བོད་སྐད་', flag: '🏔️' },
  km: { nameKo: '크메르어', nativeName: 'ភាសាខ្មែរ', flag: '🇰🇭' },
  tg: { nameKo: '타지키스탄어', nativeName: 'Тоҷикӣ', flag: '🇹🇯' },
  id: { nameKo: '인도네시아어', nativeName: 'Bahasa Indonesia', flag: '🇮🇩' },
  el: { nameKo: '그리스어', nativeName: 'Ελληνικά', flag: '🇬🇷' },
  he: { nameKo: '히브리어', nativeName: 'עברית', flag: '🇮🇱' },
  fa: { nameKo: '페르시아어', nativeName: 'فارسی', flag: '🇮🇷' },
  cs: { nameKo: '체코어', nativeName: 'Čeština', flag: '🇨🇿' },
  sk: { nameKo: '슬로바키아어', nativeName: 'Slovenčina', flag: '🇸🇰' },
};

// 보조 라틴 언어 단서 (특수문자가 없는 평문에서도 스페인어·프랑스어·핀란드어·독일어·터키어·우즈벡어 오판 방지)
const LATIN_SECONDARY_HINTS: Record<string, string[]> = {
  es: ['hola', 'gracias', 'quiero', 'estoy', 'está', 'están', 'hoy', 'muy', 'más', 'también', 'dónde', 'cómo', 'buenos', 'días', 'tengo', 'pan', 'café', 'caliente', 'rico', 'rica', 'agua', 'tiempo', 'amigo', 'ciudad', 'ahora', 'mismo', 'porque'],
  fr: ['bonjour', 'merci', 'je', 'tu', 'nous', 'vous', 'avec', 'très', 'aussi', 'être', 'avoir', 'suis', 'sont', 'fait', 'tout', 'bien', 'chaud', 'pain', 'café'],
  de: ['hallo', 'danke', 'ich', 'du', 'wir', 'sie', 'haben', 'sein', 'sehr', 'heute', 'morgen', 'jetzt', 'gut', 'warm', 'brot', 'kaffee', 'wasser', 'auch', 'noch', 'aber'],
  fi: ['moi', 'hei', 'kiitos', 'minä', 'sinä', 'tänään', 'hyvä', 'hyvää', 'todella', 'paljon', 'nyt', 'myös', 'tässä', 'kanssa', 'leipä', 'kahvi', 'vesi'],
  pl: ['cześć', 'dziękuję', 'bardzo', 'dzisiaj', 'teraz', 'dobry', 'dobre', 'ciepły', 'chleb', 'kawa', 'woda', 'tylko', 'wszystko', 'tutaj', 'można'],
  pt: ['olá', 'obrigado', 'muito', 'hoje', 'agora', 'bom', 'boa', 'quente', 'pão', 'café', 'água', 'também', 'você', 'estou', 'está', 'estão'],
  tr: ['merhaba', 'teşekkürler', 'bugün', 'şimdi', 'çok', 'güzel', 'lezzetli', 'sıcak', 'ekmek', 'kahve', 'çay', 'su', 'evet', 'hayır', 'nerede', 'nasıl', 'fırında'],
  uz: ['salom', 'rahmat', 'men', 'sen', 'biz', 'siz', 'bugun', 'juda', 'yaxshi', 'non', 'suv', 'choy', 'qahva', "o'zbek", "g'"],
  en: ['hello', 'thanks', 'today', 'very', 'good', 'warm', 'bread', 'coffee', 'water', 'now', 'have', 'want', 'like', 'would', 'could', 'please', 'from', 'they', 'there', 'here'],
};

export function detectInputLanguageInstant(rawText: string): DetectedLanguageResult {
  const text = (rawText || '').trim();
  if (!text) {
    return {
      code: 'auto',
      nameKo: '자동 감지 대기 중',
      nativeName: 'Auto Detect',
      flag: '🌐',
      confidence: 0,
      source: 'local_instant',
    };
  }

  // 1) 비라틴·비키릴 고유 문자셋 즉시 판별 (한글, 일본어, 중국어, 아랍어, 벵골어, 데바나가리, 티베트어, 태국어, 크메르어)
  const nonLatinDirect = ['ko', 'ja', 'zh', 'ar', 'bn', 'sa', 'bo', 'th', 'km'];
  for (const code of nonLatinDirect) {
    const prof = PROFILES.find((p) => p.code === code);
    if (prof?.scriptRegex && new RegExp(prof.scriptRegex).test(text)) {
      return {
        code: prof.code,
        nameKo: prof.nameKo,
        nativeName: prof.nativeName,
        flag: prof.flag,
        confidence: 99,
        source: 'local_instant',
      };
    }
  }

  // 2) 키릴 문자 판별 (카자흐어 vs 우즈벡어 vs 타지키스탄어 vs 러시아어)
  if (/[\u0400-\u04FF]/.test(text)) {
    const cyrillicCodes = ['kk', 'uz', 'tg', 'ru'];
    let bestCode = 'ru';
    let bestScore = 0;
    const words = text
      .toLowerCase()
      .split(/[^а-яёәғқңөұүһіўҳҷӯӣ]+/)
      .filter(Boolean);

    for (const code of cyrillicCodes) {
      const prof = PROFILES.find((p) => p.code === code);
      if (!prof) continue;
      let score = 0;
      if (prof.uniqueCharsRegex) {
        const uniqMatches = text.match(new RegExp(prof.uniqueCharsRegex, 'g'));
        if (uniqMatches) score += uniqMatches.length * (code === 'ru' ? 3 : 10);
      }
      if (prof.stopwords) {
        for (const w of words) {
          if (prof.stopwords.includes(w)) score += 4;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCode = code;
      }
    }
    const chosen = PROFILES.find((p) => p.code === bestCode)!;
    return {
      code: chosen.code,
      nameKo: chosen.nameKo,
      nativeName: chosen.nativeName,
      flag: chosen.flag,
      confidence: Math.min(99, 82 + bestScore * 2),
      source: 'local_instant',
    };
  }

  // 3) 라틴 문자 언어 정밀 판별 (폴란드어, 스페인어, 프랑스어, 독일어, 핀란드어, 포르투갈어, 터키어, 우즈벡어, 라틴어, 영어)
  const latinCodes = ['pl', 'es', 'fr', 'de', 'fi', 'pt', 'tr', 'uz', 'la', 'en'];
  const normalizedApostrophe = text.replace(/[‘’`ʻʼ]/g, "'");
  const words = normalizedApostrophe
    .toLowerCase()
    .split(/[^a-zà-öø-ÿąćęłńóśźżğış']+/)
    .filter(Boolean);
  let bestLatin = 'en';
  let bestScore = -1;

  for (const code of latinCodes) {
    const prof = PROFILES.find((p) => p.code === code);
    if (!prof) continue;
    let score = 0;
    if (prof.uniqueCharsRegex) {
      const matches = normalizedApostrophe.match(new RegExp(prof.uniqueCharsRegex, 'g'));
      if (matches) {
        // 독일어·핀란드어·터키어가 ö/ü/ä를 공유하므로 각 언어 고유 문자(ß, ğ/ı/ş/İ)에 강가중
        const weight =
          code === 'fi'
            ? 4
            : code === 'de'
              ? /[ß]/.test(normalizedApostrophe)
                ? 10
                : /[ğışĞİŞ]/.test(normalizedApostrophe)
                  ? 2
                  : /[üÜ]/.test(normalizedApostrophe)
                    ? 6
                    : 4
              : code === 'tr'
                ? /[ğışĞİŞ]/.test(normalizedApostrophe)
                  ? 11
                  : 4
                : 8;
        score += matches.length * weight;
      }
    }
    // 우즈벡 라틴 고유 표기 o' / g'
    if (code === 'uz' && /(?:o'|g')/i.test(normalizedApostrophe)) {
      score += 12;
    }
    // 핀란드어 고유 장모음/이중모음 패턴 (aa, ee, ii, oo, uu, yy, ää, öö)
    if (code === 'fi') {
      const doubleVowels = normalizedApostrophe.toLowerCase().match(/(?:aa|ee|ii|oo|uu|yy|ää|öö)/g);
      if (doubleVowels) score += doubleVowels.length * 2;
    }
    // 스페인어 고유 강세 모음(á, é, í, ó, ú) — 포르투갈어 ã/õ나 프랑스어 è/ê/ç가 없을 때 가산
    if (
      code === 'es' &&
      /[áéíóúÁÉÍÓÚ]/.test(normalizedApostrophe) &&
      !/[ãõçàèùêîôûœæ]/i.test(normalizedApostrophe)
    ) {
      score += 3;
    }
    if (prof.stopwords) {
      for (const w of words) {
        if (prof.stopwords.includes(w)) score += 5;
      }
    }
    const secondary = LATIN_SECONDARY_HINTS[code];
    if (secondary) {
      for (const w of words) {
        if (secondary.includes(w)) score += 3;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestLatin = code;
    }
  }

  const chosen = PROFILES.find((p) => p.code === bestLatin)!;
  return {
    code: chosen.code,
    nameKo: chosen.nameKo,
    nativeName: chosen.nativeName,
    flag: chosen.flag,
    confidence: bestScore <= 0 ? 70 : Math.min(99, 75 + bestScore * 2),
    source: 'local_instant',
  };
}

export function resolveGtxDetectedLanguage(
  gtxLangCode: string | null | undefined,
  fallback: DetectedLanguageResult,
): DetectedLanguageResult {
  const raw = (gtxLangCode || '').trim().toLowerCase();
  if (!raw || raw === 'auto') return fallback;
  const norm = raw.split('-')[0];

  const prof = PROFILES.find((p) => p.code === norm);
  if (prof) {
    return {
      code: prof.code,
      nameKo: prof.nameKo,
      nativeName: prof.nativeName,
      flag: prof.flag,
      confidence: 100,
      source: 'gtx_confirmed',
    };
  }

  const extra = EXTRA_GTX_LANGUAGE_META[norm];
  if (extra) {
    return {
      code: norm,
      nameKo: extra.nameKo,
      nativeName: extra.nativeName,
      flag: extra.flag,
      confidence: 100,
      source: 'gtx_confirmed',
    };
  }

  return {
    code: norm,
    nameKo: `${norm.toUpperCase()} 원문`,
    nativeName: norm.toUpperCase(),
    flag: '🌐',
    confidence: 100,
    source: 'gtx_confirmed',
  };
}

export function normalizeLangCodeForGtx(code: string): string {
  const norm = (code || '').trim().toLowerCase();
  if (!norm || norm === 'auto') return 'auto';
  if (norm === 'zh' || norm === 'zh-cn' || norm === 'zh-hans') return 'zh-CN';
  return norm.split('-')[0];
}
