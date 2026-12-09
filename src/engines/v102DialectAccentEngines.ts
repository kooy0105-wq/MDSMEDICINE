function preserveCase(source: string, target: string): string {
  if (!source || !target) return target;
  if (source === source.toUpperCase() && source !== source.toLowerCase()) {
    return target.toUpperCase();
  }
  if (source[0] === source[0].toUpperCase() && source[0] !== source[0].toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

function unicodeWordRegex(word: string): RegExp {
  return new RegExp(`(?<!\\p{L})${word}(?!\\p{L})`, 'giu');
}

export interface V102DialectPacket {
  displayText: string;
  edgeTtsInputText: string;
}

/**
 * 2-A. B02 핀란드 페래포흐욜라 사투리 (Peräpohjola / 라플란드·토르니오)
 * 핵심 3대 음운:
 * 1) 어중 h 보존 및 음위전환: saunaan→saunhan, metsään→methän, leipomoon→leipomhon
 * 2) d 탈락: todella→toella, meidän→meän, edessä→eessä, sydän→syän
 * 3) 이중모음 열림: tuoreet→tuareet, tuore→tuare
 */
export function buildPerapohjolaPacket(standardFinnish: string): V102DialectPacket {
  const trimmed = standardFinnish.trim();
  if (!trimmed || /[가-힣]/.test(trimmed)) {
    return { displayText: trimmed, edgeTtsInputText: trimmed };
  }
  let out = trimmed
    .replace(unicodeWordRegex('todella'), (m) => preserveCase(m, 'toella'))
    .replace(unicodeWordRegex('meidän'), (m) => preserveCase(m, 'meän'))
    .replace(unicodeWordRegex('edessä'), (m) => preserveCase(m, 'eessä'))
    .replace(unicodeWordRegex('sydän'), (m) => preserveCase(m, 'syän'))
    .replace(unicodeWordRegex('tuoreet'), (m) => preserveCase(m, 'tuareet'))
    .replace(unicodeWordRegex('tuore'), (m) => preserveCase(m, 'tuare'))
    .replace(unicodeWordRegex('tässä'), (m) => preserveCase(m, 'täsä'))
    .replace(unicodeWordRegex('leipomossa'), (m) => preserveCase(m, 'leipomosa'))
    .replace(unicodeWordRegex('leipomoon'), (m) => preserveCase(m, 'leipomhon'))
    .replace(unicodeWordRegex('saunaan'), (m) => preserveCase(m, 'saunhan'))
    .replace(unicodeWordRegex('metsään'), (m) => preserveCase(m, 'methän'))
    .replace(unicodeWordRegex('hyviltä'), (m) => preserveCase(m, 'hyvältä'))
    .replace(unicodeWordRegex('maistuvat'), (m) => preserveCase(m, 'maistuu'))
    .replace(unicodeWordRegex('sisäänkäynnin'), (m) => preserveCase(m, 'sisähäkäynnin'))
    // 페래포흐욜라(라플란드·토르니오) 자유입력 생산적 구어/음운 규칙
    .replace(unicodeWordRegex('minä'), (m) => preserveCase(m, 'mie'))
    .replace(unicodeWordRegex('sinä'), (m) => preserveCase(m, 'sie'))
    .replace(unicodeWordRegex('minun'), (m) => preserveCase(m, 'mun'))
    .replace(unicodeWordRegex('sinun'), (m) => preserveCase(m, 'sun'))
    .replace(unicodeWordRegex('tänään'), (m) => preserveCase(m, 'tänhän'))
    .replace(unicodeWordRegex('hyvää'), (m) => preserveCase(m, 'hyvvää'))
    .replace(unicodeWordRegex('paljon'), (m) => preserveCase(m, 'paljo'))
    .replace(unicodeWordRegex('kanssa'), (m) => preserveCase(m, 'kans'))
    .replace(unicodeWordRegex('nyt'), (m) => preserveCase(m, 'ny'))
    .replace(unicodeWordRegex('tehdä'), (m) => preserveCase(m, 'tehä'))
    .replace(unicodeWordRegex('nähdä'), (m) => preserveCase(m, 'nähä'))
    .replace(unicodeWordRegex('veden'), (m) => preserveCase(m, 'veen'))
    .replace(unicodeWordRegex('uuden'), (m) => preserveCase(m, 'uuen'))
    .replace(unicodeWordRegex('pieni'), (m) => preserveCase(m, 'piäni'))
    .replace(unicodeWordRegex('vielä'), (m) => preserveCase(m, 'viälä'))
    .replace(unicodeWordRegex('hieno'), (m) => preserveCase(m, 'hiäno'))
    .replace(unicodeWordRegex('nuori'), (m) => preserveCase(m, 'nuari'))
    .replace(unicodeWordRegex('juon'), (m) => preserveCase(m, 'juan'))
    .replace(unicodeWordRegex('menee'), (m) => preserveCase(m, 'menhee'))
    .replace(unicodeWordRegex('tulee'), (m) => preserveCase(m, 'tulhee'))
    .replace(unicodeWordRegex('sanoo'), (m) => preserveCase(m, 'sanhoo'))
    .replace(unicodeWordRegex('missä'), (m) => preserveCase(m, 'misä'))
    .replace(unicodeWordRegex('täällä'), (m) => preserveCase(m, 'täälä'))
    .replace(unicodeWordRegex('siellä'), (m) => preserveCase(m, 'siälä'));

  // 생산적 페래포흐욜라 격어미 음운: 내격(-ssa/-ssä → -sa/-sä) & 입격(-aan/-ään/-oon/-öön → -han/-hän/-hon/-hön)
  out = out
    .replace(/([a-zäö]{3,})ss([aä])(?![a-zäö])/gi, '$1s$2')
    .replace(/([a-zäö]{2,}[bcdfghjklmnpqrstvwxz])([aäoö])\2n(?![a-zäö])/gi, '$1h$2n');

  return { displayText: out, edgeTtsInputText: out };
}

/**
 * 2-B. B04 폴란드 비엘코폴스카 사투리 (포즈난 · Gwara wielkopolska)
 * 핵심: 포즈난 고유 어휘(tej, ino, pyry, fest, chlyb, wszytko, tera),
 *       포즈난식 앞말 붙임("Tej, ...") 및 절제 억양(0.97x)
 */
export function buildWielkopolskaPacket(
  standardPolish: string,
  addSentenceTej = true,
): V102DialectPacket {
  const trimmed = standardPolish.trim();
  if (!trimmed || /[가-힣]/.test(trimmed)) {
    return { displayText: trimmed, edgeTtsInputText: trimmed };
  }
  let transformed = trimmed
    .replace(unicodeWordRegex('teraz'), (m) => preserveCase(m, 'tera'))
    .replace(unicodeWordRegex('bardzo'), (m) => preserveCase(m, 'fest'))
    .replace(unicodeWordRegex('wszystko'), (m) => preserveCase(m, 'wszytko'))
    .replace(unicodeWordRegex('tylko'), (m) => preserveCase(m, 'ino'))
    .replace(unicodeWordRegex('ziemniaki'), (m) => preserveCase(m, 'pyry'))
    .replace(unicodeWordRegex('chleb'), (m) => preserveCase(m, 'chlyb'))
    .replace(unicodeWordRegex('ciepły'), (m) => preserveCase(m, 'cieplutki'))
    .replace(unicodeWordRegex('świeże'), (m) => preserveCase(m, 'świeżutkie'))
    .replace(unicodeWordRegex('dzisiaj'), (m) => preserveCase(m, 'dzisiej'))
    .replace(unicodeWordRegex('tutaj'), (m) => preserveCase(m, 'tukej'))
    .replace(unicodeWordRegex('szybko'), (m) => preserveCase(m, 'gibko'))
    .replace(unicodeWordRegex('pieniądze'), (m) => preserveCase(m, 'bejmy'))
    .replace(unicodeWordRegex('buty'), (m) => preserveCase(m, 'laczki'));

  const wordCount = transformed.split(/\s+/).filter(Boolean).length;
  if (addSentenceTej && wordCount >= 2 && !/^tej[,\s]/i.test(transformed)) {
    const first = transformed[0];
    if (first && first === first.toUpperCase() && first !== first.toLowerCase()) {
      transformed = first.toLowerCase() + transformed.slice(1);
    }
    transformed = `Tej, ${transformed}`;
  }

  return { displayText: transformed, edgeTtsInputText: transformed };
}

/**
 * 2-C. B09 독일 북독일 저지 방언 (Plattdeutsch / Niederdeutsch)
 * 핵심: Moin, jüst nu, wat, dat, ik, Broot, bannig good, Bäckeree + sp/st 비구개음화 P2G
 */
export function buildPlattdeutschPacket(standardGerman: string): V102DialectPacket {
  const trimmed = standardGerman.trim();
  if (!trimmed || /[가-힣]/.test(trimmed)) {
    return { displayText: trimmed, edgeTtsInputText: trimmed };
  }
  const displayText = trimmed
    .replace(/\bGerade\s+jetzt\b/gi, 'Moin, jüst nu')
    .replace(/\bsehr\s+gut\b/gi, (m) => preserveCase(m, 'bannig good'))
    .replace(unicodeWordRegex('was'), (m) => preserveCase(m, 'wat'))
    .replace(unicodeWordRegex('das'), (m) => preserveCase(m, 'dat'))
    .replace(unicodeWordRegex('ich'), (m) => preserveCase(m, 'ik'))
    .replace(unicodeWordRegex('Brot'), (m) => preserveCase(m, 'Broot'))
    .replace(unicodeWordRegex('Bäckerei'), (m) => preserveCase(m, 'Bäckeree'))
    // 북독일 저지독일어(Plattdeutsch) 제2자음추이 역변환 및 고빈도 일상 어휘
    .replace(unicodeWordRegex('und'), (m) => preserveCase(m, 'un'))
    .replace(unicodeWordRegex('nicht'), (m) => preserveCase(m, 'nich'))
    .replace(unicodeWordRegex('ist'), (m) => preserveCase(m, 'is'))
    .replace(unicodeWordRegex('sind'), (m) => preserveCase(m, 'sünd'))
    .replace(unicodeWordRegex('wir'), (m) => preserveCase(m, 'wi'))
    .replace(unicodeWordRegex('auf'), (m) => preserveCase(m, 'op'))
    .replace(unicodeWordRegex('aus'), (m) => preserveCase(m, 'ut'))
    .replace(unicodeWordRegex('zu'), (m) => preserveCase(m, 'to'))
    .replace(unicodeWordRegex('für'), (m) => preserveCase(m, 'för'))
    .replace(unicodeWordRegex('von'), (m) => preserveCase(m, 'vun'))
    .replace(unicodeWordRegex('über'), (m) => preserveCase(m, 'över'))
    .replace(unicodeWordRegex('heute'), (m) => preserveCase(m, 'hüüt'))
    .replace(unicodeWordRegex('jetzt'), (m) => preserveCase(m, 'nu'))
    .replace(unicodeWordRegex('immer'), (m) => preserveCase(m, 'jümmers'))
    .replace(unicodeWordRegex('sehr'), (m) => preserveCase(m, 'bannig'))
    .replace(unicodeWordRegex('gut'), (m) => preserveCase(m, 'good'))
    .replace(unicodeWordRegex('klein'), (m) => preserveCase(m, 'lütt'))
    .replace(unicodeWordRegex('groß'), (m) => preserveCase(m, 'groot'))
    .replace(unicodeWordRegex('schön'), (m) => preserveCase(m, 'smuck'))
    .replace(unicodeWordRegex('heiß'), (m) => preserveCase(m, 'heet'))
    .replace(unicodeWordRegex('kalt'), (m) => preserveCase(m, 'koolt'))
    .replace(unicodeWordRegex('auch'), (m) => preserveCase(m, 'ook'))
    .replace(unicodeWordRegex('alles'), (m) => preserveCase(m, 'allens'))
    .replace(unicodeWordRegex('Wasser'), (m) => preserveCase(m, 'Water'))
    .replace(unicodeWordRegex('Zeit'), (m) => preserveCase(m, 'Tiet'))
    .replace(unicodeWordRegex('Tag'), (m) => preserveCase(m, 'Dag'))
    .replace(unicodeWordRegex('Haus'), (m) => preserveCase(m, 'Huus'))
    .replace(unicodeWordRegex('Straße'), (m) => preserveCase(m, 'Straat'))
    .replace(unicodeWordRegex('Freund'), (m) => preserveCase(m, 'Fründ'))
    .replace(unicodeWordRegex('Kaffee'), (m) => preserveCase(m, 'Koffee'))
    .replace(unicodeWordRegex('Buch'), (m) => preserveCase(m, 'Book'))
    .replace(unicodeWordRegex('Menschen'), (m) => preserveCase(m, 'Lüüd'))
    .replace(unicodeWordRegex('Leute'), (m) => preserveCase(m, 'Lüüd'))
    .replace(unicodeWordRegex('machen'), (m) => preserveCase(m, 'maken'))
    .replace(unicodeWordRegex('macht'), (m) => preserveCase(m, 'maakt'))
    .replace(unicodeWordRegex('trinken'), (m) => preserveCase(m, 'drinken'))
    .replace(unicodeWordRegex('trinke'), (m) => preserveCase(m, 'drink'))
    .replace(unicodeWordRegex('essen'), (m) => preserveCase(m, 'eten'))
    .replace(unicodeWordRegex('gehen'), (m) => preserveCase(m, 'gahn'))
    .replace(unicodeWordRegex('geht'), (m) => preserveCase(m, 'geiht'))
    .replace(unicodeWordRegex('sprechen'), (m) => preserveCase(m, 'snacken'))
    .replace(unicodeWordRegex('haben'), (m) => preserveCase(m, 'hebben'))
    .replace(unicodeWordRegex('habe'), (m) => preserveCase(m, 'heff'))
    .replace(unicodeWordRegex('hat'), (m) => preserveCase(m, 'hett'));

  // sp/st 비구개음화 근사 유도 + 'un' 영문 약어("U-N") 오독 방지용 'unn' 치환 (Edge TTS 전송 전용, UI 표기는 un 유지)
  const edgeTtsInputText = displayText
    .replace(/\bSt/g, 'S-t')
    .replace(/\bSp/g, 'S-p')
    .replace(/\bun\b/g, 'unn')
    .replace(/\bUn\b/g, 'Unn');

  return { displayText, edgeTtsInputText };
}

/**
 * 2-D. B12 아랍 알제리 방언 (날카롭게 · Sharp Darja)
 * 핵심: 알제리 다르자 어휘 + 문두·접속부 미세 스타카토 휴지 + 경량 Web Audio 고역 EQ(2.8kHz +2.5dB)
 */
export function buildAlgerianSharpPacket(algerianText: string): V102DialectPacket {
  const displayText = algerianText.trim();
  const edgeTtsInputText = displayText.replace(/،\s*/g, '، ');
  return { displayText, edgeTtsInputText };
}

/**
 * 2-E. B13 미국 뉴욕 사투리 (NYC Non-rhotic & aw-raising P2G)
 * UI displayText는 표준 영어(또는 뉴욕 구어) 표기 유지,
 * Edge TTS(en-US-GuyNeural) 전송 시에만 뉴욕 특유의 Non-rhotic & aw-raising 음가 유도
 */
export function buildNewYorkEnglishPacket(usEnglish: string): V102DialectPacket {
  const displayText = usEnglish.trim();
  let edgeTtsInputText = displayText;
  if (!/\bRight now,\s*listen,/i.test(edgeTtsInputText)) {
    edgeTtsInputText = edgeTtsInputText.replace(/\bRight now\b/gi, 'Right now, listen,');
  }
  edgeTtsInputText = edgeTtsInputText
    .replace(/\bwarm\b/gi, (m) => preserveCase(m, 'wawm'))
    .replace(/\bcoffee\b/gi, (m) => preserveCase(m, 'cawfee'))
    .replace(/\bwater\b/gi, (m) => preserveCase(m, 'wawduh'))
    .replace(/\btalk\b/gi, (m) => preserveCase(m, 'tawk'))
    .replace(/\bwalk\b/gi, (m) => preserveCase(m, 'wawk'))
    .replace(/\bfor\b/gi, (m) => preserveCase(m, 'faw'))
    .replace(/\bmore\b/gi, (m) => preserveCase(m, 'maw'))
    .replace(/\bbakery\b/gi, (m) => preserveCase(m, 'baykuhree'))
    .replace(/\breally\s+good\b/gi, 'real good, unbelievable');

  return { displayText, edgeTtsInputText };
}

/**
 * 2-F. B21 콜롬비아 스페인어 (콜롬비아식 강화 · Bogotá / Paisa)
 * 핵심: ahorita mismo, vea, pan calentico, buñuelos, deliciosísimos, re bacanos, 어말 -s 선명 보존
 */
export function buildColombianEnhancedPacket(spanishText: string): V102DialectPacket {
  let out = spanishText.trim();
  if (!out || /[가-힣]/.test(out)) {
    return { displayText: out, edgeTtsInputText: out };
  }
  if (!/\bAhorita mismo,\s*vea,/i.test(out)) {
    out = out.replace(/\bAhora mismo\b/gi, 'Ahorita mismo, vea,');
  }
  out = out
    .replace(/\bpan\s+caliente\b/gi, (m) => preserveCase(m, 'pan calentico'))
    .replace(/\bcafé\s+caliente\b/gi, (m) => preserveCase(m, 'tintico calentico'))
    .replace(/\blas\s+rosquillas\b/gi, (m) => preserveCase(m, 'los buñuelos'))
    .replace(unicodeWordRegex('rosquillas'), (m) => preserveCase(m, 'buñuelos'))
    .replace(unicodeWordRegex('donuts'), (m) => preserveCase(m, 'buñuelos'))
    .replace(/\brecién\s+hechas\b/gi, 'recién hechos')
    .replace(/\bestán\s+buenísimas\b/gi, 'están deliciosísimos')
    .replace(unicodeWordRegex('buenísimas'), (m) => preserveCase(m, 'deliciosísimos'))
    .replace(/\bmuy\s+buenos\b/gi, (m) => preserveCase(m, 're bacanos'))
    .replace(/\bmuy\s+bueno\b/gi, (m) => preserveCase(m, 're bacano'))
    .replace(/\bmuy\s+buena\b/gi, (m) => preserveCase(m, 're bacana'))
    .replace(/\bmuy\s+bien\b/gi, (m) => preserveCase(m, 'súper bien'))
    .replace(/\bmuy\s+rico\b/gi, (m) => preserveCase(m, 'deliciosísimo'))
    .replace(/\bmuy\s+rica\b/gi, (m) => preserveCase(m, 'deliciosísima'))
    // 콜롬비아 자유입력 일상 축소사·구어 변이
    .replace(unicodeWordRegex('ahora'), (m) => preserveCase(m, 'ahorita'))
    .replace(unicodeWordRegex('caliente'), (m) => preserveCase(m, 'calentico'))
    .replace(unicodeWordRegex('cercana'), (m) => preserveCase(m, 'cerquita'))
    .replace(unicodeWordRegex('cercano'), (m) => preserveCase(m, 'cerquita'))
    .replace(unicodeWordRegex('cerca'), (m) => preserveCase(m, 'cerquita'))
    .replace(unicodeWordRegex('amigo'), (m) => preserveCase(m, 'parcero'))
    .replace(unicodeWordRegex('amigos'), (m) => preserveCase(m, 'parceros'))
    .replace(unicodeWordRegex('café'), (m) => preserveCase(m, 'tintico'))
    .replace(unicodeWordRegex('dinero'), (m) => preserveCase(m, 'plata'))
    .replace(unicodeWordRegex('autobús'), (m) => preserveCase(m, 'buseta'))
    .replace(unicodeWordRegex('coche'), (m) => preserveCase(m, 'carro'))
    .replace(unicodeWordRegex('excelente'), (m) => preserveCase(m, 'chévere'))
    .replace(unicodeWordRegex('genial'), (m) => preserveCase(m, 'bacano'))
    .replace(unicodeWordRegex('rápido'), (m) => preserveCase(m, 'rapidito'))
    .replace(unicodeWordRegex('momento'), (m) => preserveCase(m, 'momentico'))
    .replace(unicodeWordRegex('pequeño'), (m) => preserveCase(m, 'pequeñito'))
    .replace(unicodeWordRegex('pequeña'), (m) => preserveCase(m, 'pequeñita'));

  return { displayText: out, edgeTtsInputText: out };
}

/**
 * 2-G. B22 아르헨티나 스페인어 (아르헨티나식 강화 · Rioplatense Voseo/Che)
 * 핵심: Che, vos/sos/tenés/podés/querés, facturas, re ricas, bárbaras, sheísmo [ʃ] IPA
 */
export function buildArgentineEnhancedPacket(spanishText: string): V102DialectPacket {
  let out = spanishText.trim();
  if (!out || /[가-힣]/.test(out)) {
    return { displayText: out, edgeTtsInputText: out };
  }
  if (!/^Che,\s+/i.test(out)) {
    out = out.replace(/\bAhora mismo\b/gi, 'Che, ahora mismo');
  }
  out = out
    .replace(unicodeWordRegex('tú'), (m) => preserveCase(m, 'vos'))
    .replace(unicodeWordRegex('eres'), (m) => preserveCase(m, 'sos'))
    .replace(unicodeWordRegex('tienes'), (m) => preserveCase(m, 'tenés'))
    .replace(unicodeWordRegex('puedes'), (m) => preserveCase(m, 'podés'))
    .replace(unicodeWordRegex('quieres'), (m) => preserveCase(m, 'querés'))
    .replace(unicodeWordRegex('sabes'), (m) => preserveCase(m, 'sabés'))
    .replace(unicodeWordRegex('vienes'), (m) => preserveCase(m, 'venís'))
    .replace(unicodeWordRegex('dices'), (m) => preserveCase(m, 'decís'))
    .replace(unicodeWordRegex('haces'), (m) => preserveCase(m, 'hacés'))
    .replace(unicodeWordRegex('comes'), (m) => preserveCase(m, 'comés'))
    .replace(unicodeWordRegex('bebes'), (m) => preserveCase(m, 'tomás'))
    .replace(unicodeWordRegex('vives'), (m) => preserveCase(m, 'vivís'))
    .replace(unicodeWordRegex('hablas'), (m) => preserveCase(m, 'hablás'))
    .replace(unicodeWordRegex('contigo'), (m) => preserveCase(m, 'con vos'))
    .replace(unicodeWordRegex('rosquillas'), (m) => preserveCase(m, 'facturas'))
    .replace(unicodeWordRegex('donuts'), (m) => preserveCase(m, 'facturas'))
    .replace(/\bmuy\s+ricos\b/gi, (m) => preserveCase(m, 're ricos'))
    .replace(/\bmuy\s+rico\b/gi, (m) => preserveCase(m, 're rico'))
    .replace(/\bmuy\s+rica\b/gi, (m) => preserveCase(m, 're rica'))
    .replace(/\bmuy\s+bueno\b/gi, (m) => preserveCase(m, 're bueno, bárbaro'))
    .replace(/\bmuy\s+buena\b/gi, (m) => preserveCase(m, 're buena, bárbara'))
    .replace(/\bmuy\s+bien\b/gi, (m) => preserveCase(m, 're bien'))
    .replace(unicodeWordRegex('buenísimas'), (m) => preserveCase(m, 're ricas, bárbaras'))
    .replace(unicodeWordRegex('riquísimas'), (m) => preserveCase(m, 're ricas, bárbaras'))
    .replace(unicodeWordRegex('aquí'), (m) => preserveCase(m, 'acá'))
    .replace(unicodeWordRegex('allí'), (m) => preserveCase(m, 'allá'))
    .replace(unicodeWordRegex('autobús'), (m) => preserveCase(m, 'colectivo'))
    .replace(unicodeWordRegex('coche'), (m) => preserveCase(m, 'auto'))
    .replace(unicodeWordRegex('dinero'), (m) => preserveCase(m, 'guita'))
    .replace(unicodeWordRegex('trabajo'), (m) => preserveCase(m, 'laburo'))
    .replace(unicodeWordRegex('trabajar'), (m) => preserveCase(m, 'laburar'))
    .replace(unicodeWordRegex('genial'), (m) => preserveCase(m, 'bárbaro'))
    .replace(unicodeWordRegex('excelente'), (m) => preserveCase(m, 'bárbaro'))
    .replace(unicodeWordRegex('acera'), (m) => preserveCase(m, 'vereda'))
    .replace(unicodeWordRegex('pequeño'), (m) => preserveCase(m, 'chiquito'))
    .replace(unicodeWordRegex('pequeña'), (m) => preserveCase(m, 'chiquita'));

  // 리오플라텐세 구어 감탄사 Che 보강 (이미 Che로 시작하지 않고 스페인어 문장일 때)
  if (out.split(/\s+/).filter(Boolean).length >= 2 && !/^che[,\s!]/i.test(out)) {
    if (out.startsWith('¿') || out.startsWith('¡')) {
      out = `Che, ${out}`;
    } else {
      const first = out[0];
      const lowered =
        first && first === first.toUpperCase() && first !== first.toLowerCase()
          ? first.toLowerCase() + out.slice(1)
          : out;
      out = `Che, ${lowered}`;
    }
  }

  return { displayText: out, edgeTtsInputText: out };
}
