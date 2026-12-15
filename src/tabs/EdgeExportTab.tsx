import { useState } from 'react';
import {
  DEFAULT_EDGE_TTS_WORKER_URL,
  MDS_BLOCKS,
  type GenderSlot,
  type RenderedBlockPacket,
} from '../engine/mdsSpecs';
import type { LatinPronunciationMode } from '../engine/latinItalianP2gEngine';
import type { SpbEraMode } from '../engine/spbEkanyeP2gEngine';
import { pingEdgeWorker, type WorkerPingResult } from '../engine/edgeAudioService';
import type { EchoSilenceMs } from '../services/polyglotTrainingRunner';

interface EdgeExportTabProps {
  workerUrl: string;
  genders: Record<string, GenderSlot>;
  packets: Record<string, RenderedBlockPacket>;
  spbEraMode: SpbEraMode;
  spbClassicShchEnabled: boolean;
  spbEkanyeEnabled: boolean;
  latinMode: LatinPronunciationMode;
  interBlockSilenceMs: number;
  echoSilenceMs: EchoSilenceMs;
  cacheCount: number;
  cacheTotalBytes: number;
  isExporting: boolean;
  exportProgressText: string;
  onSaveWorkerUrl: (url: string) => void;
  onToggleGender: (blockId: string) => void;
  onToggleSpbEraMode: () => void;
  onToggleSpbClassicShch: () => void;
  onToggleSpbEkanye: () => void;
  onToggleLatinMode: () => void;
  onCycleEchoSilence: () => void;
  onPlayPacket: (blockId: string) => void;
  onClearCache: () => void;
  onExportMasterAudio: (
    blockIds: string[],
    format: 'mp3' | 'wav',
    cycle3StepFormat: boolean,
  ) => Promise<void>;
}

