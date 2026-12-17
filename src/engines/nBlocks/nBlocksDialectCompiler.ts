import nRules from './n_blocks_dialect_p2g_rules_v103.json';
import {
  applySafeFinalEnDrop,
  applySafeNorthHollandSvarabhakti,
  sanitizeDroppedEnOpenVowelTtsToken,
  sanitizeN38LimburgTtsText,
  sanitizePolysyllabicSvarabhaktiTts,
} from '../dutch/dutchDialectCompiler';

export type NDialectId =
  | 'n37_nl_std'
  | 'n38_nl_limburg'
  | 'n39_nl_nholland'
  | 'n40_sv_dalarna'
  | 'n41_no_nord'
  | 'n42_fi_savo'
  | 'n43_ru_pomor'
  | 'n44_et_q3'
  | 'n45_ch_valais'
  | 'n46_el_koine'
  | 'n47_he_biblical'
  | 'n48_lv_riga_female'
  | 'n49_lt_crown';

export interface NDialectCompileResult {
  dialectDisplayText: string;
  ttsText: string;
  appliedRulesCount: number;
}

function preserveCase(orig: string, next: string): string {
  if (!orig || !next) return next;
  const isCap = orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase();
  return isCap ? next[0].toUpperCase() + next.slice(1) : next;
}

function applyLexicalMap(text: string, map: Record<string, string>): { out: string; hits: number } {
  let hits = 0;
  const out = text.replace(/[\p{L}]+/gu, (word) => {
    const low = word.toLowerCase();
    if (low in map) {
      hits++;
      return preserveCase(word, map[low]);
    }
    return word;
  });
  return { out, hits };
}

/**
 * N38: 네덜란드 림뷔르흐 방언 (고지대 성조 + sj 구개음화 + aa→ao + 전역 TTS 버그 차단)
 */
function compileN38Limburg(text: string): NDialectCompileResult {
  const lex = applyLexicalMap(text, nRules.dialects.n38_nl_limburg.lexicalMap);
  let out = lex.out;
  let hits = lex.hits;

  // 어두 st/sp/sl/sm/sn -> sjt/sjp/sjl/sjm/sjn (림뷔르흐 특징)
  out = out.replace(/\b(s)([tplmn])/gi, (_m, s, c) => {
    hits++;
    return `${s}j${c}`;
  });
  // [버그 수정 3] 어말 -en 탈락 시 개음절 장모음 이중 표기 복원 (smaken→smaake, sjmaken→sjmaake)
  out = out.replace(/[\p{L}]+/gu, (word) => {
    const dropped = applySafeFinalEnDrop(word);
    if (dropped.applied) {
      hits++;
      return dropped.result;
    }
    return word;
  });
  // [버그 수정 1] Display는 방언 표기 유지, TTS Speech는 약어 철자 낭독(E-C-H) 및 good 오독 전역 차단
  const ttsText = sanitizeN38LimburgTtsText(out).replace(/,\s*/g, ', ');
  return { dialectDisplayText: out, ttsText, appliedRulesCount: hits };
}

/**
 * N39: 네덜란드 북홀란드 방언 (sch→sk, 단음절 삽입모음 제한, 장모음 보호 어말 -en 탈락)
 */
function compileN39NorthHolland(text: string): NDialectCompileResult {
  const lex = applyLexicalMap(text, nRules.dialects.n39_nl_nholland.lexicalMap);
  let out = lex.out;
  let hits = lex.hits;

  // sch -> sk (북홀란드·자안담 핵심 음운)
  out = out.replace(/\bsch/gi, (m) => {
    hits++;
    return m[0] === 'S' ? 'Sk' : 'sk';
  });
  // [버그 수정 2 & 3] 단음절 어말 자음군에만 안전 삽입모음 + 개음절 장모음 보호 어말 -en 탈락
  out = out.replace(/[\p{L}]+/gu, (word) => {
    let cur = word;
    const svara = applySafeNorthHollandSvarabhakti(cur);
    if (svara.applied) {
      cur = svara.result;
      hits++;
    }
    const dropped = applySafeFinalEnDrop(cur);
    if (dropped.applied) {
      cur = dropped.result;
      hits++;
    }
    return cur;
  });
  const ttsText = sanitizePolysyllabicSvarabhaktiTts(out).replace(/[\p{L}]+/gu, (word) =>
    sanitizeDroppedEnOpenVowelTtsToken(word),
  );
  return { dialectDisplayText: out, ttsText, appliedRulesCount: hits };
}

