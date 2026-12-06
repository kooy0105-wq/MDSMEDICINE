import { useMemo, useState } from 'react';
import {
  MDS_BLOCKS,
  getBlockSpec,
  type FavoriteWordEntry,
  type GenderSlot,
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

interface VocabEtymologyScreenProps {
  selectedBlockId: string;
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
  const [familyFilter, setFamilyFilter] = useState<VocabFamilyFilter>('all');

  const filteredBlocks = useMemo(() => {
    if (familyFilter === 'all') return MDS_BLOCKS;
    return MDS_BLOCKS.filter((b) => b.regionFamily === familyFilter);
  }, [familyFilter]);

  const activeSpec = useMemo(() => {
    const inFiltered = filteredBlocks.find((b) => b.id === selectedBlockId);
    return inFiltered ?? filteredBlocks[0] ?? getBlockSpec(selectedBlockId);
  }, [filteredBlocks, selectedBlockId]);

  const profile = BLOCK_ETYMOLOGY_DB[activeSpec.id] ?? BLOCK_ETYMOLOGY_DB.B01;
  const activeSlot = genders[activeSpec.id] ?? 'primary';
  const activeVoice =
    activeSlot === 'primary' ? activeSpec.primaryVoice : activeSpec.secondaryVoice;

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
      romance: 0,
      turkic: 0,
    };
    for (const b of MDS_BLOCKS) {
      counts[b.regionFamily] += 1;
    }
    return counts;
  }, []);

  const getP2gTextForItem = (item: EtymologyVocabItem): string => {
    const rawForTts = item.ttsWord ?? item.word;
    return convertTextForBlockP2g(activeSpec.id, rawForTts, {
      spbEraMode,
      spbClassicShchEnabled,
      spbEkanyeEnabled,
      latinMode,
      isSnippet: true,
    }).primary;
  };

  const handleSpeakItem = (item: EtymologyVocabItem) => {
    const ttsText = getP2gTextForItem(item);
    onPlayVocabWord(
      `${activeSpec.id} 어휘 · ${item.word}`,
      ttsText,
      activeVoice,
      activeSpec.fallbackLang,
      activeSpec.defaultRate,
      Boolean(activeSpec.useSharpCrispEq),
    );
  };

  const handleFavoriteItem = (item: EtymologyVocabItem) => {
    const ttsText = getP2gTextForItem(item);
    onAddFavoriteWord({
      blockId: activeSpec.id,
      word: item.word,
      meaning: `${item.meaningKo} (${item.meaningEn})`,
      posLabel: item.originTag,
      posPastelHex: item.originHex,
      edgeTtsText: ttsText,
      voice: activeVoice,
      playbackRate: activeSpec.defaultRate,
    });
  };

  return (
    <div className="mds-tab-stack">
      {/* Top Panel: 7 Language Family Filters + B01~B25 Selector */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#FFF3B0' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">📖 25블록 어휘 · 언어군 · 어원 탐색기</h2>
            <p className="mds-helper-text">
              7대 어족 필터로 블록을 좁히고, 어휘 카드를 누르면 해당 블록의 Edge TTS + P2G 엔진으로 즉시 발화합니다.
            </p>
          </div>
          <span className="mds-pastel-badge" style={{ backgroundColor: '#FFF3B0' }}>
            25블록 어원 DB
          </span>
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

        {/* B01~B25 가로 스크롤 선택 바 */}
        <div className="mds-block-scroll-row" role="group" aria-label="B01~B25 어휘 블록 선택">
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
                <strong>{b.id}</strong> {b.deckTitle}
              </button>
            );
          })}
        </div>
      </section>

      {/* Lineage & Substrate Summary Card */}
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
              {activeSpec.id} · {activeSpec.nameKo}
            </span>
            <span className="mds-helper-text">{activeSpec.nativeSubtitle}</span>
          </div>
          <span className="mds-pastel-badge" style={{ backgroundColor: '#FFF3B0' }}>
            {activeVoice} · {activeSpec.defaultRate.toFixed(2)}x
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
      </section>

      {/* Etymology Vocabulary Cards */}
      <section className="mds-etym-grid" aria-label={`${activeSpec.id} 핵심 어휘 어원 카드`}>
        {profile.items.map((item) => {
          const isSaved = savedWordSet.has(item.word);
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
                    className="mds-etym-word-btn"
                    dir={activeSpec.isRtl ? 'rtl' : 'ltr'}
                    onClick={() => handleSpeakItem(item)}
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

              <div className="mds-row-between mds-wrap-gap">
                <span className="mds-helper-text">
                  P2G: <code>{getP2gTextForItem(item)}</code>
                </span>
                <div className="mds-row-gap">
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: activeSpec.pastelHex }}
                    onClick={() => handleSpeakItem(item)}
                  >
                    ▶ 발음
                  </button>
                  <button
                    type="button"
                    className="mds-mini-btn"
                    style={{ backgroundColor: isSaved ? '#D8F3DC' : '#FFF3B0' }}
                    onClick={() => handleFavoriteItem(item)}
                  >
                    {isSaved ? '★ 저장됨' : '★ 즐겨찾기'}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
