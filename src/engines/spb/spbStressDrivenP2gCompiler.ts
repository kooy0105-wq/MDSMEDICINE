import {
  resolveRussianWordStress,
  type ResolvedStressWord,
} from './spbMorphologicalStressResolver';
import {
  adaptMoscowToSpbLexicon,
  type SpbLexicalHit,
} from './spbLexicalInflectionAdapter';
import {
  RUSSIAN_UNSTRESSED_CLITICS,
  SPB_EKANYE_PROCLITICS,
} from './spbStressDictionary';

export interface SpbCompilerOptions {
  enableEkanye: boolean;          // 기본 true (제1 강세전 에까니예)
  enableChnPreservation: boolean; // 기본 true (чн → ч-н [tɕn] 보존)
  enableShchAffricate: boolean;   // 기본 true (щ/сч/зч → шч [ɕtɕ])
  enableHardForeignE: boolean;    // 기본 true (외래어 е → э 경음화)
  enableHardZhzAndZhi: boolean;   // 기본 true (жж 경음 + жи→жы 명료화)
  enableClassicalChto: boolean;   // 기본 false (1920s 보수 옵션 что→ч-то)
  enableArchaicLexicon: boolean;  // 기본 false (нынче/весьма 고풍체 옵션)
  enableRhythmDash: boolean;      // 기본 true (절제 운율 구절 대시 '—' 삽입)
}

export const DEFAULT_SPB_COMPILER_OPTIONS: SpbCompilerOptions = {
  enableEkanye: true,
  enableChnPreservation: true,
  enableShchAffricate: true,
  enableHardForeignE: true,
  enableHardZhzAndZhi: true,
  enableClassicalChto: false,
  enableArchaicLexicon: false,
  enableRhythmDash: true,
};

export interface SpbTriggeredRuleBadge {
  ruleCode: string;  // 예: "A-1 정통 에까니예", "B-③ чн 유지", "B-⑤ жи→жы"
  shortTag: string;  // 칩 배지 텍스트
  detailKo: string;  // 현지인 코치 상세 설명
  pastelHex: string; // 다크잉크(#1A1D24) 호환 파스텔
}

export interface SpbWordCoachBreakdown {
  wordIndex: number;
  displayWord: string;         // 전광판 원문 (예: "Сейчас")
  stressedWord: string;        // 강세 표기 (예: "Сейча́с")
  ttsP2gWord: string;          // P2G 출력 (예: "Сьэйчас")
  syllableCount: number;
  stressSyllableIdx: number;   // 0-based (-1: 클리틱)
  stressPositionLabel: string; // 예: "2음절 중 2번째 강세"
  rulesTriggered: SpbTriggeredRuleBadge[];
  nativeCoachTip: string;      // 피테르 현지인 1:1 발음 코칭 문장
}

export interface SpbCompiledSentencePacket {
  displayText: string;         // ① 번역본 전광판
  stressedText: string;        // ② 강세문장
  ttsP2gText: string;          // ③ TTS읽힘문장
  safeFallbackP2gText: string; // Edge TTS 무음 방지 안전 폴백 P2G
  ipaSummary: string;          // 정밀 SPb IPA 요약
  lexicalHits: SpbLexicalHit[];
  wordBreakdowns: SpbWordCoachBreakdown[];
  activeRuleCount: number;
}

// ── 예외·대상 어휘 세트 (규칙 ①~⑩ 정밀 필터) ──────────────────────────────────
const CHN_SHARED_SHN_EXCEPTIONS = new Set([
  'конечно', 'скучно', 'нарочно', 'пустячный', 'пустячная', 'пустячное',
  'ильинична', 'никитична', 'кузьминична', 'фоминична', 'саввична',
]);

function cyrWordRx(pattern: string): RegExp {
  return new RegExp(`(?<![А-Яа-яЁё])${pattern}(?![А-Яа-яЁё])`, 'gi');
}

