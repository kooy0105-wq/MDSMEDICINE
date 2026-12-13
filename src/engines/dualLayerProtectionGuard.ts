// 제2보호층 (Layer 2): 전 탭(7개 탭)·전 블록(25블록) 렌더링 직전 무결성 감사 & 자동 복구 가드
// 1) '내용어' / '단어' / '표현' 등 성의 없는 품사 라벨 전면 추방 → 형태소/어미/위치 기반 정밀 품사 교정
// 2) 인접 캡슐 중복 뜻풀이 복사 현상(예: eating·miso 둘 다 '먹는다') 즉시 탐지 및 개별 단어로 분리 교정
// 3) B16(산스크리트)·B18(라틴) 자유번역 비문 정제
// 4) 전 블록 문자계 이중 보호(비한국어 한글 누출 차단, B05 슬로바키아 문자 차단, B24 우즈벡 키릴 강제, B10~B12 아랍 단모음 강제)

import { enrichArabicTashkeel } from './arabicTashkeelEnricher';
import {
  getCachedBatchTokenGloss,
  isSelfEchoRow2,
} from './batchTokenGlossApi';
import {
  cleanWordForGlossLookup,
  getCachedSingleWordGloss,
  getSourceLangCodeForBlock,
  lookupInstantWordGloss,
  stripArabicDiacriticsForLookup,
} from './batchTokenGlossEngine';
import {
  lookupEnKoDictionaryCore,
  lookupReversoContextGloss,
} from './multiSourceGlossEngine';
import { uzbekLatinToCyrillicDisplay } from './uzbekCyrillicP2gEngine';
import { STRICT_FORBIDDEN_ROW2_REGEX } from './v102GrammarLexiconPatch';
import { assertPurePolishGoralUi } from './goral/podhaleGoralCompiler';

export type GuardPosRoleId =
  | 'SUBJ'
  | 'VERB'
  | 'OBJ'
  | 'ADJ'
  | 'ADV'
  | 'PREP'
  | 'CONJ'
  | 'PRON'
  | 'NUM'
  | 'DET'
  | 'NEG'
  | 'AUX'
  | 'JOSA'
  | 'EOMI'
  | 'FILLER';

export interface ProtectedCapsule {
  id: string;
  row1RoleId: GuardPosRoleId;
  row1Label: string;
  row2Gloss: string;
  row3Surface: string;
  conceptKey: string;
}

// ── 보호 1: 금지 리터럴 및 성의 없는 라벨 전면 차단 ────────────────────────────
const GENERIC_ROLE_LABELS = new Set([
  '내용어',
  '단어',
  '표현',
  '기타',
  'unknown',
  '명사 표현',
  '의미 구절',
  '기본 구절',
  '',
]);

/**
 * 형태소·조사·어미·관사·전치사·위치 기반 정밀 품사 추론
 * 절대 '내용어', '단어', '표현'을 반환하지 않습니다.
 */
