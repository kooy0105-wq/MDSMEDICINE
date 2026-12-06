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
  const out = trimmed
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
    .replace(unicodeWordRegex('sisäänkäynnin'), (m) => preserveCase(m, 'sisähäkäynnin'));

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
    .replace(unicodeWordRegex('świeże'), (m) => preserveCase(m, 'świeżutkie'));

  const wordCount = transformed.split(/\s+/).filter(Boolean).length;
  if (addSentenceTej && wordCount >= 3 && !/^tej[,\s]/i.test(transformed)) {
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
    .replace(unicodeWordRegex('was'), (m) => preserveCase(m, 'wat'))
    .replace(unicodeWordRegex('das'), (m) => preserveCase(m, 'dat'))
    .replace(unicodeWordRegex('ich'), (m) => preserveCase(m, 'ik'))
    .replace(unicodeWordRegex('Brot'), (m) => preserveCase(m, 'Broot'))
    .replace(/\bsehr\s+gut\b/gi, (m) => preserveCase(m, 'bannig good'))
    .replace(unicodeWordRegex('Bäckerei'), (m) => preserveCase(m, 'Bäckeree'));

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
    .replace(/\blas\s+rosquillas\b/gi, (m) => preserveCase(m, 'los buñuelos'))
    .replace(unicodeWordRegex('rosquillas'), (m) => preserveCase(m, 'buñuelos'))
    .replace(unicodeWordRegex('donuts'), (m) => preserveCase(m, 'buñuelos'))
    .replace(/\brecién\s+hechas\b/gi, 'recién hechos')
    .replace(/\bestán\s+buenísimas\b/gi, 'están deliciosísimos')
    .replace(unicodeWordRegex('buenísimas'), (m) => preserveCase(m, 'deliciosísimos'))
    .replace(/\bmuy\s+buenos\b/gi, (m) => preserveCase(m, 're bacanos'));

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
    .replace(unicodeWordRegex('rosquillas'), (m) => preserveCase(m, 'facturas'))
    .replace(unicodeWordRegex('donuts'), (m) => preserveCase(m, 'facturas'))
    .replace(/\bmuy\s+ricos\b/gi, (m) => preserveCase(m, 're ricos'))
    .replace(unicodeWordRegex('buenísimas'), (m) => preserveCase(m, 're ricas, bárbaras'))
    .replace(unicodeWordRegex('riquísimas'), (m) => preserveCase(m, 're ricas, bárbaras'));

  return { displayText: out, edgeTtsInputText: out };
}