const HARD_FOREIGN_E_ROOTS: Array<{ rx: RegExp; rep: string; label: string }> = [
  { rx: cyrWordRx('крем([ауеы]?|ом|ов|ами)?'), rep: 'крэм$1', label: 'крем→крэм' },
  { rx: cyrWordRx('фанер([аыуе]|ой)?'), rep: 'фанэр$1', label: 'фанера→фанэра' },
  { rx: cyrWordRx('пионер([ауеы]?|ом|ов|ами)?'), rep: 'пионэр$1', label: 'пионер→пионэр' },
  { rx: cyrWordRx('бассейн([ауеы]?|ом|ов)?'), rep: 'бассэйн$1', label: 'бассейн→бассэйн' },
  { rx: cyrWordRx('музе([йяюеи]|ем|ев|ями)?'), rep: 'музэ$1', label: 'музей→музэй' },
  { rx: cyrWordRx('шинел([ьию]|ей|ям)?'), rep: 'шинэл$1', label: 'шинель→шинэль' },
  { rx: cyrWordRx('термин([ауеы]?|ом|ов|ами)?'), rep: 'тэрмин$1', label: 'термин→тэрмин' },
  { rx: cyrWordRx('темп([ауеы]?|ом|ов)?'), rep: 'тэмп$1', label: 'темп→тэмп' },
  { rx: cyrWordRx('теннис([ауе]?|ом)?'), rep: 'тэннис$1', label: 'теннис→тэннис' },
  { rx: cyrWordRx('прогресс([ауе]?|ом)?'), rep: 'прогрэсс$1', label: 'прогресс→прогрэсс' },
  { rx: cyrWordRx('конгресс([ауе]?|ом)?'), rep: 'конгрэсс$1', label: 'конгресс→конгрэсс' },
  { rx: cyrWordRx('пресс([аыуе]|ой)?'), rep: 'прэсс$1', label: 'пресса→прэсса' },
  { rx: cyrWordRx('экспресс([ауеы]?|ом)?'), rep: 'экспрэсс$1', label: 'экспресс→экспрэсс' },
  { rx: cyrWordRx('энерги([яиюей])'), rep: 'энэрги$1', label: 'энергия→энэргия' },
  { rx: cyrWordRx('декан([ауеы]?|ом)?'), rep: 'дэкан$1', label: 'декан→дэкан' },
  { rx: cyrWordRx('партер([ауе]?|ом)?'), rep: 'партэр$1', label: 'партер→партэр' },
  { rx: cyrWordRx('интервью'), rep: 'интэрвью', label: 'интервью→интэрвью' },
  { rx: cyrWordRx('терапи([яиюей])'), rep: 'тэрапи$1', label: 'терапия→тэрапия' },
];

const SOFT_CONSONANTS_BEFORE_EKANYE = new Set([
  'б', 'в', 'г', 'д', 'з', 'к', 'л', 'м', 'н', 'п', 'р', 'с', 'т', 'ф', 'х',
]);
const HARD_SIBILANTS = new Set(['ж', 'ш', 'ц']);
const SOFT_SIBILANTS = new Set(['ч', 'щ']);
const CYRILLIC_VOWEL_SET = new Set(['а', 'е', 'ё', 'и', 'о', 'у', 'ы', 'э', 'ю', 'я']);

