// MDSMEDICINE · 쥐룡기어 V1.05 — MDMEDICINE V1.09 스타일 실시간 음성 코치 탭
// - 상단 바: 표준 한국어(ko-KR) · 영어(en-US) 원터치 재생 & MP3 다운로드 4종 버튼
// - 49블록(G01~N49) 가로 스크롤 칩 선택기
// - 중앙 원형 마이크 비주얼라이저 + 대형 원터치 토글 버튼 (모바일 키보드 포커스 완전 분리)
// - 원탭 사투리 발화 시범 카드 4종 (즉시 7단계 DSP Dry Audio 발화)
// - 최근 음성 전사 입력(최대 10건) + 채팅형 말풍선 사투리 연습 기록 (우측 사용자 / 좌측 쥐룡기어 코치)

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AUX_VOICES,
  MDS_BLOCKS,
  getBlockSpec,
  type LiveTranscriptEntry,
  type MultilingualSentenceBundle,
  type RenderedBlockPacket,
} from '../engine/mdsSpecs';
import { triggerBlobDownload } from '../engine/edgeAudioService';
import {
  buildCachedVoiceMp3Blob,
  speakWithFiveLayerDspPipeline,
} from '../engines/voiceDsp/edgeFiveLayerPipeline';
import {
  getVoiceDspProfileForBlock,
  VoiceAudioCoordinator,
} from '../engines/voiceDsp/mdmedicineVoiceDsp';
import type { PomorEngine } from '../engines/regional/pomorOkanyeSynthEngine';

interface SpeechRecognitionResultLike {
  0: { transcript: string };
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

type VoiceCoachPhase = 'idle' | 'listening' | 'speaking';

interface DemoSentenceItem {
  id: string;
  badge: string;
  title: string;
  koText: string;
  enHint: string;
}

const ONE_TAP_DEMO_CARDS: DemoSentenceItem[] = [
  {
    id: 'demo_greeting',
    badge: '인사·응대',
    title: '정중한 첫인사 & 도움 요청',
    koText: '형님 안녕하십니까? 오늘 무엇을 도와드릴까요?',
    enHint: 'Hello brother, how can I help you today?',
  },
  {
    id: 'demo_bakery',
    badge: '일상·빵집',
    title: '따뜻한 빵과 도넛 감탄',
    koText: '지금 이 빵집의 따뜻한 빵과 신선한 도넛이 정말 맛있습니다.',
    enHint: 'Right now the warm bread and fresh donuts at this bakery are delicious.',
  },
  {
    id: 'demo_arctic',
    badge: '자연·백해',
    title: '바닷가 겨울 하늘 감상',
    koText: '지금 백해 바닷가는 매우 춥지만 하늘은 놀라울 만큼 맑습니다.',
    enHint: 'Right now it is very cold by the White Sea, yet the sky is amazingly clear.',
  },
  {
    id: 'demo_travel',
    badge: '여행·회화',
    title: '따뜻한 차와 길 안내',
    koText: '창가에서 따뜻한 차를 마시며 오늘 갈 길을 천천히 이야기합시다.',
    enHint: 'Let us drink warm tea by the window and talk calmly about the road ahead.',
  },
];

export interface LiveVoiceTabProps {
  selectedBlockId: string;
  currentBundle: MultilingualSentenceBundle;
  packets: Record<string, RenderedBlockPacket>;
  liveHistory: LiveTranscriptEntry[];
  isTranslating: boolean;
  isAnyPlaying: boolean;
  workerUrl: string;
  pomorEngine?: PomorEngine;
  onSelectTargetBlock: (blockId: string) => void;
  onTranslateAndSpeakLive: (transcript: string, targetBlockId: string) => Promise<void>;
  onSpeakWithDsp: (
    blockId: string,
    ttsText: string,
    voiceId: string,
    rate?: number,
    label?: string,
  ) => Promise<void>;
  onStopPlayback: () => void;
  onDeleteLiveHistory: (id: string) => void;
  onClearLiveHistory: () => void;
}

function formatVoiceShortName(voiceId: string): string {
  return voiceId.replace(/Neural$/i, '');
}

export function LiveVoiceTab({
  selectedBlockId,
  currentBundle,
  packets,
  liveHistory,
  isTranslating,
  isAnyPlaying,
  workerUrl,
  pomorEngine = 'uk',
  onSelectTargetBlock,
  onTranslateAndSpeakLive,
  onSpeakWithDsp,
  onStopPlayback,
  onDeleteLiveHistory,
  onClearLiveHistory,
}: LiveVoiceTabProps) {
  const [speechLang, setSpeechLang] = useState<'ko-KR' | 'en-US'>('ko-KR');
  const [isListening, setIsListening] = useState(false);
  const [isLocalSpeaking, setIsLocalSpeaking] = useState(false);
  const [isDownloadingMp3, setIsDownloadingMp3] = useState<'ko' | 'en' | null>(null);
  const [showManualInput, setShowManualInput] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [liveStatus, setLiveStatus] = useState(
    '중앙 마이크 버튼을 눌러 말씀하시면 즉시 타겟 블록 사투리 Dry 음성(7-Stage DSP)으로 출력됩니다.',
  );

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const transcriptLatestRef = useRef<string>('');
  const hadMicErrorRef = useRef<boolean>(false);

  const speechCtor: SpeechRecognitionCtor | null =
    typeof window !== 'undefined'
      ? ((window as unknown as {
          SpeechRecognition?: SpeechRecognitionCtor;
          webkitSpeechRecognition?: SpeechRecognitionCtor;
        }).SpeechRecognition ??
          (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionCtor })
            .webkitSpeechRecognition ??
          null)
      : null;

