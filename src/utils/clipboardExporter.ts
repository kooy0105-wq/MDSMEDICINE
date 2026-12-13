// 25-Block Integrated Clipboard Exporter (with Android WebView textarea fallback)

export function formatAll25BlocksForClipboard(params: {
  sourceKo: string;
  sourceEn: string;
  sourceZh: string;
  blocks: Array<{ id: string; titleKo: string; displayText: string; ipaText: string }>;
}): string {
  const lines: string[] = [
    `[쥐룡기어 · MDSMEDICINE V1.03 — ${params.blocks.length}블록 통합 번역본]`,
    `• 한국어: ${params.sourceKo}`,
    `• 영어: ${params.sourceEn}`,
    `• 중국어(간체): ${params.sourceZh}`,
    '----------------------------------------',
  ];
  for (const b of params.blocks) {
    lines.push(`[${b.id}] ${b.titleKo}`);
    lines.push(`  ${b.displayText}`);
    if (b.ipaText) lines.push(`  IPA: ${b.ipaText}`);
  }
  return lines.join('\n');
}

/**
 * Compact 28-line clipboard exporter:
 * Line 1: Korean, Line 2: English, Line 3: Simplified Chinese, Lines 4-28: B01..B25 displayText ONLY.
 * Zero headers, dividers, block IDs, language names, or IPA lines.
 */
export function formatCompact28LinesForClipboard(params: {
  sourceKo: string;
  sourceEn: string;
  sourceZh: string;
  blocks: Array<{ displayText: string }>;
}): string {
  const cleanLine = (raw: string) =>
    (raw || '')
      .replace(/[\r\n]+/g, ' ')
      .trim();

  return [
    cleanLine(params.sourceKo),
    cleanLine(params.sourceEn),
    cleanLine(params.sourceZh),
    ...params.blocks.map((b) => cleanLine(b.displayText)),
  ].join('\n');
}

export async function copyTextToClipboardSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to textarea below for Android WebView / non-secure contexts
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', 'true');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