// ── 단일 단어 강세 기반 7단계 P2G 변환 + 현지인 코치 해설 생성 ────────────────
function compileSingleSpbWord(
  resolved: ResolvedStressWord,
  nextResolved: ResolvedStressWord | null,
  opts: SpbCompilerOptions,
  wordIndex: number,
): SpbWordCoachBreakdown {
  const displayWord = resolved.original;
  const stressedWord = resolved.stressed;
  const lower = resolved.cleanLower;
  let p2g = displayWord;
  const rules: SpbTriggeredRuleBadge[] = [];

  const isCap =
    displayWord.length > 0 &&
    displayWord[0] === displayWord[0].toUpperCase() &&
    displayWord[0] !== displayWord[0].toLowerCase();

  const applyCase = (s: string) =>
    isCap && s.length > 0 ? s[0].toUpperCase() + s.slice(1) : s;

  // [단계 2] 어중 щн → шн 선행 치환 (규칙 ⑨ — 반드시 щ→шч보다 먼저 실행!)
  if (/щн/i.test(p2g)) {
    p2g = p2g.replace(/щн/gi, 'шн');
    rules.push({
      ruleCode: 'B-⑨ щн→шн',
      shortTag: 'щн→шн',
      detailKo: '어중 щн을 피테르식으로 간소화해 [шн]으로 발음합니다 (помо́шник, су́шность).',
      pastelHex: '#FFD8BE',
    });
  }

  // [단계 3] щ · сч · зч · жч → шч 2단계 파찰음 (규칙 ④)
  if (opts.enableShchAffricate && /(щ|сч|зч|жч)/i.test(p2g)) {
    p2g = p2g
      .replace(/сч/gi, 'шч')
      .replace(/зч/gi, 'шч')
      .replace(/жч/gi, 'шч')
      .replace(/щ/gi, 'шч');
    p2g = applyCase(p2g);
    rules.push({
      ruleCode: 'B-④ щ→шч',
      shortTag: '[ɕtɕ] шч',
      detailKo: '모스크바 장마찰음 [ɕː] 대신 2단계 파찰음 [шч]로 또박또박 분리 조음합니다.',
      pastelHex: '#C7F2E3',
    });
  }

  // [단계 4] жж·зж 경음 / дождь→дошть / гк→кк / чн→ч-н / 경음 ж+и→жы (규칙 ③·⑤·⑥·⑨)
  if (opts.enableHardZhzAndZhi) {
    if (/(жж|зж)/i.test(p2g)) {
      p2g = p2g.replace(/жжи/gi, 'жжы').replace(/зж/gi, 'жж');
      rules.push({
        ruleCode: 'B-⑤ жж 경음',
        shortTag: '경음 [ʐː]',
        detailKo: '모스크바 연음 [ʑː] 대신 혀를 올리지 않는 단단한 경음 [жж]로 발음합니다.',
        pastelHex: '#FFE5B4',
      });
    }
    // 경음 ж 뒤 후강세 и → ы 표기 보정 (све́жие → свежые)
    if (
      /жи(е|х|м|ми)?$/i.test(p2g) &&
      resolved.stressSyllableIdx >= 0 &&
      resolved.stressSyllableIdx < resolved.vowelIndices.length - 1
    ) {
      p2g = p2g.replace(/жи(е|х|м|ми)?$/i, 'жы$1');
      rules.push({
        ruleCode: 'B-⑤ жи→жы',
        shortTag: '경음 жи→жы',
        detailKo: '경음 ж 뒤의 강세 후 모음 и를 흐리지 않고 명료한 경음 [жы]로 닫아 줍니다.',
        pastelHex: '#FFF0C2',
      });
    }
  }

  if (/^дожд(ь)$/i.test(lower)) {
    p2g = applyCase('дошть');
    rules.push({
      ruleCode: 'B-⑥ дождь',
      shortTag: "до[шт']",
      detailKo: '구 모스크바 연음 [дощ]가 아니라 피테르 정음 경음 파열 [дошть]로 끊어 읽습니다.',
      pastelHex: '#D0C4FF',
    });
  }

  let hasGkAssimilation = false;
  if (/^(легка|мягка)$/i.test(lower)) {
    p2g = p2g.replace(/гк/gi, 'кк');
    hasGkAssimilation = true;
    rules.push({
      ruleCode: 'B-⑨ гк→кк',
      shortTag: '[kk] 동화',
      detailKo: '구 페테르부르크 규범에 따라 гк를 [кк](ле[кк]а́)로 동화해 발음합니다.',
      pastelHex: '#E0BBE4',
    });
  }

  if (opts.enableChnPreservation && /чн/i.test(p2g) && !CHN_SHARED_SHN_EXCEPTIONS.has(lower)) {
    p2g = p2g.replace(/чн/gi, 'ч-н');
    rules.push({
      ruleCode: 'B-③ чн 유지',
      shortTag: '[tɕn] ч-н',
      detailKo: '모스크바처럼 [шн]으로 뭉개지 않고 철자 그대로 [чн](булоч-ной)을 선명하게 지킵니다!',
      pastelHex: '#A2D2FF',
    });
  }

  // [단계 5] 외래어 е → э 경음화 & если → эсли (규칙 ①·②)
  if (opts.enableHardForeignE) {
    for (const fRule of HARD_FOREIGN_E_ROOTS) {
      fRule.rx.lastIndex = 0;
      if (fRule.rx.test(lower)) {
        fRule.rx.lastIndex = 0;
        p2g = applyCase(p2g.replace(fRule.rx, fRule.rep));
        rules.push({
          ruleCode: 'B-① 외래어 э',
          shortTag: fRule.label,
          detailKo: `외래어 е 앞 자음을 연음화하지 않고 경음 + [э]로 굳혀 발음합니다 (${fRule.label}).`,
          pastelHex: '#FFD1DC',
        });
        break;
      }
    }
  }

  if (lower === 'если') {
    p2g = applyCase('эсли');
    rules.push({
      ruleCode: 'B-② 어두 э',
      shortTag: 'если→эсли',
      detailKo: '어두 [j] 반모음을 빼고 단호한 [э́сли]로 직선 개시합니다.',
      pastelHex: '#FFD1DC',
    });
  }

  // [단계 6] 강세 위치 정밀 기반 에까니예(Эканье) — 오직 제1 강세전 음절(distance === 1)만!
  if (opts.enableEkanye && !hasGkAssimilation) {
    // 6-A) 확장 ①: 전접어 не / без + 첫음절 강세 단어
    if (
      SPB_EKANYE_PROCLITICS.has(lower) &&
      nextResolved &&
      nextResolved.stressSyllableIdx === 0
    ) {
      p2g = applyCase(lower === 'не' ? 'ньэ' : lower === 'безо' ? 'бьэзо' : 'бьэз');
      rules.push({
        ruleCode: 'A-5 전접어 에까니예',
        shortTag: '제1강세전 [e]',
        detailKo: `뒤 단어(${nextResolved.stressed}) 첫음절에 강세가 있어 전접어 ${lower}가 제1 강세전 [e]로 열립니다.`,
        pastelHex: '#B8F2E6',
      });
    } else if (resolved.stressSyllableIdx >= 1) {
      // 6-B) 단어 내부 제1 강세전 음절(preTonicSylIdx = stressSyllableIdx - 1) 정밀 타격!
      const preTonicSylIdx = resolved.stressSyllableIdx - 1;
      const targetVowelCharIdx = resolved.vowelIndices[preTonicSylIdx];

      const p2gVowels: number[] = [];
      for (let i = 0; i < p2g.length; i++) {
        if (CYRILLIC_VOWEL_SET.has(p2g[i].toLowerCase())) p2gVowels.push(i);
      }

      const vPos = p2gVowels[preTonicSylIdx] ?? targetVowelCharIdx;
      if (vPos !== undefined && vPos >= 0 && vPos < p2g.length) {
        const vChar = p2g[vPos].toLowerCase();
        const prevChar = vPos > 0 ? p2g[vPos - 1].toLowerCase() : '';
        const prev2Char = vPos > 1 ? p2g[vPos - 2].toLowerCase() : '';

        if (vChar === 'и') {
          // [A-2] 제1 강세전 и는 절대 치환 금지 (е/я와 분리 유지!)
          rules.push({
            ruleCode: 'A-2 и 분리유지',
            shortTag: 'и [ɪ] 분리',
            detailKo: '제1 강세전 음절의 и는 е/я와 섞지 않고 순수 [ɪ]로 분리 유지합니다.',
            pastelHex: '#D6ECFF',
          });
        } else if (vPos === 0 && (vChar === 'е' || vChar === 'я')) {
          // [A-3] 어두 е- / я- → йэ
          p2g = applyCase('йэ' + p2g.slice(1));
          rules.push({
            ruleCode: 'A-3 어두 에까니예',
            shortTag: '어두 [je] йэ',
            detailKo: `강세 바로 앞 어두 '${vChar}'를 모스크바 [jɪ]가 아닌 선명한 [je](йэ)로 엽니다.`,
            pastelHex: '#A8E6CF',
          });
        } else if (HARD_SIBILANTS.has(prevChar) && vChar === 'е') {
          // [A-4] 경음 ж, ш, ц + е → э
          p2g = p2g.slice(0, vPos) + 'э' + p2g.slice(vPos + 1);
          rules.push({
            ruleCode: 'A-4 경음 에까니예',
            shortTag: `${prevChar}е→${prevChar}э`,
            detailKo: `경음 '${prevChar}' 뒤 제1 강세전 е를 [ɨ]로 닫지 않고 중설 [ɛ̈](${prevChar}э)로 유지합니다.`,
            pastelHex: '#A8E6CF',
          });
        } else if (
          (SOFT_CONSONANTS_BEFORE_EKANYE.has(prevChar) && (vChar === 'е' || vChar === 'я')) ||
          (SOFT_SIBILANTS.has(prevChar) && (vChar === 'е' || vChar === 'а'))
        ) {
          // [A-1] 연자음 + е, я (또는 ч, щ + а) → ьэ (단, ч/щ/ь 뒤에는 ь 없이 э)
          const insertion =
            SOFT_SIBILANTS.has(prevChar) || prevChar === 'ь' || prev2Char === 'ь'
              ? 'э'
              : 'ьэ';
          p2g = p2g.slice(0, vPos) + insertion + p2g.slice(vPos + 1);
          p2g = applyCase(p2g);
          rules.push({
            ruleCode: 'A-1 정통 에까니예',
            shortTag: `제1강세전 ${prevChar}${vChar}→${prevChar}${insertion}`,
            detailKo: `강세 바로 앞 1칸 음절 '${prevChar}${vChar}'을 모스크바 [ɪ]로 닫지 않고 정통 페테르부르크 [e]로 엽니다!`,
            pastelHex: '#A8E6CF',
          });
        }
      }

      // 제2 강세전 이상에 е/я가 있는데 의도적으로 보호한 경우 학습 코치 배지 추가
      if (resolved.stressSyllableIdx >= 2) {
        for (let s = 0; s <= resolved.stressSyllableIdx - 2; s++) {
          const ch = lower[resolved.vowelIndices[s]];
          if (ch === 'е' || ch === 'я') {
            rules.push({
              ruleCode: 'A-7 제2강세전 보호',
              shortTag: '2칸앞 미적용',
              detailKo: `강세에서 2칸 이상 앞선 '${ch}'에는 에까니예를 걸지 않아 과잉 발음을 막습니다.`,
              pastelHex: '#E5D9F2',
            });
            break;
          }
        }
      }
    } else if (resolved.stressSyllableIdx === 0 && resolved.vowelIndices.length >= 2) {
      // 강세 후 음절에 е/я가 있을 때 미적용 확인 배지
      for (let s = 1; s < resolved.vowelIndices.length; s++) {
        const ch = lower[resolved.vowelIndices[s]];
        if (ch === 'е' || ch === 'я') {
          rules.push({
            ruleCode: 'A-8 강세후 보호',
            shortTag: '강세뒤 미적용',
            detailKo: `강세 뒤에 오는 '${ch}'는 에까니예 대상이 아니므로 자연스럽게 닫아 줍니다.`,
            pastelHex: '#E5D9F2',
          });
          break;
        }
      }
    }
  }

  // [단계 7] 고전 1920s 선택 옵션 (규칙 ⑩: что → ч-то)
  if (opts.enableClassicalChto && /^(что|чтобы)$/i.test(lower)) {
    p2g = applyCase(lower === 'что' ? 'ч-то' : 'ч-тобы');
    rules.push({
      ruleCode: 'B-⑩ 고전 что',
      shortTag: '[tɕto] ч-то',
      detailKo: "1920~40년대 구 레닌그라드 보수 지식인체로 [што] 대신 [ч'то]를 발음합니다.",
      pastelHex: '#F4C2C2',
    });
  }

  // 자음군 경음 분리(규칙 ⑧) / 재귀 -ся 연음(규칙 ⑦) / 복자음 보존(규칙 ⑬) 코치 배지
  if (/^(дв|св|сн|зв|зд|ст)[еиюя]/i.test(lower)) {
    rules.push({
      ruleCode: 'B-⑧ 자음군 분리',
      shortTag: '앞자음 경음',
      detailKo: '뒤 연자음에 끌리지 않고 앞 자음을 경음으로 또박또박 분리 조음합니다.',
      pastelHex: '#D6ECFF',
    });
  }
  if (/(ся|сь)$/i.test(lower)) {
    rules.push({
      ruleCode: 'B-⑦ 재귀 연음',
      shortTag: '-ся/-сь 연음',
      detailKo: "재귀 어미 -ся/-сь를 경음화하지 않고 부드러운 연음 [с']로 유지합니다.",
      pastelHex: '#C7CEEA',
    });
  }
  if (/(сс|лл|нн|мм)/i.test(lower)) {
    rules.push({
      ruleCode: 'C-⑬ 장자음 보존',
      shortTag: '겹자음 유지',
      detailKo: '겹자음을 하나로 뭉개지 않고 길이를 또렷하게 살려 읽습니다.',
      pastelHex: '#FDE4CF',
    });
  }

  // 강세 위치 요약 라벨 생성
  const sylCount = resolved.vowelIndices.length;
  const stressPositionLabel =
    resolved.stressSyllableIdx < 0
      ? '비강세 기능어(클리틱)'
      : `${sylCount}음절 중 ${resolved.stressSyllableIdx + 1}번째 강세`;

  // 현지인 사투리 코치 1줄 멘트 생성
  const nativeCoachTip = buildNativeSpbCoachTip(stressedWord, p2g, rules);

  return {
    wordIndex,
    displayWord,
    stressedWord,
    ttsP2gWord: p2g,
    syllableCount: sylCount,
    stressSyllableIdx: resolved.stressSyllableIdx,
    stressPositionLabel,
    rulesTriggered: rules,
    nativeCoachTip,
  };
}

