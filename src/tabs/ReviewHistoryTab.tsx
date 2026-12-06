import { useState } from 'react';
import {
  getBlockSpec,
  type FavoriteWordEntry,
  type ReviewHistoryEntry,
} from '../engine/mdsSpecs';

interface ReviewHistoryTabProps {
  reviewHistory: ReviewHistoryEntry[];
  favoriteWords: FavoriteWordEntry[];
  cachedKeyCount: number;
  onRestoreHistory: (entry: ReviewHistoryEntry, openGrammar?: boolean) => void;
  onReplayHistory: (entry: ReviewHistoryEntry) => void;
  onDeleteHistory: (id: string) => void;
  onPlayFavorite: (fav: FavoriteWordEntry) => void;
  onDeleteFavorite: (id: string) => void;
}

export function ReviewHistoryTab({
  reviewHistory,
  favoriteWords,
  cachedKeyCount,
  onRestoreHistory,
  onReplayHistory,
  onDeleteHistory,
  onPlayFavorite,
  onDeleteFavorite,
}: ReviewHistoryTabProps) {
  const [subTab, setSubTab] = useState<'history' | 'favorites'>('history');

  return (
    <div className="mds-tab-stack">
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#E3D5F9' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">복습 기록 · 즐겨찾기 단어장</h2>
            <p className="mds-helper-text">
              번역·합성 이력과 문법 시각화에서 저장한 단어들이 로컬 저장소에 영구 보관됩니다. (현재 세션 오디오 캐시 {cachedKeyCount}건)
            </p>
          </div>
          <div className="mds-chip-row">
            <button
              type="button"
              className={`mds-filter-chip ${subTab === 'history' ? 'active' : ''}`}
              style={subTab === 'history' ? { backgroundColor: '#E3D5F9' } : undefined}
              onClick={() => setSubTab('history')}
            >
              🕒 최근 번역·합성 이력 ({reviewHistory.length})
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${subTab === 'favorites' ? 'active' : ''}`}
              style={subTab === 'favorites' ? { backgroundColor: '#FFF0C2' } : undefined}
              onClick={() => setSubTab('favorites')}
            >
              ★ 즐겨찾기 단어장 ({favoriteWords.length})
            </button>
          </div>
        </div>
      </section>

      {subTab === 'history' ? (
        <section className="mds-panel" style={{ ['--card-pastel' as string]: '#E3D5F9' }}>
          {reviewHistory.length === 0 ? (
            <p className="mds-helper-text">
              아직 복습 이력이 없습니다. [언어·사투리 엔진] 또는 [실시간 음성] 탭에서 번역·재생하면 자동으로 기록됩니다.
            </p>
          ) : (
            <div className="mds-history-list">
              {reviewHistory.map((entry) => {
                const spec = getBlockSpec(entry.selectedBlockId);
                return (
                  <article key={entry.id} className="mds-history-item">
                    <div className="mds-row-between mds-wrap-gap">
                      <div className="mds-card-title-group">
                        <span className="mds-pastel-badge" style={{ backgroundColor: spec.pastelHex }}>
                          {spec.id} {spec.nameKo}
                        </span>
                        <span className="mds-muted-tag">
                          {new Date(entry.timestampMs).toLocaleString('ko-KR')}
                        </span>
                      </div>
                      <div className="mds-card-actions">
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{ backgroundColor: '#C7F2E3' }}
                          onClick={() => onReplayHistory(entry)}
                        >
                          ▶ 재생
                        </button>
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{ backgroundColor: '#FFE4C4' }}
                          onClick={() => onRestoreHistory(entry, false)}
                        >
                          엔진 복원
                        </button>
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{ backgroundColor: '#F9D5E5' }}
                          onClick={() => onRestoreHistory(entry, true)}
                        >
                          문법 보기
                        </button>
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{ backgroundColor: '#FFCBC1' }}
                          onClick={() => onDeleteHistory(entry.id)}
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                    <div className="mds-history-source">{entry.bundle.koreanText}</div>
                    <div
                      className={`mds-history-target ${spec.isRtl ? 'arabic-rtl' : ''}`}
                      dir={spec.isRtl ? 'rtl' : 'ltr'}
                    >
                      {entry.previewText}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <section className="mds-panel" style={{ ['--card-pastel' as string]: '#FFF0C2' }}>
          {favoriteWords.length === 0 ? (
            <p className="mds-helper-text">
              저장된 즐겨찾기 단어가 없습니다. [문법 시각화] 탭에서 아무 단어 캡슐을 탭한 뒤 [★ 즐겨찾기 추가]를 눌러 추가하세요.
            </p>
          ) : (
            <div className="mds-fav-grid">
              {favoriteWords.map((fav) => {
                const isRtl = fav.blockId !== 'KO' && getBlockSpec(fav.blockId).isRtl;
                const blockColor =
                  fav.blockId === 'KO'
                    ? '#FFE0EB'
                    : getBlockSpec(fav.blockId).pastelHex;
                return (
                  <article key={fav.id} className="mds-history-item">
                    <div className="mds-row-between">
                      <div className="mds-card-title-group">
                        <span className="mds-pastel-badge" style={{ backgroundColor: blockColor }}>
                          {fav.blockId}
                        </span>
                        <span
                          className="mds-pastel-badge"
                          style={{ backgroundColor: fav.posPastelHex }}
                        >
                          {fav.posLabel}
                        </span>
                      </div>
                      <div className="mds-card-actions">
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{ backgroundColor: '#C7F2E3' }}
                          onClick={() => onPlayFavorite(fav)}
                        >
                          🔊 발음
                        </button>
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{ backgroundColor: '#FFCBC1' }}
                          onClick={() => onDeleteFavorite(fav.id)}
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                    <div
                      className={`mds-fav-word ${isRtl ? 'arabic-rtl' : ''}`}
                      dir={isRtl ? 'rtl' : 'ltr'}
                    >
                      {fav.word}
                    </div>
                    <div className="mds-helper-text">
                      뜻: {fav.meaning} · 화자: {fav.voice}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