export function inferDetailedRoleLabel(
  surface: string,
  langHint: 'ko' | 'en' | 'target',
  tokenIndex: number,
  totalTokens: number,
  blockId?: string,
): { roleId: GuardPosRoleId; roleLabel: string } {
  const clean = cleanWordForGlossLookup(surface).toLowerCase();
  const strippedAr = stripArabicDiacriticsForLookup(clean);

  // 1) 내장 다국어 단어 사전 최우선
  const hit = lookupInstantWordGloss(surface, blockId ?? langHint);
  if (hit) {
    return { roleId: hit.roleId, roleLabel: hit.roleLabel };
  }

  // 2) 한국어 부사 · 관형형(형용사/동사) · 조사 · 어미 정밀 판별
  if (langHint === 'ko') {
    if (
      /^(가장|제일|매우|정말|진짜|자주|항상|언제나|아주|너무|더|덜|꼭|늘|종종|가끔|훨씬|무척|참|꽤)$/.test(
        clean,
      )
    ) {
      return { roleId: 'ADV', roleLabel: '부사' };
    }
    if (
      /^(맛있는|맛없는|좋은|나쁜|큰|작은|따뜻한|차가운|뜨거운|신선한|즐거운|아름다운|새로운|오래된|유명한|특별한|소중한|행복한|건강한|멋진|예쁜|귀여운|빠른|느린|높은|낮은|많은|적은|깊은|넓은|맑은|어두운|밝은|먹는|마시는|가는|오는|하는|보는|듣는|읽는|쓰는|사는|있는|없는|되는|주는|받는|만드는|찾는|잡는|좋아하는|사랑하는|즐기는)$/.test(
        clean,
      ) ||
      (/(?:있는|없는|하는|되는|스러운|다운|로운|적인|시는|치는|지는|기는|리는|미는|비는|피는|히는|티는|키는|우는|이는|으는)$/.test(
        clean,
      ) &&
        clean.length >= 2)
    ) {
      return { roleId: 'ADJ', roleLabel: '관형형(형용사/동사)' };
    }
    if (/(은|는|이|가|께서)$/.test(clean) && clean.length >= 2) {
      return { roleId: 'SUBJ', roleLabel: '주어(명사+조사)' };
    }
    if (/(을|를)$/.test(clean) && clean.length >= 2) {
      return { roleId: 'OBJ', roleLabel: '목적어(명사+조사)' };
    }
    if (/(에|에서|에게|한테|으로|로|까지|부터|처럼|보다)$/.test(clean) && clean.length >= 2) {
      return { roleId: 'JOSA', roleLabel: '부사격(처소/방향)' };
    }
    if (/(와|과|하고|그리고|하지만|그러나|그래서)$/.test(clean)) {
      return { roleId: 'CONJ', roleLabel: '접속어' };
    }
    if (/(까요|습니까|나요|가요|는지|ㄹ까)$/.test(clean)) {
      return { roleId: 'EOMI', roleLabel: '의문종결' };
    }
    if (/(다|요|니다|세요|어요|아요|군요|네요)$/.test(clean)) {
      return { roleId: 'VERB', roleLabel: '서술·종결어미' };
    }
    if (/(고|며|면서|지만|어서|아서|도록|려고)$/.test(clean) && clean.length >= 2) {
      return { roleId: 'EOMI', roleLabel: '연결어미' };
    }
    if (/(히|게|리|겨)$/.test(clean) && clean.length >= 2) {
      return { roleId: 'ADV', roleLabel: '양태부사' };
    }
    if (/(운|던|할|될|인|한|된|진|쁜)$/.test(clean) && clean.length >= 2) {
      return { roleId: 'ADJ', roleLabel: '관형형(형용사/동사)' };
    }
    if (/^\d/.test(clean)) {
      return { roleId: 'NUM', roleLabel: '수사' };
    }
    return {
      roleId: tokenIndex === 0 ? 'SUBJ' : 'OBJ',
      roleLabel: tokenIndex === 0 ? '주어 명사구' : '체언(명사)',
    };
  }

  // 3) 아랍어 형태소 추론 (B10~B12, N05~N06)
  if (
    blockId === 'B10' ||
    blockId === 'B11' ||
    blockId === 'B12' ||
    blockId === 'N05' ||
    blockId === 'N06' ||
    /[\u0600-\u06FF]/.test(clean)
  ) {
    if (/^(في|على|من|إلى|الى|عن|مع|ل|ب)$/.test(strippedAr)) {
      return { roleId: 'PREP', roleLabel: '전치사' };
    }
    if (/^(و|أو|لكن|ثم|ف)$/.test(strippedAr)) {
      return { roleId: 'CONJ', roleLabel: '접속사' };
    }
    if (/^(لا|ما|لم|لن|ليس)$/.test(strippedAr)) {
      return { roleId: 'NEG', roleLabel: '부정어' };
    }
    if (/^ال/.test(strippedAr)) {
      return {
        roleId: tokenIndex === 0 ? 'SUBJ' : 'OBJ',
        roleLabel: tokenIndex === 0 ? '정관사+주격명사' : '정관사+목적명사',
      };
    }
    if (/^ب/.test(strippedAr) && strippedAr.length >= 4) {
      return { roleId: 'PREP', roleLabel: '전치사+명사구' };
    }
    if (/^[يتنأ]/.test(strippedAr) && strippedAr.length >= 4) {
      return { roleId: 'VERB', roleLabel: '현재동사' };
    }
    return {
      roleId: tokenIndex === 0 ? 'SUBJ' : 'OBJ',
      roleLabel: tokenIndex === 0 ? '주어 명사구' : '목적·보어 명사',
    };
  }

  // 4) 산스크리트(B16)·벵골어(B17) 형태소 추론
  if (blockId === 'B16' || /[\u0900-\u097F]/.test(clean)) {
    if (/(ः|ाः)$/.test(clean)) return { roleId: 'SUBJ', roleLabel: '주격명사' };
    if (/(म्|ं)$/.test(clean)) return { roleId: 'OBJ', roleLabel: '대격명사' };
    if (/(ति|न्ति|ते|न्ते|सि|थ|मि|मः)$/.test(clean)) return { roleId: 'VERB', roleLabel: '서술동사' };
    return {
      roleId: tokenIndex === 0 ? 'SUBJ' : 'OBJ',
      roleLabel: tokenIndex === 0 ? '주어 명사구' : '목적·보어 명사',
    };
  }
  if (blockId === 'B17' || /[\u0980-\u09FF]/.test(clean)) {
    if (/(রা|েরা)$/.test(clean)) return { roleId: 'SUBJ', roleLabel: '복수주격명사' };
    if (/(তে|য়ে)$/.test(clean)) return { roleId: 'VERB', roleLabel: '부정사/처격어' };
    if (/(ে|েন|ি|ো)$/.test(clean) && tokenIndex === totalTokens - 1) {
      return { roleId: 'VERB', roleLabel: '서술동사' };
    }
    return {
      roleId: tokenIndex === 0 ? 'SUBJ' : 'OBJ',
      roleLabel: tokenIndex === 0 ? '주어 명사구' : '목적·보어 명사',
    };
  }
  // 4-b) 티베트어(N07) · 태국어(N08) · 크메르어(N09)
  if (blockId === 'N07' || /[\u0F00-\u0FFF]/.test(clean)) {
    if (/(འདུག|རེད|ཡོད|ཡིན|བྱེད|སོང)[།་]?$/.test(clean)) {
      return { roleId: 'VERB', roleLabel: '서술동사/계사' };
    }
    if (/(ལ|ནས|ཀྱི|གི|གྱི|འི|ཡི)[།་]?$/.test(clean) && clean.length <= 4) {
      return { roleId: 'PREP', roleLabel: '격조사' };
    }
    if (/(ཞིམ་པོ|ཡག་པོ|ཚ་པོ|ཆེན་པོ)/.test(clean)) {
      return { roleId: 'ADJ', roleLabel: '형용사' };
    }
    return {
      roleId: tokenIndex === 0 ? 'SUBJ' : tokenIndex === totalTokens - 1 ? 'VERB' : 'OBJ',
      roleLabel: tokenIndex === 0 ? '주어 명사구' : tokenIndex === totalTokens - 1 ? '서술동사' : '핵심 명사',
    };
  }
  if (blockId === 'N08' || /[\u0E00-\u0E7F]/.test(clean)) {
    if (/^(มาก|ตอนนี้|วันนี้|จริงๆ|แล้ว)$/.test(clean)) return { roleId: 'ADV', roleLabel: '부사' };
    if (/^(อร่อย|ร้อน|ดี|ใหม่|หอม|สวย)$/.test(clean)) return { roleId: 'ADJ', roleLabel: '형용사' };
    if (/^(และ|แต่|หรือ|เพราะ)$/.test(clean)) return { roleId: 'CONJ', roleLabel: '접속사' };
    if (/^(ที่|ใน|จาก|กับ|ของ)$/.test(clean)) return { roleId: 'PREP', roleLabel: '전치사' };
    return {
      roleId: tokenIndex === 0 ? 'SUBJ' : 'OBJ',
      roleLabel: tokenIndex === 0 ? '주어 명사구' : '핵심 명사',
    };
  }
  if (blockId === 'N09' || /[\u1780-\u17FF]/.test(clean)) {
    if (/^(ណាស់|ឥឡូវនេះ|ថ្ងៃនេះ)$/.test(clean)) return { roleId: 'ADV', roleLabel: '부사' };
    if (/^(ឆ្ងាញ់|ក្តៅ|ល្អ|ថ្មី)$/.test(clean)) return { roleId: 'ADJ', roleLabel: '형용사' };
    if (/^(និង|ប៉ុន្តែ|ឬ)$/.test(clean)) return { roleId: 'CONJ', roleLabel: '접속사' };
    return {
      roleId: tokenIndex === 0 ? 'SUBJ' : 'OBJ',
      roleLabel: tokenIndex === 0 ? '주어 명사구' : '핵심 명사',
    };
  }
  // 4-c) 터키어(N10) · 타지키스탄어(N11)
  if (blockId === 'N10') {
    if (/^(ve|ama|fakat|veya|çünkü)$/i.test(clean)) return { roleId: 'CONJ', roleLabel: '접속사' };
    if (/^(çok|şimdi|bugün|gerçekten|daha|en)$/i.test(clean)) return { roleId: 'ADV', roleLabel: '부사' };
    if (/^(bir|bu|şu|o)$/i.test(clean)) return { roleId: 'DET', roleLabel: '관사/지시사' };
    if (/(yor|yorlar|dır|dir|dur|dür|tır|tir|mak|mek)$/i.test(clean) && clean.length >= 4) {
      return { roleId: 'VERB', roleLabel: '서술동사' };
    }
    if (/(lı|li|lu|lü|sız|siz|güzel|sıcak|taze|lezzetli)$/i.test(clean)) {
      return { roleId: 'ADJ', roleLabel: '형용사' };
    }
  }
  if (blockId === 'N11') {
    if (/^(ва|аммо|лекин|ё|ки)$/.test(clean)) return { roleId: 'CONJ', roleLabel: '접속사' };
    if (/^(дар|ба|аз|бо|барои)$/.test(clean)) return { roleId: 'PREP', roleLabel: '전치사' };
    if (/^(хеле|ҳоло|имрӯз|бениҳоят)$/.test(clean)) return { roleId: 'ADV', roleLabel: '부사' };
    if (/^(аст|ҳаст|мешавад|мекунад|мехӯрад|дорад)$/.test(clean) || /ад$|анд$/.test(clean)) {
      return { roleId: 'VERB', roleLabel: '서술동사' };
    }
    if (/^(болаззат|гарм|тару|тоза|хуб|зебо)$/.test(clean)) return { roleId: 'ADJ', roleLabel: '형용사' };
  }

  // 5) 영어·유럽어·슬라브어·튀르크어 형태소 및 문장 위치 기반 추론
  if (/^(les|los|las|os|as|die|these|those)$/i.test(clean)) {
    return { roleId: 'DET', roleLabel: '정관사(복수)' };
  }
  if (/^(the|a|an|el|la|le|der|das|den|dem|des|ein|eine|einen|un|une|una|um|uma|du|de la)$/i.test(clean)) {
    return { roleId: 'DET', roleLabel: '관사' };
  }
  if (/^(in|on|at|to|for|with|from|by|of|de|del|en|w|v|na|do|od|z|za|в|на|ф|с|к|о|из|у|для|a)$/i.test(clean)) {
    return { roleId: 'PREP', roleLabel: '전치사' };
  }
  if (/^(and|or|but|yet|so|et|y|i|und|un|ja|va|мен|и|а|но|бірақ|лекин|sed|que)$/i.test(clean)) {
    return { roleId: 'CONJ', roleLabel: '접속사' };
  }
  if (/^(not|no|never|nie|не|nicht|pas|não|нет|жоқ|йўқ)$/i.test(clean)) {
    return { roleId: 'NEG', roleLabel: '부정어' };
  }
  if (/^\d/.test(clean)) {
    return { roleId: 'NUM', roleLabel: '수사' };
  }
  if (/ing$/.test(clean) && clean.length >= 5) {
    return { roleId: 'VERB', roleLabel: '동명사/분사' };
  }
  if (/(ly|ment|mente|lich|llään|llaan|тер|nter)$/i.test(clean) && clean.length >= 4) {
    return { roleId: 'ADV', roleLabel: '양태부사' };
  }
  if (
    /(ть|ться|ти|ać|eć|ić|yć|ować|er|ir|ar|re|en|ta|tä|moq|ят|ют|ит|ет|ают|ят|nt|unt|ant|ent|văt|vät|vat|ді|ды|ти|ди|дилар|ділер)$/i.test(
      clean,
    ) &&
    clean.length >= 4
  ) {
    return { roleId: 'VERB', roleLabel: '서술동사' };
  }
  if (
    /(ый|ая|ое|ые|ий|ny|na|ne|wy|wa|we|isch|ig|ful|less|ous|ive|able|ible|ic|al|ese|ian)$/i.test(clean) &&
    clean.length >= 4
  ) {
    return { roleId: 'ADJ', roleLabel: '형용사' };
  }
  if (tokenIndex === 0) {
    return { roleId: 'SUBJ', roleLabel: '주어 명사구' };
  }
  if (tokenIndex === totalTokens - 1) {
    return { roleId: 'OBJ', roleLabel: '목적·보어 명사' };
  }
  return { roleId: 'OBJ', roleLabel: '핵심 명사' };
}

