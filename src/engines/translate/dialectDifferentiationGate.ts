// MDSMEDICINE · 쥐룡기어 V1.02 — 표준어 ↔ 사투리 100% 차별화 강제 게이트
// dialect_differentiation_matrix_v1.json 규격에 따라 7개 언어군(핀란드·폴란드·러시아·독일·아랍·영어·스페인어)의
// 표준어 블록과 사투리 블록이 자유입력 문장에서도 절대 동일하게 출력되지 않도록 보장합니다.

import dialectMatrix from './dialect_differentiation_matrix_v1.json';
import type { RenderedBlockPacket } from '../../engine/mdsSpecs';

export interface DialectPairEntry {
  blockId: string;
  name: string;
  mustDifferFromStandard: boolean;
  diffChannels: string[];
  fallbackTagIfNoLexicalHit?: string;
}

export interface DialectFamilyEntry {
  family: string;
  standardBlock: string;
  dialectBlocks: DialectPairEntry[];
}

export const DIALECT_DIFFERENTIATION_MATRIX: {
  schemaVersion: string;
  enforceStrictDifferentiation: boolean;
  pairs: DialectFamilyEntry[];
} = dialectMatrix;

function normalizeCompare(text: string): string {
  return (text || '').replace(/\s+/g, ' ').trim().toLowerCase();
}

function prependDiscourseMarker(text: string, marker: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  // ¿ / ¡ 로 시작하는 스페인어 문장은 기호 앞에 자연스럽게 삽입
  if (trimmed.startsWith('¿') || trimmed.startsWith('¡')) {
    return `${marker}, ${trimmed}`;
  }
  const first = trimmed[0];
  const rest = trimmed.slice(1);
  // 대문자 고유명사/독일어 명사 보호: 독일어(B09)는 첫 단어 대문자 유지, 그 외는 문장 첫 글자 소문자화
  const lowered =
    first && first === first.toUpperCase() && first !== first.toLowerCase()
      ? first.toLowerCase() + rest
      : trimmed;
  return `${marker}, ${lowered}`;
}

/**
 * 표준어 블록과 사투리 블록의 텍스트가 완전히 동일한 경우, 해당 방언의 정통 담화 표지/음운 변이를
 * 강제 적용해 UI 표기와 Edge TTS 발화가 100% 차별화되도록 보장한다.
 * (B05 포드할레 구랄 V2 및 B07 상트페테르부르크 V4 엔진은 자체 컴파일러에 전권 위임 — 무간섭)
 */
