// 모스크바 표준 러시아어 번역문이 들어왔을 때, 상트페테르부르크 현지인 일상 어휘로
// 성·격·수 일치까지 맞춰 자연스럽게 전환! (B06 모스크바 블록은 절대 건드리지 않음!)
// 주의: JS 정규식 \b는 키릴 문자를 인식하지 못하므로 반드시 (?<![А-Яа-яЁё]) ... (?![А-Яа-яЁё]) 사용!

export interface SpbLexicalHit {
  moscowForm: string;
  spbForm: string;
  category: string;
  noteKo: string;
}

interface InflectedLexRule {
  rx: RegExp;
  replacement: string;
  moscowLabel: string;
  spbLabel: string;
  category: string;
  noteKo: string;
}

function cyrPhraseRx(pattern: string): RegExp {
  return new RegExp(`(?<![А-Яа-яЁё])(?:${pattern})(?![А-Яа-яЁё])`, 'gi');
}

const SPB_LEXICAL_INFLECTION_RULES: InflectedLexRule[] = [
  // 1) 음식: тёплый батон -> тёплая булка (남성->여성 형용사 성 일치!)
  { rx: cyrPhraseRx('тёплый\\s+батон'), replacement: 'тёплая булка', moscowLabel: 'тёплый батон', spbLabel: 'тёплая булка', category: '음식·성일치', noteKo: '피테르에선 흰빵이 여성명사 бу́лка이므로 형용사도 тёплая로 성 일치!' },
  { rx: cyrPhraseRx('теплый\\s+батон'), replacement: 'тёплая булка', moscowLabel: 'теплый батон', spbLabel: 'тёплая булка', category: '음식·성일치', noteKo: '피테르에선 흰빵이 여성명사 бу́лка이므로 형용사도 тёплая로 성 일치!' },
  { rx: cyrPhraseRx('свежий\\s+батон'), replacement: 'свежая булка', moscowLabel: 'свежий батон', spbLabel: 'свежая булка', category: '음식·성일치', noteKo: '흰빵 бу́лка(여)에 맞춰 свежая로 변환' },
  { rx: cyrPhraseRx('батон'), replacement: 'булка', moscowLabel: 'батон', spbLabel: 'булка', category: '음식', noteKo: 'москва бато́н → 피테르 бу́лка (흰빵)' },
  { rx: cyrPhraseRx('батона'), replacement: 'булки', moscowLabel: 'батона', spbLabel: 'булки', category: '음식·생격', noteKo: 'бато́на(생격) → бу́лки(생격)' },
  { rx: cyrPhraseRx('батоном'), replacement: 'булкой', moscowLabel: 'батоном', spbLabel: 'булкой', category: '음식·조격', noteKo: 'бато́ном(조격) → бу́лкой(조격)' },

  // 2) 음식: пончик -> пышка (전 격변화)
  { rx: cyrPhraseRx('пончики'), replacement: 'пышки', moscowLabel: 'пончики', spbLabel: 'пышки', category: '음식·복수', noteKo: '피테르 명물 구멍 도넛은 무조건 пы́шки!' },
  { rx: cyrPhraseRx('пончик'), replacement: 'пышка', moscowLabel: 'пончик', spbLabel: 'пышка', category: '음식·단수', noteKo: 'по́нчик → пы́шка' },
  { rx: cyrPhraseRx('пончиков'), replacement: 'пышек', moscowLabel: 'пончиков', spbLabel: 'пышек', category: '음식·복수생격', noteKo: 'по́нчиков → пы́шек' },
  { rx: cyrPhraseRx('пончиками'), replacement: 'пышками', moscowLabel: 'пончиками', spbLabel: 'пышками', category: '음식·복수조격', noteKo: 'по́нчиками → пы́шками' },

  // 3) 주거: подъезд -> парадная (전 격변화)
  { rx: cyrPhraseRx('у\\s+подъезда'), replacement: 'у парадной', moscowLabel: 'у подъезда', spbLabel: 'у парадной', category: '주거·생격', noteKo: '현관 앞은 подъе́зд가 아니라 пара́дная!' },
  { rx: cyrPhraseRx('в\\s+подъезде'), replacement: 'в парадной', moscowLabel: 'в подъезде', spbLabel: 'в парадной', category: '주거·전치격', noteKo: '공동주택 현관 안 = в пара́дной' },
  { rx: cyrPhraseRx('подъезд'), replacement: 'парадная', moscowLabel: 'подъезд', spbLabel: 'парадная', category: '주거·주격', noteKo: 'подъе́зд → пара́дная' },
  { rx: cyrPhraseRx('подъезда'), replacement: 'парадной', moscowLabel: 'подъезда', spbLabel: 'парадной', category: '주거·생격', noteKo: 'подъе́зда → пара́дной' },
  { rx: cyrPhraseRx('подъезде'), replacement: 'парадной', moscowLabel: 'подъезде', spbLabel: 'парадной', category: '주거·전치격', noteKo: 'подъе́зде → пара́дной' },

  // 4) 도로: бордюр -> поребрик (전 격변화)
  { rx: cyrPhraseRx('бордюр'), replacement: 'поребрик', moscowLabel: 'бордюр', spbLabel: 'поребрик', category: '도시·주격', noteKo: '피테르 상징 어휘: 보도 연석 = поре́брик!' },
  { rx: cyrPhraseRx('бордюра'), replacement: 'поребрика', moscowLabel: 'бордюра', spbLabel: 'поребрика', category: '도시·생격', noteKo: 'бордю́ра → поре́брика' },
  { rx: cyrPhraseRx('бордюре'), replacement: 'поребрике', moscowLabel: 'бордюре', spbLabel: 'поребрике', category: '도시·전치격', noteKo: 'бордю́ре → поре́брике' },
  { rx: cyrPhraseRx('бордюры'), replacement: 'поребрики', moscowLabel: 'бордюры', spbLabel: 'поребрики', category: '도시·복수', noteKo: 'бордю́ры → поре́брики' },

  // 5) 음식·축약명사: шаурма->шаверма, курица->кура, гречка->греча
  { rx: cyrPhraseRx('шаурма'), replacement: 'шаверма', moscowLabel: 'шаурма', spbLabel: 'шаверма', category: '음식', noteKo: '모스크바 шаурма́ → 피테르 шаве́рма' },
  { rx: cyrPhraseRx('шаурму'), replacement: 'шаверму', moscowLabel: 'шаурму', spbLabel: 'шаверму', category: '음식·대격', noteKo: 'шаурму́ → шаве́рму' },
  { rx: cyrPhraseRx('курица'), replacement: 'кура', moscowLabel: 'курица', spbLabel: 'кура', category: '음식·축약', noteKo: '피테르 여성 축약 일상어 ку́ра' },
  { rx: cyrPhraseRx('курицу'), replacement: 'куру', moscowLabel: 'курицу', spbLabel: 'куру', category: '음식·대격', noteKo: 'ку́рицу → ку́ру' },
  { rx: cyrPhraseRx('курицы'), replacement: 'куры', moscowLabel: 'курицы', spbLabel: 'куры', category: '음식·생격', noteKo: 'ку́рицы → ку́ры' },
  { rx: cyrPhraseRx('гречка'), replacement: 'греча', moscowLabel: 'гречка', spbLabel: 'греча', category: '음식·축약', noteKo: '피테르 여성 축약 일상어 гре́ча' },
  { rx: cyrPhraseRx('гречку'), replacement: 'гречу', moscowLabel: 'гречку', spbLabel: 'гречу', category: '음식·대격', noteKo: 'гре́чку → гре́чу' },

  // 6) 의류·생활·교통·문법 (бадлон, поварёшка, ластик, виадук, скучать по вас, кофе 남성)
  { rx: cyrPhraseRx('водолазка'), replacement: 'бадлон', moscowLabel: 'водолазка', spbLabel: 'бадлон', category: '의류', noteKo: '목폴라 티셔츠 = питерский бадло́н' },
  { rx: cyrPhraseRx('водолазку'), replacement: 'бадлон', moscowLabel: 'водолазку', spbLabel: 'бадлон', category: '의류·대격', noteKo: 'водола́зку → бадло́н' },
  { rx: cyrPhraseRx('половник'), replacement: 'поварёшка', moscowLabel: 'половник', spbLabel: 'поварёшка', category: '생활', noteKo: '국자 = поварёшка' },
  { rx: cyrPhraseRx('стёрка'), replacement: 'ластик', moscowLabel: 'стёрка', spbLabel: 'ластик', category: '생활', noteKo: '지우개 = ла́стик' },
  { rx: cyrPhraseRx('эстакада'), replacement: 'виадук', moscowLabel: 'эстакада', spbLabel: 'виадук', category: '도시', noteKo: '고가도로 = виаду́к' },
  { rx: cyrPhraseRx('прихожая'), replacement: 'передняя', moscowLabel: 'прихожая', spbLabel: 'передняя', category: '주거', noteKo: '집 안 현관홀 = пере́дняя' },
  { rx: cyrPhraseRx('чёрный\\s+ход'), replacement: 'чёрная лестница', moscowLabel: 'чёрный ход', spbLabel: 'чёрная лестница', category: '주거', noteKo: '뒷계단 = чёрная ле́стница' },
  { rx: cyrPhraseRx('скуча(ю|ет|ем|ют|ть)\\s+по\\s+вам'), replacement: 'скуча$1 по вас', moscowLabel: 'по вам', spbLabel: 'по вас', category: '보수 문법', noteKo: '피테르 정통 전치격 지배: скучать по вас!' },
  { rx: cyrPhraseRx('скуча(ю|ет|ем|ют|ть)\\s+по\\s+нам'), replacement: 'скуча$1 по нас', moscowLabel: 'по нам', spbLabel: 'по нас', category: '보수 문법', noteKo: '피테르 정통 전치격 지배: скучать по нас!' },
  { rx: cyrPhraseRx('чёрное\\s+кофе'), replacement: 'чёрный кофе', moscowLabel: 'чёрное кофе', spbLabel: 'чёрный кофе', category: '성 보수성', noteKo: '피테르 규범은 ко́фе를 엄격하게 남성명사로 유지!' },
  { rx: cyrPhraseRx('вкусное\\s+кофе'), replacement: 'вкусный кофе', moscowLabel: 'вкусное кофе', spbLabel: 'вкусный кофе', category: '성 보수성', noteKo: 'ко́фе 남성 일치: вкусный кофе' },
];

