import { useState } from 'react';
import appIconPng from '../assets/app_icon.png';
import { APP_VERSION } from '../engine/mdsSpecs';

interface GlobalHeaderBarProps {
  edgeEnabled: boolean;
  isBatchSecondary: boolean;
  interBlockSilenceMs: number;
  isDarkTheme: boolean;
  onToggleEdge: () => void;
  onToggleBatchGender: () => void;
  onOpenSpeedGapModal: () => void;
  onToggleTheme: () => void;
}

export function GlobalHeaderBar({
  edgeEnabled,
  isBatchSecondary,
  interBlockSilenceMs,
  isDarkTheme,
  onToggleEdge,
  onToggleBatchGender,
  onOpenSpeedGapModal,
  onToggleTheme,
}: GlobalHeaderBarProps) {
  const [iconSrc, setIconSrc] = useState<string>(appIconPng);
  const silenceLabel = `${(interBlockSilenceMs / 1000).toFixed(3)}s`;

  return (
    <header className="mds-topbar">
      <div className="mds-brand-badge" title={`쥐룡기어 · MDSMEDICINE ${APP_VERSION}`}>
        <img
          src={iconSrc}
          alt="쥐룡기어 앱 아이콘"
          width={24}
          height={24}
          className="mds-brand-emblem"
          onError={() => {
            if (iconSrc !== './app_icon.png') setIconSrc('./app_icon.png');
          }}
        />
        <span>쥐룡기어 {APP_VERSION}</span>
      </div>

      <div className="mds-topbar-controls">
        <button
          type="button"
          className="mds-header-pill"
          style={{ backgroundColor: edgeEnabled ? '#C7F2E3' : '#FFCBC1' }}
          onClick={onToggleEdge}
          aria-label="Edge TTS 온라인 또는 오프라인 폴백 전환"
        >
          {edgeEnabled ? '☁️ Edge' : '📴 오프라인'}
        </button>

        <button
          type="button"
          className="mds-header-pill"
          style={{ backgroundColor: '#D6E6F2' }}
          onClick={onToggleBatchGender}
          aria-label="전체 25블록 화자 성별 일괄 전환"
        >
          {isBatchSecondary ? '👥 2순위 성별' : '👤 1순위'}
        </button>

        <button
          type="button"
          className="mds-header-pill"
          style={{ backgroundColor: '#FFF0C2' }}
          onClick={onOpenSpeedGapModal}
          aria-label="속도 및 블록 간 무음 간격 설정"
        >
          ⏱ {silenceLabel}
        </button>

        <button
          type="button"
          className="mds-header-pill"
          style={{ backgroundColor: '#FAD2E1' }}
          onClick={onToggleTheme}
          aria-label="다크 또는 라이트 테마 전환"
        >
          {isDarkTheme ? '🌙 다크' : '☀️ 라이트'}
        </button>
      </div>
    </header>
  );
}
