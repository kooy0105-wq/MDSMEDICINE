import { useState } from 'react';
import jiryongGearWebp from '../assets/jiryong_gear.webp';
import RatDragonLoop from './RatDragonLoop';
import { APP_VERSION } from '../engine/mdsSpecs';

const EMERGENCY_SVG_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1376 768"><rect width="1376" height="768" fill="#090b0f"/><circle cx="320" cy="360" r="210" fill="none" stroke="#94a3b8" stroke-width="18" stroke-dasharray="26 16" opacity="0.45"/><circle cx="688" cy="384" r="240" fill="none" stroke="#d99b5e" stroke-width="16" stroke-dasharray="24 14" opacity="0.5"/><circle cx="1060" cy="430" r="190" fill="none" stroke="#94a3b8" stroke-width="16" stroke-dasharray="22 14" opacity="0.45"/></svg>',
  );

interface HeroBannerProps {
  activeBlockCount: number;
  edgeEnabled: boolean;
  cacheCount: number;
  activePlayingLabel: string | null;
  statusNotice: string;
}

export function HeroBanner({
  activeBlockCount,
  edgeEnabled,
  cacheCount,
  activePlayingLabel,
  statusNotice,
}: HeroBannerProps) {
  const [fallbackImgSrc, setFallbackImgSrc] = useState<string>(jiryongGearWebp);

  const handleFallbackImgError = () => {
    if (fallbackImgSrc === jiryongGearWebp) {
      setFallbackImgSrc('./jiryong_gear.webp');
    } else if (fallbackImgSrc !== EMERGENCY_SVG_DATA_URI) {
      setFallbackImgSrc(EMERGENCY_SVG_DATA_URI);
    }
  };

  return (
    <section className="mds-hero-section" aria-label="쥐룡 원형 기어 무한루프">
      <div className="mds-hero-viewport">
        <img
          src={fallbackImgSrc}
          alt="쥐룡기어 타이틀 배경"
          onError={handleFallbackImgError}
          className="mds-hero-fallback-img"
        />
        <RatDragonLoop
          breathMode="smoke"
          preset="hyper-mesh"
          alloy="rose-platinum"
          loopDuration={12}
          speed={1}
          acceleration={0}
          className="mds-hero-canvas"
        />
      </div>

      <div className="mds-status-strip">
        <div className="mds-status-row">
          <div className="mds-status-left">
            <h1 className="mds-title-gold">쥐룡기어 · MDSMEDICINE {APP_VERSION}</h1>
            {activePlayingLabel && (
              <span className="mds-pastel-badge" style={{ backgroundColor: '#C7F2E3' }}>
                ▶ {activePlayingLabel}
              </span>
            )}
          </div>
          <span
            className="mds-pastel-badge"
            style={{ backgroundColor: edgeEnabled ? '#A8E6CF' : '#FFCBC1' }}
          >
            {edgeEnabled ? 'Worker Direct' : 'Fallback'}
          </span>
        </div>

        <div className="mds-status-row">
          <div className="mds-status-left">
            <span className="mds-pastel-badge" style={{ backgroundColor: '#C7F2E3' }}>
              {activeBlockCount} / 49블록 활성
            </span>
            <span className="mds-status-meta">
              7×7 · 49블록 (우랄·슬라브·게르만·셈/헬레닉·로망스·인도/동남아·튀르크/이란·발트) · 캐시 {cacheCount}건
            </span>
          </div>
          <span className="mds-status-notice">{statusNotice}</span>
        </div>
      </div>
    </section>
  );
}