function buildNativeSpbCoachTip(
  stressedWord: string,
  p2gWord: string,
  rules: SpbTriggeredRuleBadge[],
): string {
  if (rules.length === 0) {
    return `"${stressedWord}" — 강세 음절을 늘이지 말고 건조하고 또박또박하게, 어말까지 깔끔히 닫아 주세요.`;
  }
  const primary = rules[0];
  if (
    primary.ruleCode.startsWith('A-1') ||
    primary.ruleCode.startsWith('A-3') ||
    primary.ruleCode.startsWith('A-4')
  ) {
    return `피테르 핵심! "${stressedWord}"에서 강세 바로 앞 1칸을 [и]로 좁히지 말고 "${p2gWord}"처럼 [e]로 열어 읽어 보세요.`;
  }
  if (primary.ruleCode.startsWith('B-③')) {
    return `모스크바식 "쉬н" 금지! "${stressedWord}"는 철자 그대로 "${p2gWord}" [чн]으로 끊어 읽어야 진짜 피테르 사람입니다.`;
  }
  if (primary.ruleCode.startsWith('B-④')) {
    return `"${stressedWord}"는 뭉개지는 장음 대신 "${p2gWord}"처럼 [ш+ч] 2단계 파찰음으로 선명하게 발음하세요.`;
  }
  if (primary.ruleCode.startsWith('B-①')) {
    return `외래어 "${stressedWord}"는 앞 자음을 부드럽게 굴리지 말고 "${p2gWord}"처럼 딱딱하게 [э]로 끊어 줍니다.`;
  }
  return `"${stressedWord}" → "${p2gWord}": ${primary.detailKo}`;
}

