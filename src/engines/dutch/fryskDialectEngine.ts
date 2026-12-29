// MDSMEDICINE · 쥐룡기어 V1.05 — 🇳🇱 서프리슬란트어(Frysk · West Frisian) Display↔Speech 6대 발음 치환 엔진
// - Primary: nl-NL-MaartenNeural (♂, 0.95x) / Secondary: nl-NL-FennaNeural (♀), preservesPitch=true
// - Display: 정통 서프리슬란트어(fy) 정자체(â, ê, é, î, ô, û, ú, sk-, tsj-, wr-) 100% 보존
// - Speech: Edge TTS nl-NL 원어민 발음 6대 치환 + 이중/삼중모음 보정 + 선택 치경 r 묵음 + 영어 오독 방화벽(\bsee\b→zee)

export const FRYSK_PRIMARY_VOICE = 'nl-NL-MaartenNeural';
export const FRYSK_SECONDARY_VOICE = 'nl-NL-FennaNeural';
export const FRYSK_DEFAULT_RATE = 0.95;
export const FRYSK_PRESERVES_PITCH = true;
export const FRYSK_CACHE_PREFIX = 'v105_fy_frysk_nl_v1::';

export interface FryskSpeechOptions {
  diacritics6: boolean;
  steelClusters?: boolean;
  triphthongs: boolean;
  silentRBeforeAlveolar: boolean;
}

export const DEFAULT_FRYSK_SPEECH_OPTIONS: FryskSpeechOptions = {
  diacritics6: true,
  steelClusters: true,
  triphthongs: true,
  silentRBeforeAlveolar: false,
};

/**
 * [V1.05] 🇳🇱 서프리슬란트어(Frysk) -> Edge TTS nl-NL 원어민 발음 최적화 치환 엔진
 * 1) 삼중모음·이중모음 보정: iuw→iew, oai→ooi, oa/uo→oo
 * 2) 분음부호 6대 핵심 치환: â/ô→oo, ê→èè, é→ee, î/ii→ie, û→oe, ú/ü→uu
 * 3) 치경 자음(t, d, n, l, s, z) 앞 r 묵음화 (선택 토글)
 * 4) 영어식 오독 방화벽: \bsee\b → zee
 */
export function convertFryskToNlSpeech(
  fryskText: string,
  options: FryskSpeechOptions = DEFAULT_FRYSK_SPEECH_OPTIONS,
): string {
  if (!fryskText) return '';
  let s = fryskText;

  // 1) 삼중모음 및 상승/하강 이중모음 보정
  if (options.triphthongs) {
    s = s
      .replace(/iuw/gi, (m) => (m[0] === 'I' ? 'Iew' : 'iew'))
      .replace(/oai/gi, (m) => (m[0] === 'O' ? 'Ooi' : 'ooi'))
      .replace(/oa/gi, (m) => (m[0] === 'O' ? 'Oo' : 'oo'))
      .replace(/uo/gi, (m) => (m[0] === 'U' ? 'Oo' : 'oo'));
  }

  // 2) 분음 부호 6대 핵심 치환 (â/ô->oo, ê->èè, é->ee, î/ii->ie, û->oe, ú/ü->uu)
  if (options.diacritics6) {
    s = s
      .replace(/[âô]/g, 'oo')
      .replace(/[ÂÔ]/g, 'Oo')
      .replace(/ê/g, 'èè')
      .replace(/Ê/g, 'Èè')
      .replace(/é/g, 'ee')
      .replace(/É/g, 'Ee')
      .replace(/î|ii/g, 'ie')
      .replace(/Î|Ii|II/g, 'Ie')
      .replace(/û/g, 'oe')
      .replace(/Û/g, 'Oe')
      .replace(/[úü]/g, 'uu')
      .replace(/[ÚÜ]/g, 'Uu');
  }

  // 3) 선택 옵션: 치경 자음(t, d, n, l, s, z) 앞 r 묵음화 (원어민 매끄러움 강화)
  if (options.silentRBeforeAlveolar) {
    s = s.replace(/([aeiouyè])r([tdnlsz])/gi, '$1$2');
  }

  // 4) 영어식 오독 방화벽 ('see' -> 'zee')
  s = s.replace(/\bsee\b/gi, (m) => (m[0] === 'S' ? 'Zee' : 'zee'));

  return s;
}

export interface FryskWordAnalysis {
  original: string;
  displayWord: string;
  speechWord: string;
  changed: boolean;
  ttsAdjusted: boolean;
  hasSteelCluster: boolean;
  ruleTags: string[];
  coachTip: string;
}

export function analyzeFryskWordForCoach(
  tok: string,
  options: FryskSpeechOptions,
): FryskWordAnalysis {
  const tags: string[] = [];
  const low = tok.toLowerCase();
  const hasSteelCluster = /\b(?:sk|tsj|wr)/i.test(low) || /tsj/i.test(low);

  if (options.triphthongs && /(?:iuw|oai|oa|uo)/i.test(low)) {
    tags.push('이중·삼중모음보정');
  }
  if (options.diacritics6 && /[âôêéîûúü]|ii/i.test(low)) {
    tags.push('분음부호6대치환');
  }
  if (options.steelClusters && hasSteelCluster) {
    tags.push('강철자음군(sk·tsj)');
  }
  if (options.silentRBeforeAlveolar && /[aeiouyè]r[tdnlsz]/i.test(low)) {
    tags.push('치경r묵음');
  }

  const speechWord = convertFryskToNlSpeech(tok, options);
  const ttsAdjusted = speechWord !== tok;
  if (/\bsee\b/i.test(tok) || (/\bsé\b/i.test(tok) && /\bzee\b/i.test(speechWord))) {
    tags.push('영어오독방화벽(see→zee)');
  }

  const coachTip =
    tags.includes('영어오독방화벽(see→zee)')
      ? `서프리슬란트어 바다 '${tok}'가 영어 [siː]로 오독되지 않도록 nl-NL TTS에서 '${speechWord}'로 안전 치환합니다.`
      : tags.includes('분음부호6대치환')
        ? `정통 Frysk 표기 '${tok}'를 유지하고, nl-NL 발음 최적화(â/ô→oo · ê→èè · î/ii→ie · û→oe · ú→uu)로 '${speechWord}'로 발화합니다.`
        : tags.includes('강철자음군(sk·tsj)')
          ? `바덴해 서프리슬란트어 특유의 강철 자음군(sk- [sk] / tsj- [tɕ] / wr- [vr])이 포함된 핵심 어휘 '${tok}'입니다. 네덜란드어 sch-[sx]와 달리 단단하고 명쾌하게 발음합니다.`
          : tags.includes('이중·삼중모음보정')
            ? `서프리슬란트어 고유 이중·삼중모음(iuw→iew, oai→ooi, oa/uo→oo)을 nl-NL 음성 '${speechWord}'로 매끄럽게 변환했습니다.`
            : tags.includes('치경r묵음')
              ? `치경 자음(t/d/n/l/s/z) 앞 r 묵음화 규칙이 반영되어 '${tok}' → '${speechWord}'로 현지인처럼 유려하게 발화합니다.`
              : `정통 서프리슬란트어(Frysk) 원형을 유지하며 Maarten/Fenna 0.95x 바덴해 억양으로 발화합니다.`;

  return {
    original: tok,
    displayWord: tok,
    speechWord,
    changed: ttsAdjusted || (Boolean(options.steelClusters) && hasSteelCluster),
    ttsAdjusted,
    hasSteelCluster,
    ruleTags: tags,
    coachTip,
  };
}
