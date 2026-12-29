import { useMemo, useState } from 'react';
import {
  MDS_BLOCKS,
  getBlockSpec,
  type FavoriteWordEntry,
  type GenderSlot,
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
} from '../engine/mdsSpecs';
import { convertTextForBlockP2g } from '../engine/p2gEngines';
import type { SpbEraMode } from '../engine/spbEkanyeP2gEngine';
import type { LatinPronunciationMode } from '../engine/latinItalianP2gEngine';
import {
  BLOCK_ETYMOLOGY_DB,
  VOCAB_FAMILY_FILTERS,
  type EtymologyVocabItem,
  type VocabFamilyFilter,
} from '../data/vocabEtymologyDb';
import {
  analyzeTranslatedSentenceRoots,
  type DynamicRootResult,
} from '../engines/dynamicRootFinderEngine';

type VocabExplorerMode = 'dynamic_roots' | 'static_db';

interface VocabEtymologyScreenProps {
  selectedBlockId: string;
  currentBundle: MultilingualSentenceBundle;
  packets: Record<string, RenderedBlockPacket>;
  genders: Record<string, GenderSlot>;
  favoriteWords: FavoriteWordEntry[];
  spbEraMode: SpbEraMode;
  spbClassicShchEnabled: boolean;
  spbEkanyeEnabled: boolean;
  latinMode: LatinPronunciationMode;
  onSelectBlock: (blockId: string) => void;
  onPlayVocabWord: (
    label: string,
    text: string,
    voice: string,
    fallbackLang: string,
    rate: number,
    useSharpCrispEq?: boolean,
  ) => void;
  onAddFavoriteWord: (entry: {
    blockId: string;
    word: string;
    meaning: string;
    posLabel: string;
    posPastelHex: string;
    edgeTtsText: string;
    voice: string;
    playbackRate: number;
  }) => void;
}