  useEffect(() => {
    transcriptLatestRef.current = transcript;
  }, [transcript]);

  useEffect(() => {
    return () => {
      VoiceAudioCoordinator.getInstance().stopAll();
      recognitionRef.current = null;
    };
  }, []);

  const targetSpec = getBlockSpec(selectedBlockId);
  const targetPacket = packets[selectedBlockId];
  const activeDspProfile = useMemo(
    () =>
      getVoiceDspProfileForBlock(selectedBlockId, {
        pomorEngine: selectedBlockId === 'N43' ? pomorEngine : undefined,
      }),
    [selectedBlockId, pomorEngine],
  );

  const isDryAudioSpeaking = isLocalSpeaking || isAnyPlaying || isTranslating;
  const coachPhase: VoiceCoachPhase = isListening
    ? 'listening'
    : isDryAudioSpeaking
      ? 'speaking'
      : 'idle';

  const recentTenInputs = useMemo(() => liveHistory.slice(0, 10), [liveHistory]);

  const activeKoText = (currentBundle.koreanText || transcript || ONE_TAP_DEMO_CARDS[0].koText).trim();
  const activeEnText = (currentBundle.englishUsText || ONE_TAP_DEMO_CARDS[0].enHint).trim();

  const blurMobileKeyboard = () => {
    if (typeof document !== 'undefined') {
      const active = document.activeElement as HTMLElement | null;
      if (active && typeof active.blur === 'function') {
        active.blur();
      }
    }
  };

  const handleStopAllAudioAndMic = () => {
    VoiceAudioCoordinator.getInstance().stopAll();
    onStopPlayback();
    setIsListening(false);
    setIsLocalSpeaking(false);
    setLiveStatus('재생 및 마이크 수음을 정지했습니다.');
  };