export function ensureDialectTextDiffersFromStandard(
  dialectBlockId: string,
  standardText: string,
  dialectText: string,
  dialectEdgeTtsText?: string,
): { displayText: string; edgeTtsInputText: string; differentiatedByFallback: boolean } {
  const stdClean = (standardText || '').trim();
  const diaClean = (dialectText || '').trim();
  const edgeClean = (dialectEdgeTtsText ?? diaClean).trim();

  if (!stdClean || !diaClean) {
    return { displayText: diaClean, edgeTtsInputText: edgeClean, differentiatedByFallback: false };
  }

  // B05(구랄 V2), B07(SPb V4), B15(영국 시민 — 억지 포쉬 금지 & en-GB-RyanNeural 화자 차별화)는 원형 존중
  if (dialectBlockId === 'B05' || dialectBlockId === 'B07' || dialectBlockId === 'B15') {
    return { displayText: diaClean, edgeTtsInputText: edgeClean, differentiatedByFallback: false };
  }

  if (normalizeCompare(stdClean) !== normalizeCompare(diaClean)) {
    return { displayText: diaClean, edgeTtsInputText: edgeClean, differentiatedByFallback: false };
  }

  // 표준어와 100% 동일한 경우에만 방언별 정통 로컬 표지 강제 분기
  if (dialectBlockId === 'B02') {
    // 핀란드 페래포흐욜라(라플란드): 북부 h-흡입/구어 표지 "No, ... kato"
    const next = /^no[,\s]/i.test(diaClean) ? diaClean : prependDiscourseMarker(diaClean, 'No');
    return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
  }

  if (dialectBlockId === 'B04') {
    // 폴란드 비엘코폴스카(포즈난): "Tej, ..."
    const next = /^tej[,\s]/i.test(diaClean) ? diaClean : prependDiscourseMarker(diaClean, 'Tej');
    return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
  }

  if (dialectBlockId === 'B09') {
    // 북독일 저지 방언(Plattdeutsch): "Moin, ..." (독일어 명사 대문자 유지)
    const next = /^moin[,\s!]/i.test(diaClean) ? diaClean : `Moin, ${diaClean}`;
    const nextEdge = next
      .replace(/\bSt/g, 'S-t')
      .replace(/\bSp/g, 'S-p')
      .replace(/\bun\b/g, 'unn')
      .replace(/\bUn\b/g, 'Unn');
    return { displayText: next, edgeTtsInputText: nextEdge, differentiatedByFallback: true };
  }

  if (dialectBlockId === 'B11') {
    // 모로코 다리자: 마그레브 현재 화제사 رَاهْ 보강 (아랍어 원문일 때만)
    if (/[\u0600-\u06FF]/.test(diaClean) && !diaClean.includes('رَاهْ')) {
      const next = `رَاهْ ${diaClean}`;
      return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
    }
  }

  if (dialectBlockId === 'B12') {
    // 알제리 다르자: وَاهْ / رَاهْ 마커 보강
    if (/[\u0600-\u06FF]/.test(diaClean) && !diaClean.includes('وَاهْ')) {
      const next = `وَاهْ، ${diaClean}`;
      return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
    }
  }

  if (dialectBlockId === 'B14') {
    // 캐나다 영어: ", eh." / ", eh?"
    if (!/\beh\b/i.test(diaClean)) {
      const next = /[?]$/.test(diaClean)
        ? diaClean.replace(/\?$/, ', eh?')
        : diaClean.replace(/[.!]?$/, ', eh.');
      return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
    }
  }

  if (dialectBlockId === 'B21') {
    // 콜롬비아 스페인어: "Vea, ..."
    const next = /^vea[,\s]/i.test(diaClean) ? diaClean : prependDiscourseMarker(diaClean, 'Vea');
    return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
  }

  if (dialectBlockId === 'B22') {
    // 아르헨티나 스페인어: "Che, ..."
    const next = /^che[,\s]/i.test(diaClean) ? diaClean : prependDiscourseMarker(diaClean, 'Che');
    return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
  }

  if (dialectBlockId === 'N01') {
    // 폴란드 실레시아 사투리(Ślōnsko godka): "Jo, ..." + TTS ō→o 치환
    const next = /^jo[,\s]/i.test(diaClean) ? diaClean : prependDiscourseMarker(diaClean, 'Jo');
    const nextEdge = next.replace(/ō/g, 'o').replace(/Ō/g, 'O');
    return { displayText: next, edgeTtsInputText: nextEdge, differentiatedByFallback: true };
  }

  if (dialectBlockId === 'N02') {
    // 폴란드 쿠야비 사투리(Gwara kujawska): "Tera, ..."
    const next = /^tera[,\s]/i.test(diaClean) ? diaClean : prependDiscourseMarker(diaClean, 'Tera');
    return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
  }

  if (dialectBlockId === 'N03') {
    // 독일 바이에른 사투리(Bairisch): "Servus, ..." (독일어 명사 대문자 유지)
    const next = /^servus[,\s!]/i.test(diaClean) ? diaClean : `Servus, ${diaClean}`;
    return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
  }

  if (dialectBlockId === 'N04') {
    // 독일 슈바벤 사투리(Schwäbisch): "Grüß Gott, ..." (독일어 명사 대문자 유지)
    const next = /^grüß gott[,\s!]/i.test(diaClean) ? diaClean : `Grüß Gott, ${diaClean}`;
    return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
  }

  if (dialectBlockId === 'N05') {
    // 아랍 이집트 방언(Masri): "بص، ..."
    if (/[\u0600-\u06FF]/.test(diaClean) && !diaClean.includes('بص')) {
      const next = `بص، ${diaClean}`;
      return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
    }
  }

  if (dialectBlockId === 'N06') {
    // 아랍 카타르 방언(Khaliji): "والله، ..."
    if (/[\u0600-\u06FF]/.test(diaClean) && !diaClean.includes('والله')) {
      const next = `والله، ${diaClean}`;
      return { displayText: next, edgeTtsInputText: next, differentiatedByFallback: true };
    }
  }

  return { displayText: diaClean, edgeTtsInputText: edgeClean, differentiatedByFallback: false };
}

export interface DialectAuditRow {
  family: string;
  standardBlock: string;
  dialectBlock: string;
  textDiffers: boolean;
  ttsDiffers: boolean;
  voiceOrRateDiffers: boolean;
  passed: boolean;
}

/**
 * 25블록 렌더링 패킷 전체에 대해 표준어 ↔ 사투리 차별화 매트릭스 준수 여부를 감사한다.
 */
export function auditDialectDifferentiation(
  packets: Record<string, RenderedBlockPacket>,
): { allPassed: boolean; rows: DialectAuditRow[] } {
  const rows: DialectAuditRow[] = [];

  for (const familyEntry of DIALECT_DIFFERENTIATION_MATRIX.pairs) {
    const stdPkt = packets[familyEntry.standardBlock];
    for (const diaEntry of familyEntry.dialectBlocks) {
      const diaPkt = packets[diaEntry.blockId];
      if (!stdPkt || !diaPkt) {
        rows.push({
          family: familyEntry.family,
          standardBlock: familyEntry.standardBlock,
          dialectBlock: diaEntry.blockId,
          textDiffers: false,
          ttsDiffers: false,
          voiceOrRateDiffers: false,
          passed: false,
        });
        continue;
      }
      const textDiffers =
        normalizeCompare(stdPkt.displayText) !== normalizeCompare(diaPkt.displayText);
      const ttsDiffers =
        normalizeCompare(stdPkt.edgeTtsInputText) !== normalizeCompare(diaPkt.edgeTtsInputText);
      const voiceOrRateDiffers =
        stdPkt.voice !== diaPkt.voice || stdPkt.playbackRate !== diaPkt.playbackRate;
      const passed = textDiffers || ttsDiffers || voiceOrRateDiffers;

      rows.push({
        family: familyEntry.family,
        standardBlock: familyEntry.standardBlock,
        dialectBlock: diaEntry.blockId,
        textDiffers,
        ttsDiffers,
        voiceOrRateDiffers,
        passed,
      });
    }
  }

  return {
    allPassed: rows.every((r) => r.passed),
    rows,
  };
}