export function EdgeExportTab({
  workerUrl,
  genders,
  packets,
  spbEraMode,
  spbClassicShchEnabled,
  spbEkanyeEnabled,
  latinMode,
  interBlockSilenceMs,
  echoSilenceMs,
  cacheCount,
  cacheTotalBytes,
  isExporting,
  exportProgressText,
  onSaveWorkerUrl,
  onToggleGender,
  onToggleSpbEraMode,
  onToggleSpbClassicShch,
  onToggleSpbEkanye,
  onToggleLatinMode,
  onCycleEchoSilence,
  onPlayPacket,
  onClearCache,
  onExportMasterAudio,
}: EdgeExportTabProps) {
  const [urlDraft, setUrlDraft] = useState(workerUrl);
  const [pingResult, setPingResult] = useState<WorkerPingResult | null>(null);
  const [isPinging, setIsPinging] = useState(false);
  const [selectedExportIds, setSelectedExportIds] = useState<string[]>(
    MDS_BLOCKS.map((b) => b.id),
  );
  const [exportFormat, setExportFormat] = useState<'mp3' | 'wav'>('mp3');
  const [cycle3StepFormat, setCycle3StepFormat] = useState<boolean>(false);

  const handleRunPing = async () => {
    setIsPinging(true);
    setPingResult(null);
    const saved = urlDraft.trim() || DEFAULT_EDGE_TTS_WORKER_URL;
    onSaveWorkerUrl(saved);
    const res = await pingEdgeWorker(saved);
    setPingResult(res);
    setIsPinging(false);
  };

  const toggleExportBlock = (id: string) => {
    setSelectedExportIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <div className="mds-tab-stack">
      {/* Cloudflare Worker Settings & Live Ping */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#D6E6F2' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">Cloudflare Edge TTS 워커 · 실시간 Ping 점검</h2>
            <p className="mds-helper-text">
              POST {'{ text, voice }'} JSON 규격 · 속도 조절은 클라이언트 Audio playbackRate(preservesPitch=true)로만 처리합니다.
            </p>
          </div>
          <span className="mds-pastel-badge" style={{ backgroundColor: '#C7F2E3' }}>
            단일언어 Neural {MDS_BLOCKS.length}종 고정
          </span>
        </div>

        <input
          type="url"
          className="mds-text-input"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          placeholder={DEFAULT_EDGE_TTS_WORKER_URL}
          aria-label="Cloudflare Edge TTS Worker URL"
        />

        <div className="mds-action-row">
          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#C7F2E3' }}
            onClick={() => onSaveWorkerUrl(urlDraft)}
          >
            💾 주소 저장
          </button>
          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#FFF0C2' }}
            onClick={() => {
              setUrlDraft(DEFAULT_EDGE_TTS_WORKER_URL);
              onSaveWorkerUrl(DEFAULT_EDGE_TTS_WORKER_URL);
            }}
          >
            ↺ 기본 워커 복원
          </button>
          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#D6E6F2' }}
            onClick={() => void handleRunPing()}
            disabled={isPinging}
          >
            {isPinging ? '⏳ Ping 전송 중...' : '📡 실시간 워커 Ping 테스트'}
          </button>
        </div>

        {pingResult && (
          <div
            className="mds-ping-banner"
            style={{ backgroundColor: pingResult.ok ? '#C7F2E3' : '#FFCBC1' }}
          >
            {pingResult.ok ? '✅ ' : '⚠️ '}
            {pingResult.message}
          </div>
        )}
      </section>

      {/* Master Audio Export (MP3 / WAV) + Local Cache Stats */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#FFE4C4' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">마스터 오디오 병합 내보내기 (49블록 MP3 · WAV)</h2>
            <p className="mds-helper-text">
              선택한 블록들을 블록 간 무음 {(interBlockSilenceMs / 1000).toFixed(3)}s 간격으로 하나의 파일로 병합 다운로드합니다.
            </p>
          </div>
          <span className="mds-pastel-badge" style={{ backgroundColor: '#FFF0C2' }}>
            로컬 캐시 {cacheCount}건 · {(cacheTotalBytes / 1024).toFixed(1)} KB
          </span>
        </div>

        <div className="mds-chip-row mds-wrap-gap">
          <button
            type="button"
            className="mds-filter-chip"
            onClick={() => setSelectedExportIds(MDS_BLOCKS.map((b) => b.id))}
          >
            전체 {MDS_BLOCKS.length}
          </button>
          <button
            type="button"
            className="mds-filter-chip"
            onClick={() =>
              setSelectedExportIds(MDS_BLOCKS.filter((b) => b.group === 'standard').map((b) => b.id))
            }
          >
            표준 {MDS_BLOCKS.filter((b) => b.group === 'standard').length}
          </button>
          <button
            type="button"
            className="mds-filter-chip"
            onClick={() =>
              setSelectedExportIds(
                MDS_BLOCKS.filter((b) => b.group === 'dialect_regional').map((b) => b.id),
              )
            }
          >
            사투리·지역 {MDS_BLOCKS.filter((b) => b.group === 'dialect_regional').length}
          </button>
          <button
            type="button"
            className="mds-filter-chip"
            onClick={() =>
              setSelectedExportIds(
                MDS_BLOCKS.filter((b) => b.group === 'classical_p2g').map((b) => b.id),
              )
            }
          >
            고전·특수 P2G {MDS_BLOCKS.filter((b) => b.group === 'classical_p2g').length}
          </button>
          <button
            type="button"
            className={`mds-filter-chip ${exportFormat === 'mp3' ? 'active' : ''}`}
            style={exportFormat === 'mp3' ? { backgroundColor: '#C7F2E3' } : undefined}
            onClick={() => setExportFormat('mp3')}
          >
            포맷: MP3
          </button>
          <button
            type="button"
            className={`mds-filter-chip ${exportFormat === 'wav' ? 'active' : ''}`}
            style={exportFormat === 'wav' ? { backgroundColor: '#D6E6F2' } : undefined}
            onClick={() => setExportFormat('wav')}
          >
            포맷: WAV
          </button>
        </div>

        <div className="mds-polyglot-export-toggle">
          <button
            type="button"
            className={`mds-polyglot-btn ${!cycle3StepFormat ? 'active' : ''}`}
            style={{ backgroundColor: !cycle3StepFormat ? '#D6E6F2' : '#EEF2F7' }}
            onClick={() => setCycle3StepFormat(false)}
            aria-pressed={!cycle3StepFormat}
          >
            일반 순차 내보내기 (블록별 1회)
          </button>
          <button
            type="button"
            className={`mds-polyglot-btn ${cycle3StepFormat ? 'active' : ''}`}
            style={{ backgroundColor: cycle3StepFormat ? '#DFD3FF' : '#EEF2F7' }}
            onClick={() => setCycle3StepFormat((v) => !v)}
            aria-pressed={cycle3StepFormat}
          >
            🧠 3단 체화 사이클 포맷 (한→타깃→에코 {(echoSilenceMs / 1000).toFixed(1)}s→타깃 반복)
          </button>
          {cycle3StepFormat && (
            <button
              type="button"
              className="mds-polyglot-btn"
              style={{ backgroundColor: '#D7E3FC' }}
              onClick={onCycleEchoSilence}
            >
              에코 간격: {(echoSilenceMs / 1000).toFixed(1)}s
            </button>
          )}
        </div>

        <div className="mds-export-check-grid">
          {MDS_BLOCKS.map((spec) => {
            const checked = selectedExportIds.includes(spec.id);
            return (
              <button
                key={spec.id}
                type="button"
                className={`mds-export-check-chip ${checked ? 'checked' : ''}`}
                style={checked ? { backgroundColor: spec.pastelHex } : undefined}
                onClick={() => toggleExportBlock(spec.id)}
              >
                {checked ? '☑' : '☐'} {spec.gridSlot} {spec.deckTitle}
              </button>
            );
          })}
        </div>

        <div className="mds-action-row">
          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: cycle3StepFormat ? '#DFD3FF' : '#C7F2E3' }}
            disabled={isExporting || selectedExportIds.length === 0}
            onClick={() => void onExportMasterAudio(selectedExportIds, exportFormat, cycle3StepFormat)}
          >
            {isExporting
              ? `⏳ ${exportProgressText || '합성·병합 중...'}`
              : cycle3StepFormat
                ? `🧠 선택 ${selectedExportIds.length}블록 3단 체화 ${exportFormat.toUpperCase()} 다운로드`
                : `📤 선택 ${selectedExportIds.length}블록 마스터 ${exportFormat.toUpperCase()} 다운로드`}
          </button>
          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: '#FFCBC1' }}
            onClick={onClearCache}
            disabled={cacheCount === 0}
          >
            🗑️ 로컬 MP3 캐시 비우기
          </button>
        </div>
      </section>

      {/* P2G Options (G09 SPb Classic + G27 Latin Classical/Ecclesiastical) + 49-Block Voice Table */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#A2D2FF' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">49블록 전용 단일언어 화자 ID · 배속 규격표</h2>
            <p className="mds-helper-text">
              G09 SPb 불변 잠금(V9.1/V9.2), G34 타지크어(uz-UZ IPA P2G), N37~N49 신규 13블록(N48 라트비아어 ♀ 고정 · N49 리투아니아어 👑), G16 알제리 고역 EQ, G27 라틴어 토글 및 전 49블록 1·2순위 화자를 실시간 제어합니다.
            </p>
          </div>
          <div className="mds-chip-row">
            <button
              type="button"
              className="mds-pastel-btn"
              style={{ backgroundColor: '#F4C2C2' }}
              onClick={onToggleLatinMode}
            >
              G27 라틴: {latinMode === 'classical' ? '고전(기본)' : '교회'}
            </button>
            <button
              type="button"
              className="mds-pastel-btn"
              style={{ backgroundColor: spbEkanyeEnabled ? '#A8E6CF' : '#EDE0D4' }}
              onClick={onToggleSpbEkanye}
            >
              B07 정통 에까니예: {spbEkanyeEnabled ? 'ON (기본)' : 'OFF'}
            </button>
            <button
              type="button"
              className="mds-pastel-btn"
              style={{ backgroundColor: spbEraMode === 'classic1920' ? '#A2D2FF' : '#D6E6F2' }}
              onClick={onToggleSpbEraMode}
            >
              {spbEraMode === 'classic1920' ? '🏛️ 1920 고전 SPb (기본)' : '🏙️ 현대 SPb'}
            </button>
            <button
              type="button"
              className="mds-pastel-btn"
              style={{ backgroundColor: spbClassicShchEnabled ? '#A2D2FF' : '#EDE0D4' }}
              onClick={onToggleSpbClassicShch}
            >
              B07 고전 щ→шч: {spbClassicShchEnabled ? 'ON (기본)' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="mds-table-scroll">
          <table className="mds-spec-table">
            <thead>
              <tr>
                <th>블록</th>
                <th>언어 · 사투리 · 고전</th>
                <th>현재 활성 화자 ID</th>
                <th>배속</th>
                <th>동작</th>
              </tr>
            </thead>
            <tbody>
              {MDS_BLOCKS.map((spec) => {
                const pkt = packets[spec.id];
                const slot = genders[spec.id] ?? 'primary';
                const isGenderLocked = spec.genderLocked === 'female';
                return (
                  <tr key={spec.id}>
                    <td>
                      <span className="mds-pastel-badge" style={{ backgroundColor: spec.pastelHex }}>
                        {spec.gridSlot}
                      </span>
                    </td>
                    <td>
                      <strong>{spec.nameKo}</strong>
                      <div className="mds-muted-tag">{spec.nativeSubtitle}</div>
                    </td>
                    <td>
                      <code>{pkt?.voice ?? spec.primaryVoice}</code>
                      <div className="mds-muted-tag">
                        {isGenderLocked
                          ? `♀ 여성 고정: ${spec.primaryVoice}`
                          : `1순위: ${spec.primaryVoice} (${spec.primarySymbol}) / 2순위: ${spec.secondaryVoice} (${spec.secondarySymbol})`}
                      </div>
                    </td>
                    <td>{(pkt?.playbackRate ?? spec.defaultRate).toFixed(2)}x</td>
                    <td>
                      <div className="mds-card-actions">
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{
                            backgroundColor: isGenderLocked ? '#FFE4EC' : '#D6E6F2',
                            opacity: isGenderLocked ? 0.85 : 1,
                            cursor: isGenderLocked ? 'not-allowed' : 'pointer',
                          }}
                          disabled={isGenderLocked}
                          onClick={() => {
                            if (!isGenderLocked) onToggleGender(spec.id);
                          }}
                        >
                          {isGenderLocked ? '♀ 고정' : slot === 'primary' ? '2순위로' : '1순위로'}
                        </button>
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{ backgroundColor: spec.pastelHex }}
                          onClick={() => onPlayPacket(spec.id)}
                        >
                          ▶
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