const SEYCHAS_RX = cyrPhraseRx('сейчас');
const OCHEN_RX = cyrPhraseRx('очень');

export function adaptMoscowToSpbLexicon(
  russianSentence: string,
  useArchaicLiteraryFlavor = false,
): { adaptedText: string; lexicalHits: SpbLexicalHit[] } {
  let out = russianSentence.trim();
  const lexicalHits: SpbLexicalHit[] = [];

  for (const rule of SPB_LEXICAL_INFLECTION_RULES) {
    rule.rx.lastIndex = 0;
    if (rule.rx.test(out)) {
      rule.rx.lastIndex = 0;
      out = out.replace(rule.rx, (match: string, p1?: string) => {
        const isCap =
          match.length > 0 &&
          match[0] === match[0].toUpperCase() &&
          match[0] !== match[0].toLowerCase();
        const expanded =
          typeof p1 === 'string'
            ? rule.replacement.replace(/\$1/g, p1)
            : rule.replacement;
        return isCap ? expanded[0].toUpperCase() + expanded.slice(1) : expanded;
      });
      lexicalHits.push({
        moscowForm: rule.moscowLabel,
        spbForm: rule.spbLabel,
        category: rule.category,
        noteKo: rule.noteKo,
      });
    }
  }

  // 고풍 문어체(선택 옵션) 활성화 시에만 нынче/весьма 전환 (기본 일상 피테르체는 Сейчас/очень 유지!)
  if (useArchaicLiteraryFlavor) {
    SEYCHAS_RX.lastIndex = 0;
    if (SEYCHAS_RX.test(out)) {
      SEYCHAS_RX.lastIndex = 0;
      out = out.replace(SEYCHAS_RX, (m) => (m[0] === 'С' ? 'Нынче' : 'нынче'));
      lexicalHits.push({
        moscowForm: 'сейчас',
        spbForm: 'нынче',
        category: '고풍 피테르체',
        noteKo: '고전 페테르부르크 문어 부사 ны́нче(요즘/지금)',
      });
    }
    OCHEN_RX.lastIndex = 0;
    if (OCHEN_RX.test(out)) {
      OCHEN_RX.lastIndex = 0;
      out = out.replace(OCHEN_RX, (m) => (m[0] === 'О' ? 'Весьма' : 'весьма'));
      lexicalHits.push({
        moscowForm: 'очень',
        spbForm: 'весьма',
        category: '고풍 피테르체',
        noteKo: '고전 페테르부르크 강조 부사 весьма́ (제1 강세전 에까니예 вьэсьма!)',
      });
    }
  }

  return { adaptedText: out, lexicalHits };
}