/**
 * 절제된 페테르부르크 운율 구절 대시('—') 삽입 (모스크바 1:2:3 늘어짐 억제):
 * - 기본 4어절 경계에 삽입하되, 4번째 단어가 전치사/접속사 클리틱이거나
 *   관형 생격 형용사(-ого/-его)인 경우 5번째 명사 뒤로 자연스럽게 이동시킨다.
 * - 대시 뒤에 이어질 키릴 단어가 최소 1개 이상 남아 있을 때만 삽입한다.
 */
function insertSpbProsodicDash(ttsP2gText: string): string {
  if (ttsP2gText.includes('—')) return ttsP2gText;

  // 앞 구절(첫 쉼표/세미콜론/물음표/느낌표 이전)만 대상으로 함
  const clauseMatch = ttsP2gText.match(/^([А-Яа-яЁё-]+(?:\s+[А-Яа-яЁё-]+){4,})/);
  if (!clauseMatch) return ttsP2gText;

  const clause = clauseMatch[1];
  const words = clause.split(/\s+/);
  if (words.length < 5) return ttsP2gText;

  let breakAfterIdx = 3; // 0-based (4번째 단어 뒤)
  const word4Lower = words[3].toLowerCase();
  const isWord4Clitic =
    RUSSIAN_UNSTRESSED_CLITICS.has(word4Lower) ||
    SPB_EKANYE_PROCLITICS.has(word4Lower) ||
    word4Lower === 'ньэ' ||
    word4Lower === 'бьэз';
  const isWord4Modifier = /(ого|его|ому|ему)$/i.test(word4Lower);

  if (isWord4Clitic || isWord4Modifier) {
    breakAfterIdx = 4; // 5번째 단어 뒤로 이동
  }

  // 대시 뒤에 최소 1개 이상의 단어가 남아 있어야 삽입
  if (breakAfterIdx >= words.length - 1) {
    return ttsP2gText;
  }

  const beforeDash = words.slice(0, breakAfterIdx + 1).join(' ');
  const afterDash = words.slice(breakAfterIdx + 1).join(' ');
  const rebuiltClause = `${beforeDash} — ${afterDash}`;
  return rebuiltClause + ttsP2gText.slice(clause.length);
}

