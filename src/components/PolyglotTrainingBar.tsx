import type {
  BlindRecallMode,
  EchoSilenceMs,
  ShadowingProgress,
} from '../services/polyglotTrainingRunner';

interface PolyglotTrainingBarProps {
  selectedBlockId: string;
  blindMode: BlindRecallMode;
  revealedCount: number;
  totalChunks: number;
  echoSilenceMs: EchoSilenceMs;
  progress: ShadowingProgress;
  onChangeBlindMode: (mode: BlindRecallMode) => void;
  onResetBlindReveals: () => void;
  onRevealAllBlind: () => void;
  onStartChunkShadowing: () => void;
  onStart3StepCycle: () => void;
  onStopTraining: () => void;
  onCycleEchoSilence: () => void;
}

export function PolyglotTrainingBar({
  selectedBlockId,
  blindMode,
  revealedCount,
  totalChunks,
  echoSilenceMs,
  progress,
  onChangeBlindMode,
  onResetBlindReveals,
  onRevealAllBlind,
  onStartChunkShadowing,
  onStart3StepCycle,
  onStopTraining,
  onCycleEchoSilence,
}: PolyglotTrainingBarProps) {
  const isShadowing = progress.active && progress.mode === 'chunk_shadowing';
  const isCycle3Step = progress.active && progress.mode === 'cycle_3step';

  const progressText = (() => {
    if (!progress.active) return null;
    if (progress.mode === 'chunk_shadowing') {
      const idx = Math.max(1, progress.currentChunkIndex + 1);
      if (progress.phase === 'echo_wait') {
        return `🎙️ 구절 ${idx}/${progress.totalChunks} · 따라 말하기 ${(progress.echoRemainingMs / 1000).toFixed(1)}s`;
      }
      return `🎙️ 구절 ${idx}/${progress.totalChunks} · 원어민 발화 중`;
    }
    if (progress.mode === 'cycle_3step') {
      if (progress.phase === 'ko_intro') return '🧠 3단 체화 1/3 · 한국어 의미 각인 (1.00x)';
      if (progress.phase === 'slow_target') return '🧠 3단 체화 2/3 · 타깃 느림 해부 (0.85x)';
      if (progress.phase === 'echo_wait') {
        return `🧠 3단 체화 · 따라 말하기 ${(progress.echoRemainingMs / 1000).toFixed(1)}s`;
      }
      return '🧠 3단 체화 3/3 · 타깃 원속도 리듬 고정';
    }
    return null;
  })();

  return (
    <div className="mds-polyglot-bar" role="region" aria-label="폴리글롯 3대 자동 체화 컨트롤 바">
      {/* Row A: Blind Recall Mode (3 toggles + Re-hide / Reveal all) */}
      <div className="mds-polyglot-row">
        <span className="mds-polyglot-label">인출 훈련</span>
        <div className="mds-chip-row">
          <button
            type="button"
            className={`mds-polyglot-btn ${blindMode === 'off' ? 'active' : ''}`}
            style={{
              backgroundColor: blindMode === 'off' ? '#D6E6F2' : '#EEF2F7',
            }}
            onClick={() => onChangeBlindMode('off')}
            aria-pressed={blindMode === 'off'}
          >
            👁️ 전체 보기
          </button>
          <button
            type="button"
            className={`mds-polyglot-btn ${blindMode === 'hide_target' ? 'active' : ''}`}
            style={{
              backgroundColor: blindMode === 'hide_target' ? '#FFE0EB' : '#EEF2F7',
            }}
            onClick={() => onChangeBlindMode('hide_target')}
            aria-pressed={blindMode === 'hide_target'}
          >
            🙈 원문 블라인드
          </button>
          <button
            type="button"
            className={`mds-polyglot-btn ${blindMode === 'hide_gloss' ? 'active' : ''}`}
            style={{
              backgroundColor: blindMode === 'hide_gloss' ? '#FFF3B0' : '#EEF2F7',
            }}
            onClick={() => onChangeBlindMode('hide_gloss')}
            aria-pressed={blindMode === 'hide_gloss'}
          >
            🙈 뜻 블라인드
          </button>

          {blindMode !== 'off' && (
            <>
              <button
                type="button"
                className="mds-polyglot-btn"
                style={{ backgroundColor: '#EDE0D4' }}
                onClick={onResetBlindReveals}
              >
                🔄 다시 가리기{revealedCount > 0 ? ` (${revealedCount})` : ''}
              </button>
              <button
                type="button"
                className="mds-polyglot-btn"
                style={{ backgroundColor: '#C7F2E3' }}
                onClick={onRevealAllBlind}
              >
                🔓 전체 공개
              </button>
            </>
          )}
        </div>
      </div>

      {/* Row B: Chunk Auto-Shadowing + Echo Silence + 3-Step Internalization Cycle */}
      <div className="mds-polyglot-row">
        <span className="mds-polyglot-label">자동 체화</span>
        <div className="mds-chip-row">
          {isShadowing ? (
            <button
              type="button"
              className="mds-polyglot-btn active"
              style={{ backgroundColor: '#FFCBC1' }}
              onClick={onStopTraining}
            >
              ■ 정지
            </button>
          ) : (
            <button
              type="button"
              className="mds-polyglot-btn"
              style={{ backgroundColor: '#C7F2E3' }}
              onClick={onStartChunkShadowing}
              disabled={totalChunks === 0}
            >
              ▶ 구절 섀도잉 ({totalChunks}구절)
            </button>
          )}

          <button
            type="button"
            className="mds-polyglot-btn"
            style={{ backgroundColor: '#D7E3FC' }}
            onClick={onCycleEchoSilence}
            aria-label="따라 말하기 에코 무음 간격 전환"
          >
            에코 {(echoSilenceMs / 1000).toFixed(1)}s
          </button>

          {isCycle3Step ? (
            <button
              type="button"
              className="mds-polyglot-btn active"
              style={{ backgroundColor: '#FFCBC1' }}
              onClick={onStopTraining}
            >
              ■ 3단 체화 정지
            </button>
          ) : (
            <button
              type="button"
              className="mds-polyglot-btn"
              style={{ backgroundColor: '#DFD3FF' }}
              onClick={onStart3StepCycle}
            >
              🧠 3단 체화 (한→느림→원속) · {selectedBlockId}
            </button>
          )}
        </div>
      </div>

      {progressText && (
        <div className="mds-shadowing-status-pill" role="status" aria-live="polite">
          <span>{progressText}</span>
          <button
            type="button"
            className="mds-polyglot-stop-mini"
            onClick={onStopTraining}
          >
            ■ 정지
          </button>
        </div>
      )}
    </div>
  );
}