export function VocabEtymologyScreen({
  selectedBlockId,
  currentBundle,
  packets,
  genders,
  favoriteWords,
  spbEraMode,
  spbClassicShchEnabled,
  spbEkanyeEnabled,
  latinMode,
  onSelectBlock,
  onPlayVocabWord,
  onAddFavoriteWord,
}: VocabEtymologyScreenProps) {
  const [vocabMode, setVocabMode] = useState<VocabExplorerMode>('dynamic_roots');
  const [familyFilter, setFamilyFilter] = useState<VocabFamilyFilter>('all');

  const filteredBlocks = useMemo(() => {
    if (familyFilter === 'all') return MDS_BLOCKS;
    return MDS_BLOCKS.filter((b) => b.regionFamily === familyFilter);
  }, [familyFilter]);

  const activeSpec = useMemo(() => {
    const inFiltered = filteredBlocks.find((b) => b.id === selectedBlockId);
    return inFiltered ?? filteredBlocks[0] ?? getBlockSpec(selectedBlockId);
  }, [filteredBlocks, selectedBlockId]);

  const activePacket = packets[activeSpec.id];
  const profile = BLOCK_ETYMOLOGY_DB[activeSpec.id] ?? BLOCK_ETYMOLOGY_DB.B01;
  const activeSlot = activeSpec.genderLocked === 'female' ? 'primary' : (genders[activeSpec.id] ?? 'primary');
  const activeVoice =
    activeSlot === 'primary' ? activeSpec.primaryVoice : activeSpec.secondaryVoice;
  const activeRate = activePacket?.playbackRate ?? activeSpec.defaultRate;

  const dynamicRoots = useMemo(() => {
    if (!activePacket) return [];
    return analyzeTranslatedSentenceRoots(activeSpec.id, currentBundle, activePacket);
  }, [activeSpec.id, currentBundle, activePacket]);

  const savedWordSet = useMemo(() => {
    const set = new Set<string>();
    for (const fav of favoriteWords) {
      if (fav.blockId === activeSpec.id) set.add(fav.word);
    }
    return set;
  }, [activeSpec.id, favoriteWords]);

  const familyCounts = useMemo(() => {
    const counts: Record<VocabFamilyFilter, number> = {
      all: MDS_BLOCKS.length,
      uralic: 0,
      slavic: 0,
      germanic: 0,
      semitic: 0,
      indic: 0,
      sino_tibetan: 0,
      kra_dai: 0,
      austroasiatic: 0,
      romance: 0,
      turkic: 0,
      iranic: 0,
      hellenic: 0,
      baltic: 0,
      kartvelian: 0,
    };
    for (const b of MDS_BLOCKS) {
      counts[b.regionFamily] += 1;
    }
    return counts;
  }, []);

  const getP2gTextForSurface = (rawText: string): string => {
    return convertTextForBlockP2g(activeSpec.id, rawText, {
      spbEraMode,
      spbClassicShchEnabled,
      spbEkanyeEnabled,
      latinMode,
      isSnippet: true,
    }).primary;
  };

  const handleSpeakSurface = (surface: string, ttsOverride?: string) => {
    const ttsText = getP2gTextForSurface(ttsOverride ?? surface);
    onPlayVocabWord(
      `${activeSpec.id} 어휘 · ${surface}`,
      ttsText,
      activeVoice,
      activeSpec.fallbackLang,
      activeRate,
      Boolean(activeSpec.useSharpCrispEq),
    );
  };

  const handleFavoriteStaticItem = (item: EtymologyVocabItem) => {
    const ttsText = getP2gTextForSurface(item.ttsWord ?? item.word);
    onAddFavoriteWord({
      blockId: activeSpec.id,
      word: item.word,
      meaning: `${item.meaningKo} (${item.meaningEn})`,
      posLabel: item.originTag,
      posPastelHex: item.originHex,
      edgeTtsText: ttsText,
      voice: activeVoice,
      playbackRate: activeRate,
    });
  };

  const handleFavoriteDynamicRoot = (root: DynamicRootResult) => {
    const ttsText = getP2gTextForSurface(root.surface);
    onAddFavoriteWord({
      blockId: activeSpec.id,
      word: root.surface,
      meaning: `${root.meaningLabel} · ${root.rootForm}`,
      posLabel: root.rootFamily,
      posPastelHex: root.originHex,
      edgeTtsText: ttsText,
      voice: activeVoice,
      playbackRate: activeRate,
    });
  };

  return (
    <div className="mds-tab-stack">
      {/* Top Panel: Dynamic Root Finder Toggle + 7 Language Family Filters + B01~B25 Selector */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#FFF3B0' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">📖 49블록 어휘 · 뿌리찾기 · 어원 탐색기</h2>
            <p className="mds-helper-text">
              현재 번역 문장(프리셋·자유 입력 모두 지원)의 단어별 어근·유래·49블록 동원어를 실시간 분석하고 즉시 Edge TTS로 발화합니다.
            </p>
          </div>
          <span className="mds-pastel-badge" style={{ backgroundColor: '#FFF3B0' }}>
            {vocabMode === 'dynamic_roots'
              ? `실시간 뿌리찾기 · ${dynamicRoots.length}어절`
              : '49블록 대표 어원 DB'}
          </span>
        </div>

        {/* Mode Toggle: Dynamic Translated Sentence Root Finder (Default ON) vs Static DB */}
        <div className="mds-root-mode-row" role="group" aria-label="어휘 어원 탐색 모드 전환">
          <button
            type="button"
            className={`mds-filter-chip ${vocabMode === 'dynamic_roots' ? 'active' : ''}`}
            style={vocabMode === 'dynamic_roots' ? { backgroundColor: '#C4FAF8' } : undefined}
            onClick={() => setVocabMode('dynamic_roots')}
          >
            🌱 현재 번역 문장 뿌리찾기 (기본 ON)
          </button>
          <button
            type="button"
            className={`mds-filter-chip ${vocabMode === 'static_db' ? 'active' : ''}`}
            style={vocabMode === 'static_db' ? { backgroundColor: '#FFE4C4' } : undefined}
            onClick={() => setVocabMode('static_db')}
          >
            📚 블록 대표 어원 사전
          </button>
        </div>

        {/* 7대 어족 필터 */}
        <div className="mds-filter-row" role="group" aria-label="7대 어족 필터">
          {VOCAB_FAMILY_FILTERS.map((fam) => {
            const active = familyFilter === fam.id;
            const label =
              fam.id === 'all'
                ? `${fam.labelKo} ${familyCounts.all}`
                : `${fam.labelKo} ${familyCounts[fam.id]}`;
            return (
              <button
                key={fam.id}
                type="button"
                className={`mds-filter-chip ${active ? 'active' : ''}`}
                style={active ? { backgroundColor: fam.pastelHex } : undefined}
                onClick={() => {
                  setFamilyFilter(fam.id);
                  if (fam.id !== 'all') {
                    const firstInFam = MDS_BLOCKS.find((b) => b.regionFamily === fam.id);
                    if (firstInFam) onSelectBlock(firstInFam.id);
                  }
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* G01~G36 · N37~N49 가로 스크롤 선택 바 */}
        <div className="mds-block-scroll-row" role="group" aria-label="G01~N49 어휘 블록 선택">
          {filteredBlocks.map((b) => {
            const isSelected = b.id === activeSpec.id;
            return (
              <button
                key={b.id}
                type="button"
                className={`mds-block-pill ${isSelected ? 'active' : ''}`}
                style={{ backgroundColor: b.pastelHex }}
                onClick={() => onSelectBlock(b.id)}
              >
                <strong>{b.gridSlot}</strong> {b.deckTitle}
              </button>
            );
          })}
        </div>
      </section>

      {/* Lineage & Current Sentence Summary Card */}
      <section
        className="mds-panel"
        style={{ ['--card-pastel' as string]: activeSpec.pastelHex }}
      >
        <div className="mds-row-between mds-wrap-gap">
          <div className="mds-row-gap">
            <span
              className="mds-pastel-badge"
              style={{ backgroundColor: activeSpec.pastelHex }}
            >
              {activeSpec.gridSlot} · {activeSpec.nameKo}
            </span>
            <span className="mds-helper-text">{activeSpec.nativeSubtitle}</span>
          </div>
          <span className="mds-pastel-badge" style={{ backgroundColor: '#FFF3B0' }}>
            {activeVoice} · {activeRate.toFixed(2)}x
            {activeSpec.useSharpCrispEq ? ' · ⚡ EQ' : ''}
          </span>
        </div>

        <div className="mds-etym-lineage-box">
          <div className="mds-etym-lineage-row">
            <span className="mds-etym-lineage-label">🌳 언어군 계보</span>
            <strong className="mds-etym-lineage-value">{profile.familyTree}</strong>
          </div>
          <div className="mds-etym-lineage-row">
            <span className="mds-etym-lineage-label">🧬 기층·차용어</span>
            <span className="mds-etym-lineage-sub">{profile.substrates}</span>
          </div>
        </div>

        {vocabMode === 'dynamic_roots' && activePacket && (
          <div className="mds-root-sentence-box">
            <div className="mds-row-between mds-wrap-gap">
              <span className="mds-etym-lineage-label">
                🌱 현재 분석 중인 번역 문장 ({currentBundle.titleKo})
              </span>
              <button
                type="button"
                className="mds-mini-btn"
                style={{ backgroundColor: activeSpec.pastelHex }}
                onClick={() =>
                  onPlayVocabWord(
                    `${activeSpec.id} 전체 문장`,
                    activePacket.edgeTtsInputText,
                    activeVoice,
                    activeSpec.fallbackLang,
                    activeRate,
                    Boolean(activeSpec.useSharpCrispEq),
                  )
                }
              >
                ▶ 전체 문장 듣기
              </button>
            </div>
            <div
              className={`mds-root-sentence-text ${activeSpec.isRtl ? 'arabic-rtl' : ''}`}
              dir={activeSpec.isRtl ? 'rtl' : 'ltr'}
            >
              {activePacket.displayText}
            </div>
            <span className="mds-helper-text">원문(KO): {currentBundle.koreanText}</span>
          </div>
        )}
      </section>

      {/* Dynamic Translated Sentence Root Finder Cards */}
      {vocabMode === 'dynamic_roots' ? (
        <section
          className="mds-etym-grid"
          aria-label={`${activeSpec.id} 현재 번역 문장 단어 뿌리찾기 카드`}
        >
          {dynamicRoots.map((root) => {
            const isSaved = savedWordSet.has(root.surface);
            const p2gPreview = getP2gTextForSurface(root.surface);
            return (
              <article
                key={`${activeSpec.id}_dyn_${root.normalized}`}
                className="mds-panel mds-etym-card"
                style={{ ['--card-pastel' as string]: root.originHex }}
              >
                <div className="mds-row-between mds-wrap-gap">
                  <div className="mds-etym-head">
                    <button
                      type="button"
                      className={`mds-etym-word-btn ${activeSpec.isRtl ? 'arabic-rtl' : ''}`}
                      dir={activeSpec.isRtl ? 'rtl' : 'ltr'}
                      onClick={() => handleSpeakSurface(root.surface)}
                      title="터치하여 Edge TTS 발음 듣기"
                    >
                      {root.surface}
                    </button>
                    <div className="mds-etym-meaning">
                      <strong>{root.meaningLabel}</strong>
                    </div>
                  </div>

                  <span
                    className="mds-pastel-badge mds-etym-origin-badge"
                    style={{ backgroundColor: root.originHex }}
                  >
                    {root.rootFamily}
                  </span>
                </div>

                <div className="mds-root-form-pill">🌱 어근: {root.rootForm}</div>

                {root.cognateLinks.length > 0 && (
                  <div className="mds-root-cognate-row" aria-label="25블록 동원어 연결">
                    {root.cognateLinks.map((link) => (
                      <span key={link} className="mds-root-cognate-chip">
                        ↔ {link}
                      </span>
                    ))}
                  </div>
                )}

                <p className="mds-etym-note">{root.explanation}</p>

                <div className="mds-row-between mds-wrap-gap">
                  <span className="mds-helper-text">
                    P2G: <code>{p2gPreview}</code>
                  </span>
                  <div className="mds-row-gap">
                    <button
                      type="button"
                      className="mds-mini-btn"
                      style={{ backgroundColor: activeSpec.pastelHex }}
                      onClick={() => handleSpeakSurface(root.surface)}
                    >
                      ▶ 발음
                    </button>
                    <button
                      type="button"
                      className="mds-mini-btn"
                      style={{ backgroundColor: isSaved ? '#D8F3DC' : '#FFF3B0' }}
                      onClick={() => handleFavoriteDynamicRoot(root)}
                    >
                      {isSaved ? '★ 저장됨' : '★ 즐겨찾기'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        /* Static 25-Block Representative Etymology Dictionary */
        <section className="mds-etym-grid" aria-label={`${activeSpec.id} 핵심 어휘 어원 카드`}>
          {profile.items.map((item) => {
            const isSaved = savedWordSet.has(item.word);
            const p2gPreview = getP2gTextForSurface(item.ttsWord ?? item.word);
            return (
              <article
                key={`${activeSpec.id}_${item.word}`}
                className="mds-panel mds-etym-card"
                style={{ ['--card-pastel' as string]: item.originHex }}
              >
                <div className="mds-row-between mds-wrap-gap">
                  <div className="mds-etym-head">
                    <button
                      type="button"
                      className={`mds-etym-word-btn ${activeSpec.isRtl ? 'arabic-rtl' : ''}`}
                      dir={activeSpec.isRtl ? 'rtl' : 'ltr'}
                      onClick={() => handleSpeakSurface(item.word, item.ttsWord)}
                      title="터치하여 Edge TTS 발음 듣기"
                    >
                      {item.word}
                    </button>
                    <div className="mds-etym-meaning">
                      <strong>{item.meaningKo}</strong>
                      <span className="mds-etym-en">· {item.meaningEn}</span>
                    </div>
                  </div>

                  <span
                    className="mds-pastel-badge mds-etym-origin-badge"
                    style={{ backgroundColor: item.originHex }}
                  >
                    {item.originTag}
                  </span>
                </div>

                <p className="mds-etym-note">{item.etymologyNote}</p>

                {(item.pieRoot ||
                  item.protoItalic ||
                  item.soundLaws ||
                  item.italicCognates ||
                  item.germanicDutchCognates ||
                  item.semanticEvolution) && (
                  <div
                    className="mds-etym-lineage-box"
                    style={{ marginTop: '8px', marginBottom: '8px', fontSize: '0.84rem' }}
                    data-testid={`vocab_academic_etym_${activeSpec.id}_${item.word}`}
                  >
                    {item.pieRoot && (
                      <div className="mds-etym-lineage-row">
                        <span className="mds-etym-lineage-label">🌱 PIE 어근</span>
                        <span className="mds-etym-lineage-sub">{item.pieRoot}</span>
                      </div>
                    )}
                    {item.protoItalic && (
                      <div className="mds-etym-lineage-row">
                        <span className="mds-etym-lineage-label">🏛️ 이탈리아조어</span>
                        <span className="mds-etym-lineage-sub">{item.protoItalic}</span>
                      </div>
                    )}
                    {item.soundLaws && (
                      <div className="mds-etym-lineage-row">
                        <span className="mds-etym-lineage-label">🔊 음운 법칙</span>
                        <span className="mds-etym-lineage-sub">{item.soundLaws}</span>
                      </div>
                    )}
                    {item.italicCognates && (
                      <div className="mds-etym-lineage-row">
                        <span className="mds-etym-lineage-label">🏺 이탈리아 동계</span>
                        <span className="mds-etym-lineage-sub">{item.italicCognates}</span>
                      </div>
                    )}
                    {item.germanicDutchCognates && (
                      <div className="mds-etym-lineage-row">
                        <span className="mds-etym-lineage-label">🌷 게르만·네덜란드</span>
                        <span className="mds-etym-lineage-sub">{item.germanicDutchCognates}</span>
                      </div>
                    )}
                    {item.semanticEvolution && (
                      <div className="mds-etym-lineage-row">
                        <span className="mds-etym-lineage-label">📖 어원·의미분화</span>
                        <span className="mds-etym-lineage-sub">{item.semanticEvolution}</span>
                      </div>
                    )}
                    {item.deVaanRef && (
                      <div className="mds-etym-lineage-row">
                        <span className="mds-etym-lineage-label">📚 검증 출처</span>
                        <span className="mds-etym-lineage-sub">
                          <em>{item.deVaanRef}</em>
                        </span>
                      </div>
                    )}
                  </div>
                )}

                <div className="mds-row-between mds-wrap-gap">
                  <span className="mds-helper-text">
                    P2G: <code>{p2gPreview}</code>
                  </span>
                  <div className="mds-row-gap">
                    <button
                      type="button"
                      className="mds-mini-btn"
                      style={{ backgroundColor: activeSpec.pastelHex }}
                      onClick={() => handleSpeakSurface(item.word, item.ttsWord)}
                    >
                      ▶ 발음
                    </button>
                    <button
                      type="button"
                      className="mds-mini-btn"
                      style={{ backgroundColor: isSaved ? '#D8F3DC' : '#FFF3B0' }}
                      onClick={() => handleFavoriteStaticItem(item)}
                    >
                      {isSaved ? '★ 저장됨' : '★ 즐겨찾기'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