/**
 * Edge TTS 무음 방지 안전 폴백 P2G (ьэ/йэ 조합만 순화하고 ч-н/шч/жж/жы/— 보존)
 */
export function buildSpbSafeFallbackP2gText(ttsP2gText: string): string {
  return ttsP2gText
    .replace(/ьэ/g, 'е')
    .replace(/Ьэ/g, 'Е')
    .replace(/йэ/g, 'е')
    .replace(/Йэ/g, 'Е');
}

// ── 전체 문장 컴파일 메인 함수 (모든 프리셋 + 자유입력 문장 100% 실시간 가동!) ─
export function compileSpbDialectSentence(
  rawRussianInput: string,
  options: Partial<SpbCompilerOptions> = {},
): SpbCompiledSentencePacket {
  const opts: SpbCompilerOptions = { ...DEFAULT_SPB_COMPILER_OPTIONS, ...options };

  // 1) SPb 22대 전용 어휘 및 성·격 일치 적용 (Display 전광판 문장 확정)
  const { adaptedText, lexicalHits } = adaptMoscowToSpbLexicon(
    rawRussianInput,
    opts.enableArchaicLexicon,
  );

  // 2) 토큰 분할 (단어 + 공백/구두점 원형 완벽 보존)
  const rawTokens = adaptedText.match(/[А-Яа-яЁё\u0301-]+|[^А-Яа-яЁё\u0301-]+/g) ?? [];

  // 먼저 모든 키릴 단어의 강세를 선행 해석 (전접어 не/без가 뒤 단어 강세를 참조할 수 있도록!)
  const resolvedByTokenIdx: Array<ResolvedStressWord | null> = rawTokens.map((tok) =>
    /[А-Яа-яЁё]/.test(tok) ? resolveRussianWordStress(tok) : null,
  );

  const stressedParts: string[] = [];
  const p2gParts: string[] = [];
  const wordBreakdowns: SpbWordCoachBreakdown[] = [];

  let wordSeq = 0;
  for (let i = 0; i < rawTokens.length; i++) {
    const tok = rawTokens[i];
    const resolved = resolvedByTokenIdx[i];

    if (!resolved) {
      stressedParts.push(tok);
      p2gParts.push(tok);
      continue;
    }

    // 다음 키릴 단어 탐색 (전접어 에까니예 판정용)
    let nextResolved: ResolvedStressWord | null = null;
    for (let j = i + 1; j < rawTokens.length; j++) {
      if (resolvedByTokenIdx[j]) {
        nextResolved = resolvedByTokenIdx[j];
        break;
      }
      if (/[,.!?;:—–]/.test(rawTokens[j])) break;
    }

    const breakdown = compileSingleSpbWord(resolved, nextResolved, opts, wordSeq++);
    stressedParts.push(breakdown.stressedWord);
    p2gParts.push(breakdown.ttsP2gWord);
    wordBreakdowns.push(breakdown);
  }

  let ttsP2gText = p2gParts.join('');

  // 3) 절제된 페테르부르크 운율 구절 대시('—') 삽입 (모스크바 1:2:3 늘어짐 억제)
  if (opts.enableRhythmDash) {
    ttsP2gText = insertSpbProsodicDash(ttsP2gText);
  }

  const stressedText = stressedParts.join('');
  const activeRuleCount = wordBreakdowns.reduce((acc, w) => acc + w.rulesTriggered.length, 0);

  return {
    displayText: adaptedText,
    stressedText,
    ttsP2gText,
    safeFallbackP2gText: buildSpbSafeFallbackP2gText(ttsP2gText),
    ipaSummary: `[SPb 정통 에까니예 · 강세규칙 ${activeRuleCount}건 발동 · 23세 ♀ 원음 0.98x]`,
    lexicalHits,
    wordBreakdowns,
    activeRuleCount,
  };
}