  const handlePlayStandardVoice = async (lang: 'ko' | 'en') => {
    blurMobileKeyboard();
    const text = lang === 'ko' ? activeKoText : activeEnText;
    if (!text) return;
    const voice = lang === 'ko' ? AUX_VOICES.koPrimary : 'en-US-JennyNeural';
    const label = lang === 'ko' ? '🇰🇷 표준 한국어 (ko-KR)' : '🇺🇸 표준 영어 (en-US)';
    onStopPlayback();
    setIsListening(false);
    setIsLocalSpeaking(true);
    setLiveStatus(`${label} 7-Stage DSP 출력 중...`);
    try {
      await speakWithFiveLayerDspPipeline({
        text,
        voice,
        blockId: lang === 'ko' ? 'KO' : 'EN',
        rateMultiplier: 1.0,
        workerUrl,
        onStatusNotice: (msg) => setLiveStatus(`${label} · ${msg}`),
      });
    } finally {
      setIsLocalSpeaking(false);
    }
  };

  const handleDownloadStandardMp3 = async (lang: 'ko' | 'en') => {
    blurMobileKeyboard();
    if (isDownloadingMp3) return;
    const text = lang === 'ko' ? activeKoText : activeEnText;
    if (!text) return;
    const voice = lang === 'ko' ? AUX_VOICES.koPrimary : 'en-US-JennyNeural';
    setIsDownloadingMp3(lang);
    setLiveStatus(
      lang === 'ko'
        ? '⬇️ 표준 한국어(ko-KR) MP3 생성 중...'
        : '⬇️ 표준 영어(en-US) MP3 생성 중...',
    );
    try {
      const blob = await buildCachedVoiceMp3Blob(
        text,
        voice,
        lang === 'ko' ? 'KO' : 'EN',
        1.0,
        workerUrl,
      );
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      triggerBlobDownload(blob, `jiryong_v105_${lang}_${stamp}.mp3`);
      setLiveStatus(
        lang === 'ko'
          ? '✅ 한국어(ko-KR) MP3 다운로드가 완료되었습니다.'
          : '✅ 영어(en-US) MP3 다운로드가 완료되었습니다.',
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLiveStatus(`MP3 추출 오류: ${msg}`);
    } finally {
      setIsDownloadingMp3(null);
    }
  };

  const handleMainMicCoachButton = () => {
    // 모바일 키보드 강제 팝업 차단: 마이크 버튼 탭 시 어떤 입력창도 포커스하지 않고 기존 포커스 해제
    blurMobileKeyboard();

    const coordinator = VoiceAudioCoordinator.getInstance();

    if (coachPhase === 'speaking') {
      handleStopAllAudioAndMic();
      return;
    }

    if (coachPhase === 'listening') {
      coordinator.stopMicOnly();
      setIsListening(false);
      setLiveStatus('마이크 수음을 종료했습니다. 인식된 문장을 변환합니다...');
      return;
    }

    // 대기 → 수음 시작: 기존 재생 즉시 정지(엄격한 상호배제)
    onStopPlayback();
    coordinator.stopPlaybackOnly();
    hadMicErrorRef.current = false;

    if (!speechCtor) {
      setLiveStatus(
        '현재 브라우저에서 온디바이스 Web Speech STT를 지원하지 않습니다. 아래 [원탭 시범 카드] 또는 [직접 텍스트 입력]을 이용해 주세요.',
      );
      return;
    }

    const rec = new speechCtor();
    rec.lang = speechLang;
    rec.continuous = false;
    rec.interimResults = true;
    let finalText = '';

    rec.onresult = (event) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalText = combined;
        }
      }
      const trimmed = combined.trim();
      transcriptLatestRef.current = trimmed;
      setTranscript(trimmed);
    };

    rec.onerror = (event) => {
      hadMicErrorRef.current = true;
      coordinator.clearMicSession(rec);
      setIsListening(false);
      const code = event.error || 'unknown';
      setLiveStatus(
        code === 'not-allowed' || code === 'service-not-allowed'
          ? '마이크 권한이 거부되었습니다. 브라우저 마이크 권한을 허용하거나 아래 시범 카드를 탭해 연습하세요.'
          : `마이크 수음이 중단되었습니다 (${code}). 다시 마이크 버튼을 눌러 말씀해 주세요.`,
      );
    };

    rec.onend = () => {
      coordinator.clearMicSession(rec);
      setIsListening(false);
      if (hadMicErrorRef.current) return;
      const spoken = (finalText || transcriptLatestRef.current).trim();
      if (!spoken) {
        setLiveStatus('인식된 음성이 없습니다. 다시 마이크 버튼을 눌러 또렷하게 말씀해 주세요.');
        return;
      }
      setLiveStatus(
        `인식 완료: "${spoken}" → ${targetSpec.gridSlot} ${targetSpec.nameKo} 번역 및 Dry Audio(7-Stage DSP) 자동 출력 중...`,
      );
      setIsLocalSpeaking(true);
      void onTranslateAndSpeakLive(spoken, selectedBlockId).finally(() => {
        setIsLocalSpeaking(false);
      });
    };

    recognitionRef.current = rec;
    coordinator.registerMicSession(rec);
    try {
      rec.start();
      setIsListening(true);
      setLiveStatus('온디바이스 마이크 수음 중 - 말씀하세요');
    } catch {
      coordinator.clearMicSession(rec);
      setIsListening(false);
      setLiveStatus('마이크 장치를 시작할 수 없습니다. 잠시 후 다시 시도해 주세요.');
    }
  };

  const handleRunDemoCard = async (demo: DemoSentenceItem) => {
    blurMobileKeyboard();
    VoiceAudioCoordinator.getInstance().stopMicOnly();
    setIsListening(false);
    setTranscript(demo.koText);
    transcriptLatestRef.current = demo.koText;
    setIsLocalSpeaking(true);
    setLiveStatus(
      `🎯 시범 문장 [${demo.badge}] → ${targetSpec.gridSlot} ${targetSpec.nameKo} 7-Stage DSP Dry 음성 출력 중...`,
    );
    try {
      await onTranslateAndSpeakLive(demo.koText, selectedBlockId);
    } finally {
      setIsLocalSpeaking(false);
    }
  };

  const handleReplayCoachEntry = async (entry: LiveTranscriptEntry) => {
    blurMobileKeyboard();
    const spec = getBlockSpec(entry.targetBlockId);
    const pkt = packets[entry.targetBlockId];
    const voiceId = entry.voiceId || pkt?.voice || spec.primaryVoice;
    const ttsText = entry.respellText || entry.translatedDisplay;
    const rate = entry.playbackRate ?? pkt?.playbackRate ?? spec.defaultRate;
    setIsLocalSpeaking(true);
    setLiveStatus(`🔊 ${spec.gridSlot} ${spec.nameKo} 다시 듣기 (7-Stage DSP)...`);
    try {
      await onSpeakWithDsp(
        entry.targetBlockId,
        ttsText,
        voiceId,
        rate,
        `${spec.gridSlot} ${spec.nameKo}`,
      );
    } finally {
      setIsLocalSpeaking(false);
    }
  };

  const handleManualSubmit = async () => {
    const clean = transcript.trim();
    if (!clean || isTranslating) return;
    blurMobileKeyboard();
    setIsLocalSpeaking(true);
    setLiveStatus(`"${clean}" → ${targetSpec.gridSlot} ${targetSpec.nameKo} 번역·7-Stage DSP 발화 중...`);
    try {
      await onTranslateAndSpeakLive(clean, selectedBlockId);
    } finally {
      setIsLocalSpeaking(false);
    }
  };

  const activeTargetVoiceBadge = useMemo(() => {
    if (!targetPacket) return `${formatVoiceShortName(targetSpec.primaryVoice)} · 7-Stage DSP`;
    const engineTag =
      selectedBlockId === 'N43'
        ? pomorEngine === 'bg'
          ? '🇧🇬 bg-BG'
          : pomorEngine === 'uk'
            ? '🇺🇦 uk-UA'
            : '🇷🇺 ru-RU'
        : targetSpec.gridSlot;
    return `${engineTag} · ${formatVoiceShortName(targetPacket.voice)} · ${activeDspProfile.label}`;
  }, [targetPacket, targetSpec, selectedBlockId, pomorEngine, activeDspProfile.label]);

  return (
    <div className="mds-tab-stack" data-testid="mdmedicine_live_voice_tab">
      {/* 1. 상단 바: 표준 한국어(ko-KR) · 영어(en-US) 원터치 재생 & MP3 다운로드 4종 버튼 */}
      <section className="mds-panel mds-voice-topbar" style={{ ['--card-pastel' as string]: '#D6ECFF' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">🎙️ 실시간 사투리 · 한·영 음성 코치 (7-Stage DSP)</h2>
            <p className="mds-helper-text">
              IndexedDB 로컬 캐시 · Edge TTS 5계층 파이프라인 · Active-Voice -16dBFS · Tanh 리미터 적용
            </p>
          </div>
          <span className="mds-voice-dsp-pill">🎚️ {activeDspProfile.label}</span>
        </div>

        <div className="mds-voice-std-bar" role="group" aria-label="표준 한국어 영어 재생 및 MP3 다운로드">
          <button
            type="button"
            className="mds-voice-std-btn btn-ko"
            onClick={() => void handlePlayStandardVoice('ko')}
            data-testid="voice_top_ko_play_btn"
          >
            ▶ 한국어 (ko-KR)
          </button>
          <button
            type="button"
            className="mds-voice-std-btn btn-ko-dl"
            disabled={isDownloadingMp3 !== null}
            onClick={() => void handleDownloadStandardMp3('ko')}
            data-testid="voice_top_ko_mp3_btn"
          >
            {isDownloadingMp3 === 'ko' ? '⏳ 생성 중...' : '⬇ 한국어 MP3'}
          </button>
          <button
            type="button"
            className="mds-voice-std-btn btn-en"
            onClick={() => void handlePlayStandardVoice('en')}
            data-testid="voice_top_en_play_btn"
          >
            ▶ English (en-US)
          </button>
          <button
            type="button"
            className="mds-voice-std-btn btn-en-dl"
            disabled={isDownloadingMp3 !== null}
            onClick={() => void handleDownloadStandardMp3('en')}
            data-testid="voice_top_en_mp3_btn"
          >
            {isDownloadingMp3 === 'en' ? '⏳ 생성 중...' : '⬇ English MP3'}
          </button>
        </div>
      </section>

      {/* 2. 49블록(G01~N49) 가로 스크롤 집중 연습 블록 선택기 */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: targetSpec.pastelHex }}>
        <div className="mds-row-between mds-wrap-gap">
          <strong className="mds-voice-subhead">
            🎯 집중 연습 블록 선택 (49블록 · 현재: {targetSpec.flag ?? ''} {targetSpec.gridSlot} {targetSpec.nameKo})
          </strong>
          <div className="mds-chip-row">
            <button
              type="button"
              className={`mds-filter-chip ${speechLang === 'ko-KR' ? 'active' : ''}`}
              style={speechLang === 'ko-KR' ? { backgroundColor: '#FFE0EB' } : undefined}
              onClick={() => setSpeechLang('ko-KR')}
              data-testid="voice_stt_lang_ko_btn"
            >
              수음: 한국어
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${speechLang === 'en-US' ? 'active' : ''}`}
              style={speechLang === 'en-US' ? { backgroundColor: '#D6ECFF' } : undefined}
              onClick={() => setSpeechLang('en-US')}
              data-testid="voice_stt_lang_en_btn"
            >
              수음: English
            </button>
          </div>
        </div>

        <div
          className="mds-chip-scroll mds-voice-49-strip"
          aria-label="49블록 집중 연습 선택기"
          data-testid="voice_49block_selector"
        >
          {MDS_BLOCKS.map((spec) => {
            const active = spec.id === selectedBlockId;
            return (
              <button
                key={spec.id}
                type="button"
                className={`mds-filter-chip ${active ? 'active' : ''}`}
                style={active ? { backgroundColor: spec.pastelHex } : undefined}
                onClick={() => {
                  blurMobileKeyboard();
                  onSelectTargetBlock(spec.id);
                }}
                data-testid={`voice_block_chip_${spec.gridSlot.toLowerCase()}`}
              >
                {spec.flag ? `${spec.flag} ` : ''}
                {spec.gridSlot} {spec.nameKo}
              </button>
            );
          })}
        </div>

        {/* 3. 중앙 마이크 코치 패널 (원형 비주얼라이저 + 대형 원터치 버튼 + 키보드 포커스 분리) */}
        <div className={`mds-voice-coach-stage phase-${coachPhase}`}>
          <div className={`mds-voice-orb phase-${coachPhase}`} aria-hidden="true">
            <span className="mds-voice-orb-ring ring-1" />
            <span className="mds-voice-orb-ring ring-2" />
            <div className="mds-voice-orb-core">
              <div className="mds-voice-eq-bars">
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
              </div>
              <span className="mds-voice-orb-icon">
                {coachPhase === 'listening' ? '🎙️' : coachPhase === 'speaking' ? '🔊' : '🎤'}
              </span>
            </div>
          </div>

          <p className="mds-voice-stage-status" role="status" aria-live="polite" data-testid="voice_coach_status">
            {coachPhase === 'listening'
              ? '🔴 온디바이스 마이크 수음 중 - 말씀하세요'
              : liveStatus}
          </p>

          <span className="mds-voice-engine-meta">{activeTargetVoiceBadge}</span>

          <button
            type="button"
            className={`mds-voice-main-btn phase-${coachPhase}`}
            onClick={handleMainMicCoachButton}
            data-testid="voice_main_mic_btn"
          >
            {coachPhase === 'listening'
              ? '⏹ 음성 연습 정지'
              : coachPhase === 'speaking'
                ? '⏹ 사투리 Dry 음성 출력 중... (정지)'
                : '🎤 마이크 음성 연습 시작'}
          </button>

          {transcript && (
            <div className="mds-voice-live-preview" data-testid="voice_live_transcript_preview">
              <span className="mds-muted-tag">인식 원문:</span> {transcript}
            </div>
          )}

          <div className="mds-voice-secondary-controls">
            <button
              type="button"
              className="mds-mini-btn"
              onClick={() => setShowManualInput((prev) => !prev)}
              data-testid="voice_toggle_manual_input_btn"
            >
              {showManualInput ? '⌨️ 직접 입력 접기' : '⌨️ 직접 텍스트 입력 (키보드 분리)'}
            </button>
            {targetPacket && (
              <button
                type="button"
                className="mds-mini-btn"
                style={{ backgroundColor: targetSpec.pastelHex, color: '#1a1d24' }}
                onClick={() =>
                  void onSpeakWithDsp(
                    targetSpec.id,
                    targetPacket.edgeTtsInputText,
                    targetPacket.voice,
                    targetPacket.playbackRate,
                    `${targetSpec.gridSlot} ${targetSpec.nameKo}`,
                  )
                }
                data-testid="voice_play_current_block_dsp_btn"
              >
                🔊 현재 문장 Dry 발화
              </button>
            )}
          </div>

          {showManualInput && (
            <div className="mds-voice-manual-box">
              <textarea
                className="mds-textarea"
                rows={2}
                value={transcript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  transcriptLatestRef.current = e.target.value;
                }}
                placeholder="원하는 한국어 또는 영어 문장을 직접 입력한 뒤 번역·발화를 누르세요 (마이크 버튼과 키보드 포커스가 완전히 분리됩니다)."
                aria-label="직접 텍스트 입력"
                data-testid="voice_manual_textarea"
              />
              <div className="mds-action-row">
                <button
                  type="button"
                  className="mds-pastel-btn"
                  style={{ backgroundColor: targetSpec.pastelHex }}
                  disabled={isTranslating || transcript.trim().length === 0}
                  onClick={() => void handleManualSubmit()}
                  data-testid="voice_manual_submit_btn"
                >
                  {isTranslating
                    ? '⏳ 번역·DSP 처리 중...'
                    : `▶ ${targetSpec.gridSlot} ${targetSpec.nameKo} 번역 · Dry 발화`}
                </button>
                {transcript && (
                  <button
                    type="button"
                    className="mds-pastel-btn"
                    style={{ backgroundColor: '#EDE0D4' }}
                    onClick={() => {
                      setTranscript('');
                      transcriptLatestRef.current = '';
                    }}
                  >
                    지우기
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 4. 원탭 사투리 발화 시범 카드 (4종) */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#FFF3B0' }}>
        <div className="mds-row-between mds-wrap-gap">
          <h3 className="mds-section-title">⚡ 원탭 사투리 발화 시범 카드 (즉시 7-Stage DSP 출력)</h3>
          <span className="mds-muted-tag">
            탭 즉시 {targetSpec.gridSlot} {targetSpec.nameKo} 번역·발화
          </span>
        </div>
        <div className="mds-voice-demo-grid" data-testid="voice_demo_cards_grid">
          {ONE_TAP_DEMO_CARDS.map((demo) => (
            <button
              key={demo.id}
              type="button"
              className="mds-voice-demo-card"
              disabled={isTranslating}
              onClick={() => void handleRunDemoCard(demo)}
              data-testid={`voice_demo_card_${demo.id}`}
            >
              <div className="mds-voice-demo-top">
                <span className="mds-pastel-badge" style={{ backgroundColor: targetSpec.pastelHex }}>
                  {demo.badge}
                </span>
                <span className="mds-voice-demo-play">▶ 시범 듣기</span>
              </div>
              <div className="mds-voice-demo-title">{demo.title}</div>
              <div className="mds-voice-demo-ko">{demo.koText}</div>
            </button>
          ))}
        </div>
      </section>

      {/* 5A. 최근 음성 전사 입력 (최대 10건, 개별/전체 삭제 + 원탭 재실행) */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#E3D5F9' }}>
        <div className="mds-row-between mds-wrap-gap">
          <h3 className="mds-section-title">🕒 최근 음성 전사 입력 ({recentTenInputs.length}/10)</h3>
          {liveHistory.length > 0 && (
            <button
              type="button"
              className="mds-mini-btn"
              style={{ backgroundColor: '#FFCBC1', color: '#1a1d24' }}
              onClick={onClearLiveHistory}
              data-testid="voice_clear_all_history_btn"
            >
              🗑️ 전체 삭제
            </button>
          )}
        </div>

        {recentTenInputs.length === 0 ? (
          <p className="mds-helper-text">
            아직 전사 입력이 없습니다. 중앙 마이크를 누르거나 위 시범 카드를 탭해 연습을 시작하세요.
          </p>
        ) : (
          <div className="mds-voice-recent-chips" data-testid="voice_recent_10_list">
            {recentTenInputs.map((item) => {
              const spec = getBlockSpec(item.targetBlockId);
              return (
                <div key={`recent_${item.id}`} className="mds-voice-recent-pill">
                  <button
                    type="button"
                    className="mds-voice-recent-replay"
                    onClick={() => {
                      blurMobileKeyboard();
                      setTranscript(item.transcript);
                      transcriptLatestRef.current = item.transcript;
                      void onTranslateAndSpeakLive(item.transcript, item.targetBlockId);
                    }}
                    title={`${spec.gridSlot} ${spec.nameKo}로 다시 번역·발화`}
                  >
                    <span className="mds-voice-recent-slot">{spec.gridSlot}</span>
                    <span className="mds-voice-recent-text">{item.transcript}</span>
                  </button>
                  <button
                    type="button"
                    className="mds-voice-recent-del"
                    aria-label="전사 기록 삭제"
                    onClick={() => onDeleteLiveHistory(item.id)}
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5B. 실시간 사투리 연습 기록 (채팅형 말풍선 UI: 우측 사용자 / 좌측 쥐룡기어 코치) */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#C1F0F6' }}>
        <div className="mds-row-between mds-wrap-gap">
          <h3 className="mds-section-title">💬 실시간 사투리 연습 기록 ({liveHistory.length})</h3>
          <span className="mds-muted-tag">우측: 내 발화 원문 · 좌측: 쥐룡기어 코치(Respell + DSP)</span>
        </div>

        {liveHistory.length === 0 ? (
          <p className="mds-helper-text">
            음성 연습 결과가 여기에 채팅형 말풍선으로 누적됩니다.
          </p>
        ) : (
          <div className="mds-voice-chat-stream" data-testid="voice_chat_log">
            {liveHistory.map((item) => {
              const spec = getBlockSpec(item.targetBlockId);
              const pkt = packets[item.targetBlockId];
              const voiceBadge =
                item.engineBadge ||
                `${formatVoiceShortName(item.voiceId || pkt?.voice || spec.primaryVoice)} · DSP 7-Stage`;
              const respell = item.respellText || pkt?.edgeTtsInputText || item.translatedDisplay;
              return (
                <div key={item.id} className="mds-voice-chat-turn">
                  {/* 우측: 사용자 발화 원문 말풍선 */}
                  <div className="mds-voice-bubble-row row-user">
                    <div className="mds-voice-bubble bubble-user">
                      <div className="mds-voice-bubble-meta">
                        <span>나 (인식 원문)</span>
                        <span>{new Date(item.timestampMs).toLocaleTimeString('ko-KR')}</span>
                      </div>
                      <div className="mds-voice-bubble-text">{item.transcript}</div>
                    </div>
                  </div>

                  {/* 좌측: 쥐룡기어 코치 말풍선 (블록명 + 화자/엔진 배지 + 사투리 번역문 + Respell + 다시 듣기) */}
                  <div className="mds-voice-bubble-row row-coach">
                    <div className="mds-voice-bubble bubble-coach">
                      <div className="mds-voice-coach-header">
                        <span
                          className="mds-pastel-badge"
                          style={{ backgroundColor: spec.pastelHex }}
                        >
                          {spec.flag ? `${spec.flag} ` : ''}
                          {spec.gridSlot} {spec.nameKo}
                        </span>
                        <span className="mds-voice-engine-badge">{voiceBadge}</span>
                      </div>

                      <div
                        className={`mds-voice-coach-display ${spec.isRtl ? 'arabic-rtl' : ''}`}
                        dir={spec.isRtl ? 'rtl' : 'ltr'}
                      >
                        {item.translatedDisplay}
                      </div>

                      <div className="mds-voice-coach-respell">
                        <span className="mds-p2g-label">Respell 발음:</span>{' '}
                        <code>{respell}</code>
                      </div>

                      <div className="mds-voice-coach-actions">
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{ backgroundColor: '#C7F2E3', color: '#1a1d24' }}
                          onClick={() => void handleReplayCoachEntry(item)}
                          data-testid={`voice_chat_replay_${item.id}`}
                        >
                          🔊 다시 듣기 (DSP)
                        </button>
                        <button
                          type="button"
                          className="mds-mini-btn"
                          style={{ backgroundColor: '#FFCBC1', color: '#1a1d24' }}
                          onClick={() => onDeleteLiveHistory(item.id)}
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