/**
 * N40: 스웨덴어 달라르나 방언 (이중모음화 + 따뜻한 북유럽 숲 억양)
 */
function compileN40Dalarna(text: string): NDialectCompileResult {
  const lex = applyLexicalMap(text, nRules.dialects.n40_sv_dalarna.lexicalMap);
  let out = lex.out;
  let hits = lex.hits;

  // 어말 -er/-ar 약화 및 모음 개방감
  out = out.replace(/(\p{L}{3,})ar\b/giu, (m, stem) => {
    hits++;
    return `${stem}er`;
  });
  return { dialectDisplayText: out, ttsText: out, appliedRulesCount: hits };
}

/**
 * N41: 북부 노르웨이어 (Nordnorsk: æ/ikkje/ka + 구개음화 nn→nj, ll→lj)
 */
function compileN41NordNorsk(text: string): NDialectCompileResult {
  const lex = applyLexicalMap(text, nRules.dialects.n41_no_nord.lexicalMap);
  let out = lex.out;
  let hits = lex.hits;

  // 어두 hv- -> k- (북부 노르웨이 핵심)
  out = out.replace(/\bhv/gi, (m) => {
    hits++;
    return m[0] === 'H' ? 'K' : 'k';
  });
  return { dialectDisplayText: out, ttsText: out, appliedRulesCount: hits };
}

/**
 * N42: 핀란드 사보 방언 (Savolaismurteet: 장모음 이중모음화 aa→oa, ää→eä + 삽입모음)
 */
function compileN42Savo(text: string): NDialectCompileResult {
  const lex = applyLexicalMap(text, nRules.dialects.n42_fi_savo.lexicalMap);
  let out = lex.out;
  let hits = lex.hits;

  // 사보 방언 핵심: aa -> oa, ää -> eä, uo -> ua, yö -> yä
  out = out
    .replace(/aa/g, () => { hits++; return 'oa'; })
    .replace(/ää/g, () => { hits++; return 'eä'; })
    .replace(/uo/g, () => { hits++; return 'ua'; })
    .replace(/yö/g, () => { hits++; return 'yä'; });

  // 사보 삽입모음(Svarabhakti): lm -> lim/lym, lk -> lak
  out = out
    .replace(/([aou])lk/g, (m, v) => { hits++; return `${v}l${v}k`; })
    .replace(/([äöy])lm/g, (m, v) => { hits++; return `${v}l${v}m`; });

  return { dialectDisplayText: out, ttsText: out, appliedRulesCount: hits };
}

/**
 * N43: 러시아 북부 포모르 방언 (백해 빙하수 · 완전 오카니예 Оканье + 초카니예 ч→ц)
 * ※ G09(B07) SPb 사투리와 100% 독립 격리!
 */
function compileN43Pomor(text: string): NDialectCompileResult {
  const lex = applyLexicalMap(text, nRules.dialects.n43_ru_pomor.lexicalMap);
  let out = lex.out;
  let hits = lex.hits;

  // 포모르 북부 초카니예(Цоканье): 어두/모음 앞 ч -> ц (일부 보존 예외 제외)
  out = out.replace(/\bч([аоуэие])/gi, (m, v) => {
    hits++;
    return (m[0] === 'Ч' ? 'Ц' : 'ц') + v;
  });

  // TTS에서 오카니예(비강세 о -> [o] 유지) 유도를 위해 장문 내 о-절 명료 호흡 부여
  const ttsText = out.replace(/,\s*/g, '. ');
  return { dialectDisplayText: out, ttsText, appliedRulesCount: hits };
}