// ── 보호 2: 캡슐 리스트 이중 보호 감사기 (중복 오매칭 제거 + '내용어' 완전 소거) ──
export function applyDualLayerCapsuleGuard<T extends ProtectedCapsule>(
  capsules: T[],
  langHint: 'ko' | 'en' | 'target',
  blockId?: string,
): T[] {
  const total = capsules.length;
  const sourceLang =
    langHint === 'ko'
      ? 'ko'
      : langHint === 'en'
        ? 'en'
        : getSourceLangCodeForBlock(blockId ?? 'auto');
  const targetLang: 'ko' | 'en' | 'zh-CN' =
    langHint === 'ko'
      ? 'zh-CN'
      : langHint === 'en' || blockId === 'B13' || blockId === 'B14' || blockId === 'B15'
        ? 'ko'
        : 'en';

  const result: T[] = [];

  for (let idx = 0; idx < total; idx++) {
    const cap = capsules[idx];
    let roleId = cap.row1RoleId;
    let roleLabel = (cap.row1Label || '').trim();
    let gloss = (cap.row2Gloss || '').trim();
    let conceptKey = cap.conceptKey;
    const surface = (cap.row3Surface || '').trim();
    const cleanKey = cleanWordForGlossLookup(surface).toLowerCase();

    const instantHit = lookupInstantWordGloss(surface, blockId ?? langHint);

    // 1) Row 1이 '내용어' / '단어' / '표현' / 비어 있으면 정밀 품사 라벨로 즉시 교정
    if (GENERIC_ROLE_LABELS.has(roleLabel)) {
      const inferred = inferDetailedRoleLabel(surface, langHint, idx, total, blockId);
      roleId = inferred.roleId;
      roleLabel = inferred.roleLabel;
    }

    // 내장 사전 conceptKey 보강 (교차 하이라이트 정밀도 극대화)
    if (!conceptKey && instantHit?.conceptKey) {
      conceptKey = instantHit.conceptKey;
    }

    // 2) Row 2 금지 리터럴 + Self-Echo(자가복사) + 인접 캡슐 동일 뜻풀이 복사 차단
    const tierIdForGuard: 'TOP_EN' | 'MID_KO' | 'BOT_TARGET' =
      langHint === 'ko' ? 'MID_KO' : langHint === 'en' ? 'TOP_EN' : 'BOT_TARGET';
    const prevCap = idx > 0 ? result[idx - 1] : null;
    const prevCleanKey = prevCap
      ? cleanWordForGlossLookup(prevCap.row3Surface).toLowerCase()
      : '';
    const isDuplicateNeighbor =
      Boolean(prevCap) &&
      gloss.length > 0 &&
      gloss === prevCap!.row2Gloss.trim() &&
      cleanKey !== prevCleanKey;
    const isSelfEcho = isSelfEchoRow2(tierIdForGuard, blockId ?? '', gloss, surface);

    if (STRICT_FORBIDDEN_ROW2_REGEX.test(gloss) || isDuplicateNeighbor || isSelfEcho) {
      const multiSourceDictHit =
        targetLang === 'ko'
          ? lookupEnKoDictionaryCore(surface)
          : targetLang === 'en'
            ? lookupReversoContextGloss(surface, sourceLang)
            : null;
      const batchCached = getCachedBatchTokenGloss(surface, sourceLang, targetLang);
      const cached = batchCached ?? getCachedSingleWordGloss(surface, sourceLang, targetLang);
      if (multiSourceDictHit && (!isDuplicateNeighbor || multiSourceDictHit !== prevCap?.row2Gloss.trim())) {
        gloss = multiSourceDictHit;
      } else if (instantHit) {
        const instVal =
          targetLang === 'ko'
            ? instantHit.ko
            : targetLang === 'zh-CN'
              ? instantHit.zh
              : instantHit.en;
        if (instVal && (!isDuplicateNeighbor || instVal !== prevCap?.row2Gloss.trim())) {
          gloss = instVal;
        }
      } else if (cached && (!isDuplicateNeighbor || cached !== prevCap?.row2Gloss.trim())) {
        gloss = cached;
      } else if (STRICT_FORBIDDEN_ROW2_REGEX.test(gloss) || isDuplicateNeighbor) {
        gloss = cleanWordForGlossLookup(surface) || surface;
      }
    }

    result.push({
      ...cap,
      row1RoleId: roleId,
      row1Label: roleLabel,
      row2Gloss: gloss,
      conceptKey,
    });
  }

  return result;
}

