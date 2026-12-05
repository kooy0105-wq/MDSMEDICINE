interface SpeedGapModalProps {
  open: boolean;
  interBlockSilenceMs: number;
  rateOffsetPercent: number;
  onChangeSilenceMs: (ms: number) => void;
  onChangeRateOffset: (percent: number) => void;
  onClose: () => void;
}

const SILENCE_PRESETS = [
  { ms: 500, label: '0.5s' },
  { ms: 800, label: '0.8s' },
  { ms: 1000, label: '1.0s (기본)' },
  { ms: 2000, label: '2.0s' },
];

export function SpeedGapModal({
  open,
  interBlockSilenceMs,
  rateOffsetPercent,
  onChangeSilenceMs,
  onChangeRateOffset,
  onClose,
}: SpeedGapModalProps) {
  if (!open) return null;

  return (
    <div className="mds-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="mds-modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="mds-modal-header">
          <h2>음성 속도 · 블록 간 무음 간격</h2>
          <button type="button" className="mds-pastel-btn" style={{ backgroundColor: '#FFCBC1' }} onClick={onClose}>
            닫기
          </button>
        </div>

        <div className="mds-modal-card" style={{ ['--card-pastel' as string]: '#FFF0C2' }}>
          <div className="mds-row-between">
            <strong>블록 간 무음 간격 (연속 재생 · MP3 병합)</strong>
            <span className="mds-pastel-badge" style={{ backgroundColor: '#FFF0C2' }}>
              {(interBlockSilenceMs / 1000).toFixed(3)}s
            </span>
          </div>
          <input
            type="range"
            min={200}
            max={3000}
            step={50}
            value={interBlockSilenceMs}
            onChange={(e) => onChangeSilenceMs(Number(e.target.value))}
            className="mds-range"
          />
          <div className="mds-preset-row">
            {SILENCE_PRESETS.map((p) => (
              <button
                key={p.ms}
                type="button"
                className={`mds-filter-chip ${interBlockSilenceMs === p.ms ? 'active' : ''}`}
                style={interBlockSilenceMs === p.ms ? { backgroundColor: '#FFF0C2' } : undefined}
                onClick={() => onChangeSilenceMs(p.ms)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mds-modal-card" style={{ ['--card-pastel' as string]: '#D6E6F2' }}>
          <div className="mds-row-between">
            <strong>전역 재생 배속 오프셋 (클라이언트 Audio 적용)</strong>
            <span className="mds-pastel-badge" style={{ backgroundColor: '#D6E6F2' }}>
              {rateOffsetPercent >= 0 ? `+${rateOffsetPercent}%` : `${rateOffsetPercent}%`}
            </span>
          </div>
          <input
            type="range"
            min={-24}
            max={0}
            step={2}
            value={Math.min(0, rateOffsetPercent)}
            onChange={(e) => onChangeRateOffset(Number(e.target.value))}
            className="mds-range"
          />
          <p className="mds-helper-text">
            전 16블록 모두 Android WebView 무음 방지를 위해 1.00x 이하 안전 배속(B3 0.97x · B5 1920 SPb 0.98x · B7 아랍어 0.96x · B9 영국 0.98x · B10 산스크리트 0.93x · B11 라틴 0.95x · B12 프랑스 0.98x · B16 카자흐 0.98x)과 순수 원음(preservesPitch=true)으로 재생됩니다.
          </p>
        </div>
      </div>
    </div>
  );
}
