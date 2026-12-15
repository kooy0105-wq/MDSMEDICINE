// MDSMEDICINE · 쥐룡기어 V1.02 — 자유입력란 상단 실시간 언어 자동인식 전광판 (Google Translate 스타일)

import React from 'react';
import type { DetectedLanguageResult } from '../engines/translate/languageAutoDetector';

export interface AutoDetectLanguageBoardProps {
  detected: DetectedLanguageResult;
  isTranslating: boolean;
  charCount: number;
}

export const AutoDetectLanguageBoard: React.FC<AutoDetectLanguageBoardProps> = ({
  detected,
  isTranslating,
  charCount,
}) => {
  const isReady = detected.code !== 'auto' && charCount > 0;
  const isConfirmed = detected.source === 'gtx_confirmed';

  return (
    <div
      className="mds-autodetect-board"
      data-testid="auto_detect_language_board"
      role="status"
      aria-live="polite"
      aria-label="실시간 입력 언어 자동 인식 전광판"
    >
      <div className="mds-autodetect-left">
        <span className="mds-autodetect-flag" aria-hidden="true">
          {detected.flag}
        </span>
        <div className="mds-autodetect-meta">
          <div className="mds-autodetect-headline">
            <span
              className={`mds-autodetect-badge ${
                isConfirmed ? 'mds-autodetect-badge-confirmed' : 'mds-autodetect-badge-live'
              }`}
            >
              {isConfirmed ? '번역기 확정' : '실시간 감지'}
            </span>
            <span className="mds-autodetect-lang">
              {isReady
                ? `${detected.nameKo} (${detected.code.toUpperCase()}) · ${detected.nativeName}`
                : '자유입력란에 어떤 언어든 입력하면 자동 인식됩니다'}
            </span>
          </div>
          {isReady && (
            <p className="mds-autodetect-subtext">
              {isTranslating
                ? '49블록(7×7 · 표준어 20 + 사투리·고전·특수 P2G 29) 차별화 번역 진행 중...'
                : `신뢰도 ${detected.confidence}% · 표준어 ↔ 사투리 자동 분기 활성화`}
            </p>
          )}
        </div>
      </div>

      <div className="mds-autodetect-right">
        <span className="mds-autodetect-charcount">{charCount}자</span>
      </div>
    </div>
  );
};