// ── 보호 3: B16(산스크리트) · B18(라틴) 자유번역 비문 정제기 ──────────────────
export function sanitizeClassicalFreeTranslation(
  blockId: string,
  rawTranslated: string,
): string {
  let text = (rawTranslated || '').trim();
  if (!text) return text;

  if (blockId === 'B16') {
    // Google GTX 산스크리트 비문·오탈자 보정 + 칸나다 문자 역유입 차단
    text = text
      .replace(/जापानीयासाः/g, 'जापानीयाः')
      .replace(/खादितुं\s+आनन्दं\s+लभन्ते/g, 'भोजनम् अत्यन्तं रोचते')
      .replace(/[\u0C80-\u0CFF]+/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  if (blockId === 'B18') {
    // Google GTX 라틴어 자유번역 비문 보정
    text = text
      .replace(/\bMiso Japonica homines comedere gaudent\.?/gi, 'Iaponici miso libenter edunt.')
      .replace(/\bJaponica homines\b/gi, 'Iaponici')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  return text;
}

// ── 보호 4: 전 블록(B01~B25) 문자계 이중 보호 가드 ───────────────────────────
const HANGUL_RE = /[가-힣]/;
const ARABIC_LETTER_RE = /[\u0621-\u064A]/;
const ARABIC_TASHKEEL_RE = /[\u064B-\u0652]/;
const SLOVAK_LEAK_RE = /[ťďňšžčřľĺŕäô]/i;
const LATIN_LETTER_RE = /[A-Za-z]/;
const CYRILLIC_LETTER_RE = /[\u0400-\u04FF]/;

function stripSlovakCharsToPolishDisplay(text: string): string {
  return text
    .replace(/ť/g, 'ć')
    .replace(/Ť/g, 'Ć')
    .replace(/ď/g, 'dź')
    .replace(/Ď/g, 'Dź')
    .replace(/ň/g, 'ń')
    .replace(/Ň/g, 'Ń')
    .replace(/š/g, 'sz')
    .replace(/Š/g, 'Sz')
    .replace(/ž/g, 'ż')
    .replace(/Ž/g, 'Ż')
    .replace(/č/g, 'cz')
    .replace(/Č/g, 'Cz')
    .replace(/ř/g, 'rz')
    .replace(/Ř/g, 'Rz')
    .replace(/ľ/g, 'l')
    .replace(/Ľ/g, 'L')
    .replace(/ĺ/g, 'l')
    .replace(/ŕ/g, 'r')
    .replace(/ô/g, 'ó')
    .replace(/Ô/g, 'Ó')
    .replace(/ä/g, 'a');
}

/**
 * 25개 블록의 UI displayText가 각 언어의 정통 문자계 규격을 100% 준수하는지 렌더링 직전 이중 검증·복구
 */
export function guardBlockScriptIntegrity(
  blockId: string,
  displayText: string,
  fallbackEnglish?: string,
): string {
  let out = sanitizeClassicalFreeTranslation(blockId, displayText);

  // 1) 비한국어 블록에 한글([가-힣])이 잔존하면 안전하게 영어 피벗으로 복구 (단, 빈칸 "" 금지)
  if (HANGUL_RE.test(out)) {
    const cleanFallback = (fallbackEnglish || '').trim();
    if (cleanFallback && !HANGUL_RE.test(cleanFallback)) {
      out = cleanFallback;
    } else if (!out.includes('번역 중')) {
      const stripped = out.replace(/[가-힣]+/g, '').replace(/\s{2,}/g, ' ').trim();
      out = stripped || out;
    }
  }

  // 2) B05(포드할레 구랄 방언): UI 표기에 슬로바키아 문자(ť, ď, ň, ľ, š, ž, ô, ä, ŕ, ĺ 등) 0% 철칙 복구
  if (blockId === 'B05') {
    out = assertPurePolishGoralUi(
      SLOVAK_LEAK_RE.test(out) ? stripSlovakCharsToPolishDisplay(out) : out,
    );
  }

  // 3) B10~B12(아랍어 3종): 아랍 문자가 있는데 단모음(Tashkeel)이 빠졌으면 즉시 자동 보강
  if (
    (blockId === 'B10' || blockId === 'B11' || blockId === 'B12') &&
    ARABIC_LETTER_RE.test(out) &&
    !ARABIC_TASHKEEL_RE.test(out)
  ) {
    const dialect = blockId === 'B11' ? 'moroccan' : blockId === 'B12' ? 'algerian' : 'msa';
    out = enrichArabicTashkeel(out, dialect);
  }

  // 4) B24(우즈벡어): UI에 라틴 문자가 새고 키릴이 없으면 즉시 우즈벡 키릴(Ўзбек тили)로 복구
  if (blockId === 'B24' && LATIN_LETTER_RE.test(out) && !CYRILLIC_LETTER_RE.test(out)) {
    out = uzbekLatinToCyrillicDisplay(out);
  }

  return out;
}
