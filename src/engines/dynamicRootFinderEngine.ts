// Dynamic Etymology Root Finder Engine for all 25 translated blocks (Presets + Free Input)

import { getBlockSpec, type MultilingualSentenceBundle, type RenderedBlockPacket } from '../engine/mdsSpecs';
import { buildThreeTierGrammarViz } from '../engine/grammarEngine';
import { BLOCK_ETYMOLOGY_DB } from '../data/vocabEtymologyDb';

export interface DynamicRootResult {
  surface: string;
  normalized: string;
  meaningLabel: string;
  rootFamily: string;     // Origin language family badge (e.g. "라틴어 직계", "셈어 3자음 어근")
  rootForm: string;       // Root form (e.g. "Lat. pānis", "PGmc *hlaibaz", "Pers. nān")
  originHex: string;      // Pastel badge background (forced #1A1D24 dark ink)
  cognateLinks: string[]; // Cognate links across the 25 blocks
  explanation: string;
}

export function stripArabicDiacritics(input: string): string {
  return input.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
}

function cleanSurfaceToken(raw: string): string {
  return raw
    .replace(/[\u2066-\u2069]/g, '')
    .replace(/^[\s.,!?;:()"'،؟।॥—–-]+|[\s.,!?;:()"'،؟।॥—–-]+$/g, '')
    .trim();
}

export const MULTILINGUAL_ROOT_PATTERNS: Array<{
  pattern: RegExp;
  rootFamily: string;
  rootForm: string;
  originHex: string;
  cognateLinks: string[];
  explanation: string;
}> = [
  {
    pattern: /^(panis|pain|pan|pão|panadería|padaria)$/i,
    rootFamily: '라틴어 직계',
    rootForm: 'Lat. pānis (빵)',
    originHex: '#F4C2C2',
    cognateLinks: ['B18 panis', 'B19 pain', 'B20/21/22 pan', 'B23 pão'],
    explanation: '고전 라틴어 pānis에서 로망스어 전역으로 분화된 핵심 빵 어근',
  },
  {
    pattern: /^(leipä|leipää|leipomossa|leipomosa|chleb|chlyb|хлеб)$/i,
    rootFamily: '원시 게르만 → 슬라브·우랄 차용',
    rootForm: 'PGmc *hlaibaz',
    originHex: '#D4F0C7',
    cognateLinks: ['B01/02 leipä', 'B03 chleb', 'B04/05 chlyb', 'EN loaf'],
    explanation: '원시 게르만어 *hlaibaz가 발트핀어군과 슬라브어군 양쪽으로 전파된 고대 차용 어근',
  },
  {
    pattern: /^(bread|brot|broot)$/i,
    rootFamily: '고유 서게르만어',
    rootForm: 'PGmc *braudą',
    originHex: '#C9E4CA',
    cognateLinks: ['B08 Brot', 'B09 Broot', 'B13/14/15 bread'],
    explanation: '발효된 빵을 뜻하는 원시 게르만어 *braudą에서 영어·독일어·저지독일어로 직계 분화',
  },
  {
    pattern: /^(bakery|baked|bäckerei|bäckeree)$/i,
    rootFamily: '고유 게르만 어근',
    rootForm: 'PGmc *bakaną (굽다)',
    originHex: '#D4F0C7',
    cognateLinks: ['B08 Bäckerei', 'B09 Bäckeree', 'B13/14/15 bakery'],
    explanation: '게르만 동사 어근 *bakaną(굽다)에서 파생된 제빵·빵집 핵심 어휘',
  },
  {
    pattern: /^(нон|нан|новвойхонадаги|наубайханадағы)$/i,
    rootFamily: '페르시아어 → 튀르크 차용',
    rootForm: 'Pers. نان (nān)',
    originHex: '#FDE4CF',
    cognateLinks: ['B24 нон', 'B25 нан', 'B24 новвойхона'],
    explanation: '페르시아어 نان(빵)이 실크로드를 통해 우즈벡·카자흐 등 중앙아시아 전역에 정착',
  },
  {
    pattern: /^(الخبز|خبز|المخبزة|المخبز)$/i,
    rootFamily: '셈어 3자음 어근',
    rootForm: 'Sem. خ-ب-ز (굽다)',
    originHex: '#FFE5B4',
    cognateLinks: ['B10 الخُبْزُ / المَخْبَزِ', 'B11/12 الْخُبْزُ'],
    explanation: '아랍어 3자음 어근 خ-ب-ز(굽다)에서 명사(빵)와 장소형(빵집)이 파생',
  },
  {
    pattern: /^(طازج|الطازج|তাজা)$/i,
    rootFamily: '페르시아어 → 아랍·벵골 동원',
    rootForm: 'Pers. تازه (tāza)',
    originHex: '#FFF0C2',
    cognateLinks: ['B10 الطّازَجُ', 'B17 তাজা'],
    explanation: '페르시아어 تازه(신선한)가 서쪽 아랍어와 동쪽 벵골어로 동시에 퍼진 초광역 어근',
  },
  {
    pattern: /^(calidus|chaud|caliente|calentico|calentito|quentinho)$/i,
    rootFamily: '라틴어 직계',
    rootForm: 'Lat. calidus / calēns',
    originHex: '#F4C2C2',
    cognateLinks: ['B18 calidus', 'B19 chaud', 'B20 caliente', 'B21 calentico', 'B22 calentito', 'B23 quentinho'],
    explanation: '라틴어 calidus(따뜻한)가 로망스 6개 블록에서 음운·지소사 변화를 거쳐 분화',
  },
  {
    pattern: /^(warm|warme|warmes|গরম)$/i,
    rootFamily: '원시 인도유럽어 (열·따뜻함)',
    rootForm: 'PIE *gʷʰermós',
    originHex: '#FFDCA8',
    cognateLinks: ['B08/09 warm', 'B13/14/15 warm', 'B17 গরম (Pers. garm)'],
    explanation: 'PIE *gʷʰermós에서 게르만어 warm과 페르시아 경유 벵골어 গরম으로 동원 분화',
  },
  {
    pattern: /^(स्वादु|সুস্বাদু|sweet)$/i,
    rootFamily: '원시 인도유럽어 → 산스크리트·벵골',
    rootForm: 'PIE *sweh₂dus',
    originHex: '#FFDCA8',
    cognateLinks: ['B16 स्वादु', 'B17 সুস্বাদু', 'EN sweet', 'LA suavis'],
    explanation: '산스크리트 svādu(맛있는/달콤한)가 벵골어 সুস্বাদু로 원형 계승(영어 sweet과 동원)',
  },
  {
    pattern: /^(रोटिका|রুটি)$/i,
    rootFamily: '산스크리트 → 인도아리아 계승',
    rootForm: 'Skt. roṭikā (로티)',
    originHex: '#FFDCA8',
    cognateLinks: ['B16 रोटिका', 'B17 রুটি'],
    explanation: '고전 산스크리트어 roṭikā(납작빵)가 현대 벵골어 রুটি로 직계 변화(Tadbhava)',
  },
  {
    pattern: /^(ҳозир|қазір|hozir)$/i,
    rootFamily: '아랍어 → 페르시아 → 튀르크 차용',
    rootForm: 'Ar. حاضِر (ḥāḍir)',
    originHex: '#FFE5B4',
    cognateLinks: ['B24 ҳозир', 'B25 қазір', 'B10 حاضِر'],
    explanation: '아랍어 ḥāḍir(현재의)가 우즈벡어와 카자흐어의 핵심 시간 부사(지금)로 정착',
  },
  {
    pattern: /^(pączki|poncki|пончики|пончиклар|ponchiklar)$/i,
    rootFamily: '서슬라브 → 동슬라브·튀르크 전파',
    rootForm: 'PSl. *pǫkъ (부풀어 오른 것)',
    originHex: '#FFD1DC',
    cognateLinks: ['B03/04 pączki', 'B05 poncki', 'B06 пончики', 'B24 пончиклар'],
    explanation: '폴란드어 pączek이 러시아어 пончики를 거쳐 우즈벡어 пончиклар(-лар 복수)까지 확산',
  },
  {
    pattern: /^(beignets|buñuelos)$/i,
    rootFamily: '갈로-로망스 → 스페인어 동원',
    rootForm: 'OFr. buigne (부푼 반죽)',
    originHex: '#C7CEEA',
    cognateLinks: ['B19 beignets', 'B21 buñuelos'],
    explanation: '고대 프랑스어 buigne에서 프랑스 beignet와 콜롬비아 대표 도넛 buñuelos가 함께 파생',
  },
  {
    pattern: /^(donuts|doughnuts|ডোনাট)$/i,
    rootFamily: '북미 영어 → 글로벌 차용',
    rootForm: 'Eng. dough + nut',
    originHex: '#B8E0F6',
    cognateLinks: ['B13 donuts', 'B14/15 doughnuts', 'B17 ডোনাট'],
    explanation: '뉴욕 네덜란드 이민자 문화에서 정착해 영국·캐나다(doughnuts)와 벵골어(ডোনাট)로 확산',
  },
  {
    pattern: /^(fresh|freshly|frischen|frais)$/i,
    rootFamily: '원시 게르만어 → 로망스 상층',
    rootForm: 'PGmc *friskaz',
    originHex: '#D4F0C7',
    cognateLinks: ['B08/09 frischen', 'B13/14/15 fresh', 'B19 frais'],
    explanation: '원시 게르만어 *friskaz가 영어·독일어뿐 아니라 프랑크어 상층으로 프랑스어 frais에도 유입',
  },
  {
    pattern: /^(теплый|тёплый|тёплая|тёплое|ciepły|cieplutki|ćepły)$/i,
    rootFamily: '원시 슬라브 고유어',
    rootForm: 'PSl. *teplъ (따뜻한)',
    originHex: '#D0C4FF',
    cognateLinks: ['B03 ciepły', 'B04 cieplutki', 'B06 тёплый', 'B07 тёплая'],
    explanation: '원시 슬라브어 *teplъ가 서슬라브(폴란드)와 동슬라브(러시아)에서 규칙적 음운 분화',
  },
  {
    pattern: /^(булочной|булка|батон|пышки)$/i,
    rootFamily: '러시아 제국 수도 어휘 대립',
    rootForm: 'B06 모스크바 vs B07 SPb',
    originHex: '#A2D2FF',
    cognateLinks: ['B06 батон ↔ B07 булка', 'B06 пончики ↔ B07 пышки'],
    explanation: '모스크바 표준(батон/пончики)과 페테르부르크 규범(булка/пышки)이 뚜렷이 갈리는 어휘',
  },
  {
    pattern: /^(truth|wahrheit|veritas|vérité|verdad|verdade|prawda|prowda|истина|सत्यम्|सत्यं|সত্য|حقيقة|الحقيقة|ҳақиқат|шындық|totuus)$/i,
    rootFamily: '진리(Truth) 핵심 철학 어근',
    rootForm: 'PIE *wer- / Sem. ح-ق-ق / Skt. satya',
    originHex: '#FFF3B0',
    cognateLinks: ['B18 veritas ↔ B19 vérité ↔ B20 verdad', 'B16 सत्यम् ↔ B17 সত্য', 'B10 حقيقة ↔ B24 ҳақиқат'],
    explanation: '각 어족의 핵심 진리 어근이 문명권(라틴·산스크리트·아랍-페르시아)을 따라 계승·차용됨',
  },
  {
    pattern: /^(دابا|دوك|بزاف|والسفنج|سفنج|الكوشة|السخون|بنين)$/i,
    rootFamily: '마그레브(모로코·알제리) 구어층',
    rootForm: 'Maghrebi Darija / Darja',
    originHex: '#E0BBE4',
    cognateLinks: ['B11 دابَا ↔ B12 دوكْ', 'B11 الْمَخْبَزَة ↔ B12 الْكوشَة', 'B11/12 بَزّافْ'],
    explanation: '고전 아랍어 어근이 북아프리카 아마지그·로망스 기층과 만나 극단 축약·독자 분화',
  },
  {
    pattern: /^(tej|tera|fest|wszytko|syćko|barz|teroz|moin|jüst|bannig|dat|un|vea|ahorita|che|facturas|re|bárbaras|eh|lovely|brilliant|kerb|flat|lift|rubbish|chemist|doughnuts)$/i,
    rootFamily: '지역 사투리·구어 상징 어휘',
    rootForm: 'Regional Dialect Marker',
    originHex: '#FFE4C4',
    cognateLinks: ['B04 Tej/fest', 'B09 Moin/bannig', 'B14 eh', 'B15 lovely/brilliant/kerb', 'B21 vea/ahorita', 'B22 Che/re'],
    explanation: '표준어와 지역 사투리·일상 변이를 즉각 구분 짓는 핵심 화용·어휘 표지',
  },
  {
    pattern: /^(иссиқ|жылы|янги|жаңа|пишган|піскен|мазали|дәмді|бауырсақтар|жуда|өте)$/i,
    rootFamily: '고유 튀르크어 (카를루크·킵차크)',
    rootForm: 'Proto-Turkic Core',
    originHex: '#B5E2FA',
    cognateLinks: ['B24 янги ↔ B25 жаңа', 'B24 пишган ↔ B25 піскен', 'B24 иссиқ ↔ B25 жылы'],
    explanation: '우즈벡어(카를루크)와 카자흐어(킵차크)가 공유하는 원시 튀르크 고유 어근과 음운 대응(й↔ж)',
  },
];

function buildFallbackRoot(
  blockId: string,
  surface: string,
  normalized: string,
  meaningLabel: string,
): DynamicRootResult {
  const spec = getBlockSpec(blockId);
  const staticProfile = BLOCK_ETYMOLOGY_DB[spec.id];

  // Check if static block etymology DB has a direct match for this word
  const staticHit = staticProfile?.items.find((item) => {
    const cleanItem = stripArabicDiacritics(item.word.toLowerCase());
    return (
      cleanItem === normalized ||
      cleanItem.includes(normalized) ||
      (normalized.length >= 4 && normalized.includes(cleanItem))
    );
  });

  if (staticHit) {
    return {
      surface,
      normalized,
      meaningLabel: meaningLabel || `${staticHit.meaningKo} (${staticHit.meaningEn})`,
      rootFamily: staticHit.originTag,
      rootForm: `${spec.id} ${staticHit.word}`,
      originHex: staticHit.originHex,
      cognateLinks: [staticProfile.familyTree.split('>').slice(-2).join(' > ').trim()],
      explanation: staticHit.etymologyNote,
    };
  }

  // Family-level lineage fallback (never blank or placeholder)
  const familyDefaults: Record<
    typeof spec.regionFamily,
    { rootFamily: string; rootForm: string; originHex: string; note: string }
  > = {
    uralic: {
      rootFamily: '발트핀·우랄 계통',
      rootForm: 'Proto-Uralic / Finnic',
      originHex: '#A8E6CF',
      note: `${spec.nameKo} 문맥에서 격·모음조화 굴절을 유지하는 우랄어족 어휘`,
    },
    slavic: {
      rootFamily: '슬라브 어파 계통',
      rootForm: 'Proto-Slavic Lineage',
      originHex: '#FFD1DC',
      note: `${spec.nameKo} 굴절 체계에 속한 슬라브어파 핵심 어휘`,
    },
    germanic: {
      rootFamily: '서게르만 어군 계통',
      rootForm: 'West Germanic Core',
      originHex: '#D4F0C7',
      note: `${spec.nameKo} 억양·어휘 체계에서 쓰이는 서게르만 계통 어휘`,
    },
    semitic: {
      rootFamily: '셈어파·아랍 어근',
      rootForm: 'Semitic Root System',
      originHex: '#FFE5B4',
      note: `${spec.nameKo} 자음 어근 패턴 및 지역 구어에서 파생된 어휘`,
    },
    indic: {
      rootFamily: '인도아리아 어군 계통',
      rootForm: 'Indo-Aryan / Sanskrit',
      originHex: '#FFDCA8',
      note: `${spec.nameKo} 산스크리트 계승(Tatsama/Tadbhava) 또는 페르시아 차용 어휘`,
    },
    romance: {
      rootFamily: '라틴·로망스 계통',
      rootForm: 'Latin / Romance Lineage',
      originHex: '#F4C2C2',
      note: `${spec.nameKo} 속라틴어 직계 계승 또는 지역 로망스 파생 어휘`,
    },
    turkic: {
      rootFamily: '튀르크·실크로드 계통',
      rootForm: 'Turkic / Perso-Arabic',
      originHex: '#B5E2FA',
      note: `${spec.nameKo} 교착어 접미사 및 중앙아시아 문화권 어휘`,
    },
    sino_tibetan: {
      rootFamily: '중국티베트어족 (Sino-Tibetan)',
      rootForm: 'Tibeto-Burman / Lhasa',
      originHex: '#F7C6A3',
      note: `${spec.nameKo} 성조·음절 구조 및 고원 불교 문화권 핵심 어휘`,
    },
    kra_dai: {
      rootFamily: '크라다이어족 (Kra-Dai)',
      rootForm: 'Proto-Tai Lineage',
      originHex: '#B9F2D0',
      note: `${spec.nameKo} 고립어 성조 체계 및 산스크리트·팔리어 차용 어휘`,
    },
    austroasiatic: {
      rootFamily: '오스트로아시아어족 (Austroasiatic)',
      rootForm: 'Mon-Khmer / Vietic',
      originHex: '#C8E7FF',
      note: `${spec.nameKo} 동남아 토착 어근 및 한자·산스크리트 문화권 어휘`,
    },
    iranic: {
      rootFamily: '인도유럽·이란어파 (Iranic)',
      rootForm: 'Persian / Tajik Lineage',
      originHex: '#E0C3FC',
      note: `${spec.nameKo} 고대 페르시아어 계승 및 중앙아시아 페르소-아랍 어휘`,
    },
    hellenic: {
      rootFamily: '인도유럽·헬레닉 (Hellenic)',
      rootForm: 'Proto-Hellenic / Koine Greek',
      originHex: '#C8E6FF',
      note: `${spec.nameKo} 아티카·코이네 그리스어 고전 어근 및 지중해 문어 계통 어휘`,
    },
    baltic: {
      rootFamily: '인도유럽·발트어파 (Baltic)',
      rootForm: 'Proto-Balto-Slavic / Baltic',
      originHex: '#FFE8A3',
      note: `${spec.nameKo} 원시 인도유럽어 고형 굴절과 억양을 보존한 발트어파 핵심 어휘`,
    },
  };

  const def = familyDefaults[spec.regionFamily];
  return {
    surface,
    normalized,
    meaningLabel: meaningLabel || spec.nameKo,
    rootFamily: def.rootFamily,
    rootForm: def.rootForm,
    originHex: def.originHex,
    cognateLinks: [staticProfile?.familyTree.split('>').slice(-2).join(' > ').trim() ?? spec.nativeSubtitle],
    explanation: def.note,
  };
}

export function analyzeTranslatedSentenceRoots(
  blockId: string,
  bundle: MultilingualSentenceBundle,
  packet: RenderedBlockPacket,
): DynamicRootResult[] {
  const viz = buildThreeTierGrammarViz(blockId, bundle, packet);
  const seen = new Set<string>();
  const results: DynamicRootResult[] = [];

  for (const tok of viz.bottomTargetTier.tokens) {
    const surface = cleanSurfaceToken(tok.row3Surface);
    if (!surface) continue;
    const normalized = stripArabicDiacritics(surface).toLowerCase();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);

    const meaningLabel = `${tok.row2Gloss} (${tok.row1Label})`;
    const matched = MULTILINGUAL_ROOT_PATTERNS.find(
      (entry) => entry.pattern.test(surface) || entry.pattern.test(normalized),
    );

    if (matched) {
      results.push({
        surface,
        normalized,
        meaningLabel,
        rootFamily: matched.rootFamily,
        rootForm: matched.rootForm,
        originHex: matched.originHex,
        cognateLinks: matched.cognateLinks,
        explanation: matched.explanation,
      });
    } else {
      results.push(buildFallbackRoot(blockId, surface, normalized, meaningLabel));
    }
  }

  return results;
}
