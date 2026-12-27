// MDSMEDICINE · 쥐룡기어 V1.04 — 전 언어 자동 번역 지원(sl=auto) 상태 안내 바
// - 기존 실시간 감지(자동캐치) / 신뢰도 XX% 오인식 배지 완전 삭제

import React from 'react';

export interface AutoDetectLanguageBoardProps {
  isTranslating: boolean;
  charCount: number;
}

export const AutoDetectLanguageBoard: React.FC<AutoDetectLanguageBoardProps> = ({
  isTranslating,
  charCount,
}) => {
  return (
    <div
      className="mds-autodetect-board"
      data-testid="universal_auto_translate_bar"
      role="status"
      aria-live="polite"
      aria-label="모든 언어 자동 번역 지원 안내"
    >
      <div className="mds-autodetect-left">
        <span className="mds-autodetect-flag" aria-hidden="true">
          🌐
        </span>
        <div className="mds-autodetect-meta">
          <div className="mds-autodetect-headline">
            <span className="mds-autodetect-badge mds-autodetect-badge-live">
              sl=auto
            </span>
            <span className="mds-autodetect-lang">
              모든 언어 자동 번역 지원 (sl=auto)
            </span>
          </div>
          <p className="mds-autodetect-subtext">
            {isTranslating
              ? '49블록(7×7 · 표준어 20 + 사투리·고전·특수 P2G 29) 전 언어 범용 번역 진행 중...'
              : '네덜란드어·조지아어·한국어·영어·러시아어·아랍어 등 어떤 언어든 49블록 전체로 자동 번역됩니다'}
          </p>
        </div>
      </div>

      <div className="mds-autodetect-right">
        <span className="mds-autodetect-charcount">{charCount}자</span>
      </div>
    </div>
  );
};
