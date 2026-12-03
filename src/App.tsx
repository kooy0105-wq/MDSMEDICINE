import { useMemo, useRef, useState } from 'react';
import jiryongGearWebp from './assets/jiryong_gear.webp';
import RatDragonLoop from './components/RatDragonLoop';
import {
  APP_VERSION,
  CATCHPHRASE_BUNDLES,
  DEFAULT_EDGE_TTS_WORKER_URL,
  type GenderSlot,
  type RenderedBlockPacket,
  buildPacketsForBundle,
  fetchEdgeTtsAudioUrl,
  resolveWorkerUrl,
  saveWorkerUrl,
  speakWithBrowserFallback,
} from './engine/mdsEngine';

type FilterMode = 'all' | 'standard' | 'dialect';

const EMERGENCY_SVG_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1376 768"><rect width="1376" height="768" fill="#090b0f"/><circle cx="320" cy="360" r="210" fill="none" stroke="#94a3b8" stroke-width="18" stroke-dasharray="26 16" opacity="0.45"/><circle cx="688" cy="384" r="240" fill="none" stroke="#d99b5e" stroke-width="16" stroke-dasharray="24 14" opacity="0.5"/><circle cx="1060" cy="430" r="190" fill="none" stroke="#94a3b8" stroke-width="16" stroke-dasharray="22 14" opacity="0.45"/></svg>',
  );

