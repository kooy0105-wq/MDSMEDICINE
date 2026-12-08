import {
  COMBINING_ACUTE,
  RUSSIAN_EXACT_STRESS_DICT,
  RUSSIAN_STEM_STRESS_DICT,
  RUSSIAN_UNSTRESSED_CLITICS,
} from './spbStressDictionary';

const CYRILLIC_VOWELS = /[аеёиоуыэюяАЕЁИОУЫЭЮЯ]/;

export interface ResolvedStressWord {
  original: string;          // 원문 단어 (예: "Сейчас")
  stressed: string;          // 강세 표기 단어 (예: "Сейча́с")
  cleanLower: string;        // 소문자 정규화 (예: "сейчас")
  vowelIndices: number[];    // 각 음절 모음의 문자 위치
  stressSyllableIdx: number; // 강세 음절 인덱스 (0-based, 비강세 클리틱은 -1)
  source: 'yo_fixed' | 'exact_dict' | 'stem_dict' | 'suffix_rule' | 'clitic' | 'fallback';
}

function preserveInitialCase(source: string, target: string): string {
  if (!source || !target) return target;
  const first = source[0];
  if (first === first.toUpperCase() && first !== first.toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

function extractVowelPositions(wordWithoutAcute: string): number[] {
  const pos: number[] = [];
  for (let i = 0; i < wordWithoutAcute.length; i++) {
    if (CYRILLIC_VOWELS.test(wordWithoutAcute[i])) {
      pos.push(i);
    }
  }
  return pos;
}

function insertAcuteAtVowelIdx(word: string, vowelCharPos: number): string {
  if (vowelCharPos < 0 || vowelCharPos >= word.length) return word;
  const ch = word[vowelCharPos];
  if (ch === 'ё' || ch === 'Ё') return word; // ё는 자체 강세 고정
  return word.slice(0, vowelCharPos + 1) + COMBINING_ACUTE + word.slice(vowelCharPos + 1);
}

// ── 고신뢰 러시아어 접미사·격변화 강세 추론 규칙 (미등록 자유입력 단어 100% 대응) ─
const SUFFIX_STRESS_RULES: Array<{ rx: RegExp; vowelOffsetFromEnd: number }> = [
  // -а́ция, -е́ние, -а́ние, -о́сть, -и́зм, -и́ст
  { rx: /(аци[яиюей]|яци[яиюей])$/i, vowelOffsetFromEnd: 2 },
  { rx: /(ени[еяюи]|ани[еяюи]|яни[еяюи])$/i, vowelOffsetFromEnd: 2 },
  { rx: /(ост[ьи]|остей|остям|остями|остях)$/i, vowelOffsetFromEnd: 2 },
  { rx: /(изм[ауе]?|измом|ист[ауеы]?|истом|истов)$/i, vowelOffsetFromEnd: 1 },
  // 동사 부정사·활용형 (-и́ровать, -ова́ть, -а́ть, -я́ть, -е́ть, -и́ть, -а́ет, -я́ет)
  { rx: /ирова(ть|л|ла|ли|н|на|но)$/i, vowelOffsetFromEnd: 3 },
  { rx: /(ова|ева)(ть|л|ла|ли)$/i, vowelOffsetFromEnd: 1 },
  { rx: /(ают|яют|ает|яет|аем|яем|аете|яете)$/i, vowelOffsetFromEnd: 2 },
  { rx: /(ать|ять|еть|ить|уть|ться)$/i, vowelOffsetFromEnd: 1 },
  // 형용사·분사 (-о́й, -е́йший, -а́йший, -и́вый, -о́вый)
  { rx: /ой$/i, vowelOffsetFromEnd: 1 },
  { rx: /(ейш|айш)(ий|ая|ее|ие|его|ему|им|их)$/i, vowelOffsetFromEnd: 2 },
  { rx: /(ив|лив|чив)(ый|ая|ое|ые|ого|ому|ым|ых)$/i, vowelOffsetFromEnd: 2 },
  { rx: /(ов|ев)(ый|ая|ое|ые|ого|ому|ым|ых)$/i, vowelOffsetFromEnd: 2 },
  // 명사 파생 접미사 (-о́вка, -е́ц, -о́к, -и́на, -я́к, -а́к)
  { rx: /(овк|евк)(а|и|у|е|ой)$/i, vowelOffsetFromEnd: 2 },
  { rx: /(ец|ок|як|ак)$/i, vowelOffsetFromEnd: 1 },
  { rx: /(ина|ины|ину|ине|иной)$/i, vowelOffsetFromEnd: 2 },
];

export function resolveRussianWordStress(rawWord: string): ResolvedStressWord {
  // 기존에 이미 U+0301 강세가 찍혀 들어온 경우 보존
  const hasExplicitAcute = rawWord.includes(COMBINING_ACUTE);
  const stripped = rawWord.replace(/\u0301/g, '');
  const lower = stripped.toLowerCase();
  const vowelPos = extractVowelPositions(stripped);

  if (vowelPos.length === 0) {
    return {
      original: stripped,
      stressed: stripped,
      cleanLower: lower,
      vowelIndices: [],
      stressSyllableIdx: -1,
      source: 'clitic',
    };
  }

  // 0) 명시적 강세 보존
  if (hasExplicitAcute) {
    const acuteIdx = rawWord.indexOf(COMBINING_ACUTE) - 1;
    const sylIdx = vowelPos.indexOf(acuteIdx);
    return {
      original: stripped,
      stressed: rawWord,
      cleanLower: lower,
      vowelIndices: vowelPos,
      stressSyllableIdx: sylIdx >= 0 ? sylIdx : 0,
      source: 'exact_dict',
    };
  }

  // 1) 'ё' 포함 단어는 항상 ё가 강세 음절! (예외 0%)
  const yoCharIdx = lower.indexOf('ё');
  if (yoCharIdx >= 0) {
    const sylIdx = vowelPos.indexOf(yoCharIdx);
    return {
      original: stripped,
      stressed: stripped,
      cleanLower: lower,
      vowelIndices: vowelPos,
      stressSyllableIdx: sylIdx,
      source: 'yo_fixed',
    };
  }

  // 2) 비강세 전접어/클리틱 판정
  if (RUSSIAN_UNSTRESSED_CLITICS.has(lower) || lower === 'не' || lower === 'без' || lower === 'безо') {
    return {
      original: stripped,
      stressed: stripped,
      cleanLower: lower,
      vowelIndices: vowelPos,
      stressSyllableIdx: -1,
      source: 'clitic',
    };
  }

  // 3) 단음절 자립어는 유일한 모음이 강세
  if (vowelPos.length === 1) {
    return {
      original: stripped,
      stressed: insertAcuteAtVowelIdx(stripped, vowelPos[0]),
      cleanLower: lower,
      vowelIndices: vowelPos,
      stressSyllableIdx: 0,
      source: 'exact_dict',
    };
  }

  // 4) 정밀 단어 강세 사전 1:1 조회
  const dictHit = RUSSIAN_EXACT_STRESS_DICT[lower];
  if (dictHit) {
    const cased = preserveInitialCase(stripped, dictHit);
    const acuteCharPos = cased.indexOf(COMBINING_ACUTE) - 1;
    const sylIdx =
      acuteCharPos >= 0
        ? vowelPos.indexOf(acuteCharPos)
        : vowelPos.indexOf(cased.toLowerCase().indexOf('ё'));
    return {
      original: stripped,
      stressed: cased,
      cleanLower: lower,
      vowelIndices: vowelPos,
      stressSyllableIdx: sylIdx >= 0 ? sylIdx : 0,
      source: 'exact_dict',
    };
  }

  // 5) 어간 강세 사전 매칭 (모든 격변화·복수·형용사 어미 자동 커버)
  for (const entry of RUSSIAN_STEM_STRESS_DICT) {
    if (lower.startsWith(entry.stem)) {
      const acuteInStem = entry.stressedStem.indexOf(COMBINING_ACUTE) - 1;
      if (acuteInStem >= 0 && acuteInStem < stripped.length) {
        const sylIdx = vowelPos.indexOf(acuteInStem);
        if (sylIdx >= 0) {
          return {
            original: stripped,
            stressed: insertAcuteAtVowelIdx(stripped, acuteInStem),
            cleanLower: lower,
            vowelIndices: vowelPos,
            stressSyllableIdx: sylIdx,
            source: 'stem_dict',
          };
        }
      }
    }
  }

  // 6) 완료상 접두사 вы- 규칙 (вы́йти, вы́брать, вы́пить 등)
  if (/^вы[а-я]{2,}$/i.test(lower) && !/(ать|ять|ивать|ывать)$/.test(lower)) {
    return {
      original: stripped,
      stressed: insertAcuteAtVowelIdx(stripped, vowelPos[0]),
      cleanLower: lower,
      vowelIndices: vowelPos,
      stressSyllableIdx: 0,
      source: 'suffix_rule',
    };
  }

  // 7) 형태론적 접미사 강세 추론 (미등록 자유입력 단어)
  for (const rule of SUFFIX_STRESS_RULES) {
    if (rule.rx.test(lower)) {
      const targetSyl = Math.max(0, vowelPos.length - rule.vowelOffsetFromEnd);
      return {
        original: stripped,
        stressed: insertAcuteAtVowelIdx(stripped, vowelPos[targetSyl]),
        cleanLower: lower,
        vowelIndices: vowelPos,
        stressSyllableIdx: targetSyl,
        source: 'suffix_rule',
      };
    }
  }

  // 8) 최종 안전 폴백: 러시아어 통계적 최빈 위치(끝에서 2번째 음절, 2음절어는 첫음절)
  const fallbackSyl = vowelPos.length >= 3 ? vowelPos.length - 2 : 0;
  return {
    original: stripped,
    stressed: insertAcuteAtVowelIdx(stripped, vowelPos[fallbackSyl]),
    cleanLower: lower,
    vowelIndices: vowelPos,
    stressSyllableIdx: fallbackSyl,
    source: 'fallback',
  };
}