/**
 * N44: 에스토니아어 (발트해 3단계 장단음 Q3 절단기)
 */
function compileN44Estonian(text: string): NDialectCompileResult {
  // 에스토니아어 고유 Q3 장모음/장자음 리듬 보존을 위해 구두점 호흡을 또렷하게 정리
  const clean = text.replace(/\s+/g, ' ').trim();
  const ttsText = clean.replace(/,\s*/g, ', ');
  return { dialectDisplayText: clean, ttsText, appliedRulesCount: 1 };
}

/**
 * N45: 스위스 발리스 독일어 (Walliserdeutsch: k→ch, st/sp→scht/schp, 어말 고어모음 -u)
 */
function compileN45Valais(text: string): NDialectCompileResult {
  const lex = applyLexicalMap(text, nRules.dialects.n45_ch_valais.lexicalMap);
  let out = lex.out;
  let hits = lex.hits;

  // 발리스 고산 독일어 핵심: 모든 st -> scht, sp -> schp
  out = out
    .replace(/st/gi, (m) => { hits++; return m[0] === 'S' ? 'Scht' : 'scht'; })
    .replace(/sp/gi, (m) => { hits++; return m[0] === 'S' ? 'Schp' : 'schp'; });

  // 어두 k + 모음 -> ch (Chind, chalt 등)
  out = out.replace(/\bk([aeiouäöü])/gi, (m, v) => {
    hits++;
    return (m[0] === 'K' ? 'Ch' : 'ch') + v;
  });

  return { dialectDisplayText: out, ttsText: out, appliedRulesCount: hits };
}

/**
 * N46(코이네 그리스어), N47(성서 히브리어), N48(라트비아 ♀), N49(리투아니아 👑)
 * 고전·성역 정음 호흡 컴파일러
 */
function compileClassicalSanctuary(text: string, id: NDialectId): NDialectCompileResult {
  const clean = text.replace(/\s+/g, ' ').trim();
  // 성경 원전(N46/N47)과 49왕관(N49)은 절 단위로 엄숙하게 끊어 읽도록 호흡 정돈
  const ttsText =
    id === 'n46_el_koine' || id === 'n47_he_biblical' || id === 'n49_lt_crown'
      ? clean.replace(/;\s*/g, '. ').replace(/,\s*/g, ', ')
      : clean;
  return { dialectDisplayText: clean, ttsText, appliedRulesCount: 1 };
}

/**
 * [통합 진입점] 신규 N37~N49 블록 전용 사투리·고전어 P2G 컴파일러
 */
export function compileNBlockDialect(
  nDialectId: NDialectId,
  baseTranslatedText: string
): NDialectCompileResult {
  const src = (baseTranslatedText || '').trim();
  if (!src) return { dialectDisplayText: '', ttsText: '', appliedRulesCount: 0 };

  switch (nDialectId) {
    case 'n37_nl_std':
      return { dialectDisplayText: src, ttsText: src, appliedRulesCount: 0 };
    case 'n38_nl_limburg':
      return compileN38Limburg(src);
    case 'n39_nl_nholland':
      return compileN39NorthHolland(src);
    case 'n40_sv_dalarna':
      return compileN40Dalarna(src);
    case 'n41_no_nord':
      return compileN41NordNorsk(src);
    case 'n42_fi_savo':
      return compileN42Savo(src);
    case 'n43_ru_pomor':
      return compileN43Pomor(src);
    case 'n44_et_q3':
      return compileN44Estonian(src);
    case 'n45_ch_valais':
      return compileN45Valais(src);
    case 'n46_el_koine':
    case 'n47_he_biblical':
    case 'n48_lv_riga_female':
    case 'n49_lt_crown':
      return compileClassicalSanctuary(src, nDialectId);
    default:
      return { dialectDisplayText: src, ttsText: src, appliedRulesCount: 0 };
  }
}