export default function App() {
  const [bundleIndex, setBundleIndex] = useState(0);
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [showP2gDebug, setShowP2gDebug] = useState(true);
  const [genders, setGenders] = useState<Record<string, GenderSlot>>({});
  const [rateOffset, setRateOffset] = useState(0);
  const [workerUrl, setWorkerUrl] = useState<string>(() => resolveWorkerUrl());
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string>('Worker Direct 준비됨');
  const [cacheCount, setCacheCount] = useState(0);
  const [fallbackImgSrc, setFallbackImgSrc] = useState<string>(jiryongGearWebp);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());

  const currentBundle = CATCHPHRASE_BUNDLES[bundleIndex];

  const allPackets = useMemo(
    () => buildPacketsForBundle(currentBundle, genders, rateOffset),
    [currentBundle, genders, rateOffset],
  );

  const visiblePackets = useMemo(() => {
    if (filterMode === 'standard') return allPackets.filter((p) => !p.spec.isDialect);
    if (filterMode === 'dialect') return allPackets.filter((p) => p.spec.isDialect);
    return allPackets;
  }, [allPackets, filterMode]);

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setActiveBlockId(null);
  };

  const playPacket = async (packet: RenderedBlockPacket) => {
    stopPlayback();
    setActiveBlockId(packet.spec.id);
    const cacheKey = `${packet.voice}::${packet.edgeTtsInputText}`;

    try {
      let objectUrl = audioCacheRef.current.get(cacheKey);
      if (!objectUrl) {
        setStatusNotice(`${packet.spec.id} Edge TTS 요청 중...`);
        objectUrl = await fetchEdgeTtsAudioUrl(workerUrl, packet.edgeTtsInputText, packet.voice);
        audioCacheRef.current.set(cacheKey, objectUrl);
        setCacheCount(audioCacheRef.current.size);
      }

      const audio = new Audio(objectUrl);
      audio.playbackRate = packet.playbackRate;
      audioRef.current = audio;
      audio.onended = () => {
        setActiveBlockId(null);
        setStatusNotice(`${packet.spec.id} 재생 완료 (Edge TTS)`);
      };
      audio.onerror = () => {
        setActiveBlockId(null);
        speakWithBrowserFallback(packet);
        setStatusNotice(`${packet.spec.id} 브라우저 TTS 폴백`);
      };
      await audio.play();
      setStatusNotice(`${packet.spec.id} ${packet.voice} 재생 중`);
    } catch {
      speakWithBrowserFallback(packet);
      setStatusNotice(`${packet.spec.id} 브라우저 TTS 폴백 (displayText)`);
      setActiveBlockId(null);
    }
  };

  const toggleBlockGender = (blockId: string) => {
    setGenders((prev) => ({
      ...prev,
      [blockId]: prev[blockId] === 'secondary' ? 'primary' : 'secondary',
    }));
  };

  const handleWorkerChange = (nextUrl: string) => {
    const saved = saveWorkerUrl(nextUrl);
    setWorkerUrl(saved);
  };

  const handleFallbackImgError = () => {
    if (fallbackImgSrc === jiryongGearWebp) {
      setFallbackImgSrc('./jiryong_gear.webp');
    } else if (fallbackImgSrc !== EMERGENCY_SVG_DATA_URI) {
      setFallbackImgSrc(EMERGENCY_SVG_DATA_URI);
    }
  };

  return (
    <div className="mds-shell">
      <header className="mds-topbar">
        <div className="mds-brand-pill">
          <span>쥐룡기어 · {APP_VERSION}</span>
        </div>
        <div className="mds-topbar-actions">
          <button
            type="button"
            className="mds-chip-btn"
            style={{ background: '#C7F2E3' }}
            onClick={() => setBundleIndex((i) => (i + 1) % CATCHPHRASE_BUNDLES.length)}
          >
            대표 예문 전환
          </button>
          <button
            type="button"
            className="mds-chip-btn"
            style={{ background: '#FFF0C2' }}
            onClick={() => setRateOffset((v) => (v >= 10 ? -10 : v + 5))}
          >
            속도 {rateOffset >= 0 ? `+${rateOffset}%` : `${rateOffset}%`}
          </button>
          <button
            type="button"
            className="mds-chip-btn"
            style={{ background: showP2gDebug ? '#DFD3FF' : '#94A3B8' }}
            onClick={() => setShowP2gDebug((v) => !v)}
          >
            P2G {showP2gDebug ? 'ON' : 'OFF'}
          </button>
        </div>
      </header>

      {/* Pure, borderless 1376:768 2D Smoke Infinite-Loop Viewport (Zero Control UI) */}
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
            <h1 className="mds-title-gold">쥐룡기어 · MDSMEDICINE {APP_VERSION}</h1>
            <span className="mds-badge" style={{ background: '#A8E6CF' }}>
              Worker Direct
            </span>
          </div>
          <div className="mds-status-row">
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="mds-badge" style={{ background: '#DFD3FF' }}>
                {APP_VERSION}
              </span>
              <span className="mds-badge" style={{ background: '#C7F2E3' }}>
                {visiblePackets.length}블록 활성
              </span>
              <span style={{ fontSize: 12, color: '#cbd5e1' }}>
                FI·PL·구랄·RU·SPb·DE·AR·US·UK · 캐시 {cacheCount}건
              </span>
            </div>
            <span style={{ fontSize: 11, color: '#94a3b8' }}>{statusNotice}</span>
          </div>
        </div>
      </section>

      <main className="mds-content">
        <section className="mds-card">
          <div className="mds-controls-row" style={{ marginBottom: 8 }}>
            <strong style={{ fontSize: 14 }}>{currentBundle.sourceInput}</strong>
            {activeBlockId && (
              <button
                type="button"
                className="mds-chip-btn"
                style={{ background: '#FFCBC1' }}
                onClick={stopPlayback}
              >
                정지 ({activeBlockId})
              </button>
            )}
          </div>
          <div className="mds-filter-row">
            {(
              [
                ['all', '전체 9블록'],
                ['standard', '표준 7블록'],
                ['dialect', '사투리 2블록'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                className={`mds-filter-btn ${filterMode === mode ? 'active' : ''}`}
                onClick={() => setFilterMode(mode)}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="mds-block-grid">
          {visiblePackets.map((packet) => {
            const { spec } = packet;
            const isPlaying = activeBlockId === spec.id;
            const genderSlot = genders[spec.id] ?? 'primary';
            const genderSymbol =
              genderSlot === 'primary' ? spec.primarySymbol : spec.secondarySymbol;

            return (
              <article
                key={spec.id}
                className={`mds-block-card ${isPlaying ? 'playing' : ''}`}
                style={{ borderColor: isPlaying ? spec.pastelHex : `${spec.pastelHex}55` }}
              >
                <div className="mds-block-header">
                  <div className="mds-block-meta">
                    <span className="mds-badge" style={{ background: spec.pastelHex }}>
                      {spec.id}
                    </span>
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700 }}>
                        {spec.nameKo} · {spec.nativeSubtitle}
                      </div>
                      <div style={{ fontSize: 11, color: '#94a3b8' }}>
                        {packet.voice} ({packet.playbackRate.toFixed(2)}x)
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button
                      type="button"
                      className="mds-chip-btn"
                      style={{ background: spec.pastelHex }}
                      onClick={() => toggleBlockGender(spec.id)}
                      aria-label={`${spec.nameKo} 성별 전환`}
                    >
                      {genderSymbol}
                    </button>
                    <button
                      type="button"
                      className="mds-chip-btn"
                      style={{ background: spec.pastelHex }}
                      onClick={() => playPacket(packet)}
                      aria-label={`${spec.nameKo} 음성 재생`}
                    >
                      {isPlaying ? '■' : '▶'}
                    </button>
                  </div>
                </div>

                <div
                  className="mds-block-text"
                  dir={spec.isRtl ? 'rtl' : 'ltr'}
                  style={{ textAlign: spec.isRtl ? 'right' : 'left' }}
                >
                  {packet.displayText}
                </div>

                {packet.ipaText && <div className="mds-ipa">IPA: {packet.ipaText}</div>}

                {showP2gDebug && (spec.id === 'B3' || spec.id === 'B5') && (
                  <div className="mds-p2g-box">
                    Edge P2G → {packet.edgeTtsInputText}
                  </div>
                )}
              </article>
            );
          })}
        </section>

        <section className="mds-card">
          <div style={{ fontSize: 12, color: '#cbd5e1', marginBottom: 6, fontWeight: 700 }}>
            Edge TTS Worker Endpoint ({APP_VERSION})
          </div>
          <input
            type="url"
            className="mds-worker-input"
            value={workerUrl}
            placeholder={DEFAULT_EDGE_TTS_WORKER_URL}
            onChange={(e) => handleWorkerChange(e.target.value)}
            aria-label="Edge TTS Worker URL"
          />
        </section>
      </main>
    </div>
  );
}
