import { useEffect, useRef, useState } from 'react';
import {
  MDS_BLOCKS,
  getBlockSpec,
  type LiveTranscriptEntry,
  type RenderedBlockPacket,
} from '../engine/mdsSpecs';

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
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface LiveVoiceTabProps {
  selectedBlockId: string;
  packets: Record<string, RenderedBlockPacket>;
  liveHistory: LiveTranscriptEntry[];
  isTranslating: boolean;
  onSelectTargetBlock: (blockId: string) => void;
  onTranslateAndSpeakLive: (transcript: string, targetBlockId: string) => Promise<void>;
  onPlayPacket: (blockId: string) => void;
  onDeleteLiveHistory: (id: string) => void;
}

export function LiveVoiceTab({
  selectedBlockId,
  packets,
  liveHistory,
  isTranslating,
  onSelectTargetBlock,
  onTranslateAndSpeakLive,
  onPlayPacket,
  onDeleteLiveHistory,
}: LiveVoiceTabProps) {
  const [speechLang, setSpeechLang] = useState<'ko-KR' | 'en-US'>('ko-KR');
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [autoTranslatePending, setAutoTranslatePending] = useState(false);
  const [micFallbackWarning, setMicFallbackWarning] = useState<string | null>(null);
  const [micMessage, setMicMessage] = useState(
    '마이크(🎙️)를 누르거나 아래 입력창에 말씀·입력하시면 1.2초 뒤 자동 36블록 번역·발화됩니다.',
  );

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const transcriptLatestRef = useRef<string>('');
  const hadMicErrorRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<number | null>(null);
  const userEditedRef = useRef<boolean>(false);
  const lastSubmittedKeyRef = useRef<string>('');

  const KEYBOARD_MIC_GUIDE =
    '🎙️ 키보드 우측 마이크(🎙️)를 눌러 말씀하시면 1.2초 뒤 자동 번역됩니다.';

  useEffect(() => {
    transcriptLatestRef.current = transcript;
  }, [transcript]);

  const clearDebounceTimer = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setAutoTranslatePending(false);
  };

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
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const targetSpec = getBlockSpec(selectedBlockId);
  const targetPacket = packets[selectedBlockId];

  // 1.2초(1200ms) 무입력 디바운스 자동 번역·발화 엔진 (키보드 음성 입력 / 직접 타이핑 즉시 대응)
  useEffect(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const clean = transcript.trim();
    if (!userEditedRef.current || isListening || isTranslating || !clean) {
      setAutoTranslatePending(false);
      return;
    }

    const submissionKey = `${selectedBlockId}::${clean}`;
    if (submissionKey === lastSubmittedKeyRef.current) {
      setAutoTranslatePending(false);
      return;
    }

    setAutoTranslatePending(true);
    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      setAutoTranslatePending(false);
      userEditedRef.current = false;
      lastSubmittedKeyRef.current = submissionKey;
      setMicFallbackWarning(null);
      setMicMessage(
        `⏱️ 1.2초 입력 완료 감지: "${clean}" → 36블록 자동 번역 및 ${targetSpec.gridSlot}·${selectedBlockId} (${targetSpec.nameKo}) 즉시 발화 중...`,
      );
      void onTranslateAndSpeakLive(clean, selectedBlockId);
    }, 1200);

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
    };
  }, [
    transcript,
    selectedBlockId,
    isListening,
    isTranslating,
    onTranslateAndSpeakLive,
    targetSpec.nameKo,
  ]);

  const focusKeyboardInput = (reasonMessage?: string) => {
    setIsListening(false);
    if (reasonMessage) {
      setMicFallbackWarning(reasonMessage);
      setMicMessage(reasonMessage);
    }
    // Synchronously focus + click inside the user gesture stack so Android WebView pops the soft keyboard immediately
    const el = textAreaRef.current;
    if (el) {
      el.focus();
      el.click();
    }
    window.setTimeout(() => {
      if (textAreaRef.current && document.activeElement !== textAreaRef.current) {
        textAreaRef.current.focus();
        textAreaRef.current.click();
      }
    }, 40);
  };

  const handleToggleMic = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      setMicMessage('녹음이 중지되었습니다.');
      return;
    }

    clearDebounceTimer();
    setMicFallbackWarning(null);
    hadMicErrorRef.current = false;

    if (!speechCtor) {
      focusKeyboardInput(KEYBOARD_MIC_GUIDE);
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
      userEditedRef.current = false;
      transcriptLatestRef.current = trimmed;
      setTranscript(trimmed);
    };

    rec.onerror = (event) => {
      hadMicErrorRef.current = true;
      setIsListening(false);
      const code = event.error || 'unknown';
      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
        focusKeyboardInput(KEYBOARD_MIC_GUIDE);
      } else {
        focusKeyboardInput(KEYBOARD_MIC_GUIDE);
      }
    };

    rec.onend = () => {
      setIsListening(false);
      if (hadMicErrorRef.current) return;
      const spoken = (finalText || transcriptLatestRef.current).trim();
      if (spoken) {
        clearDebounceTimer();
        userEditedRef.current = false;
        lastSubmittedKeyRef.current = `${selectedBlockId}::${spoken}`;
        setMicMessage(
          `인식 완료: "${spoken}" → 36블록 번역 및 ${targetSpec.gridSlot}·${selectedBlockId} 즉시 재생 중...`,
        );
        void onTranslateAndSpeakLive(spoken, selectedBlockId);
      } else {
        setMicMessage(
          '인식된 음성이 없습니다. 다시 말하거나 아래 입력창에 말씀·입력하시면 1.2초 뒤 자동 번역됩니다.',
        );
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
      setMicMessage(
        `🎙️ 듣는 중 (${speechLang === 'ko-KR' ? '한국어' : 'English'})... 실시간 입력 후 말씀이 끝나면 자동 번역됩니다.`,
      );
    } catch {
      focusKeyboardInput(KEYBOARD_MIC_GUIDE);
    }
  };

  const handleManualTranslateSpeak = async () => {
    const clean = transcript.trim();
    if (!clean || isTranslating) return;
    clearDebounceTimer();
    userEditedRef.current = false;
    lastSubmittedKeyRef.current = `${selectedBlockId}::${clean}`;
    setMicFallbackWarning(null);
    setMicMessage(
      `"${clean}" → 36블록 온라인 번역 완료 후 ${targetSpec.gridSlot}·${selectedBlockId} (${targetSpec.nameKo}) 발화 중...`,
    );
    await onTranslateAndSpeakLive(clean, selectedBlockId);
    setMicMessage(
      `${selectedBlockId} (${targetSpec.nameKo}) 번역·재생 완료 — 새 문장을 말하거나 입력해 보세요.`,
    );
  };

  return (
    <div className="mds-tab-stack">
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#C1F0F6' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">실시간 음성 인식 · 즉시 36블록 번역·발화</h2>
            <p className="mds-helper-text">{micMessage}</p>
          </div>
          <div className="mds-chip-row">
            <button
              type="button"
              className={`mds-filter-chip ${speechLang === 'ko-KR' ? 'active' : ''}`}
              style={speechLang === 'ko-KR' ? { backgroundColor: '#FFE0EB' } : undefined}
              onClick={() => setSpeechLang('ko-KR')}
            >
              인식: 한국어
            </button>
            <button
              type="button"
              className={`mds-filter-chip ${speechLang === 'en-US' ? 'active' : ''}`}
              style={speechLang === 'en-US' ? { backgroundColor: '#D6ECFF' } : undefined}
              onClick={() => setSpeechLang('en-US')}
            >
              인식: English
            </button>
          </div>
        </div>

        {/* Target Block Selector (SSOT MDS_BLOCKS — displays B15 영국식 영어 (영국 시민)) */}
        <div className="mds-chip-scroll" aria-label="즉시 발화 대상 블록 선택">
          {MDS_BLOCKS.map((spec) => {
            const active = spec.id === selectedBlockId;
            return (
              <button
                key={spec.id}
                type="button"
                className={`mds-filter-chip ${active ? 'active' : ''}`}
                style={active ? { backgroundColor: spec.pastelHex } : undefined}
                onClick={() => onSelectTargetBlock(spec.id)}
              >
                {spec.gridSlot}·{spec.id} {spec.nameKo}
              </button>
            );
          })}
        </div>

        {/* Big Mic Control + Quick Keyboard Input Button */}
        <div className="mds-live-mic-bar">
          <button
            type="button"
            className={`mds-mic-trigger ${isListening ? 'recording' : ''}`}
            style={{ backgroundColor: isListening ? '#FFCBC1' : '#C1F0F6' }}
            onClick={handleToggleMic}
          >
            {isListening ? '⏹ 녹음 중지 · 즉시 번역' : '🎙️ 원터치 마이크 음성 시작'}
          </button>
          <button
            type="button"
            className="mds-kbd-focus-btn"
            onClick={() => focusKeyboardInput(KEYBOARD_MIC_GUIDE)}
          >
            ⌨️ 키보드 🎙️ 직결
          </button>
        </div>

        {micFallbackWarning && (
          <div className="mds-mic-guide-box" role="status" aria-live="polite">
            💡 {micFallbackWarning}
          </div>
        )}

        {autoTranslatePending && !isTranslating && (
          <div className="mds-mic-guide-box" role="status" aria-live="polite">
            ⏱️ 입력 감지 — 1.2초 뒤 자동 36블록 번역·{targetSpec.gridSlot}({targetSpec.id}) 발화가 실행됩니다...
          </div>
        )}

        <textarea
          ref={textAreaRef}
          className="mds-textarea"
          rows={2}
          value={transcript}
          onChange={(e) => {
            userEditedRef.current = true;
            setTranscript(e.target.value);
            transcriptLatestRef.current = e.target.value;
          }}
          placeholder="스마트폰 키보드 마이크(🎙️)로 말씀하시거나 직접 입력하시면 1.2초 뒤 자동으로 36블록 번역·발화됩니다."
          aria-label="실시간 음성 전사 또는 직접 입력 텍스트"
        />

        <div className="mds-action-row">
          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: targetSpec.pastelHex }}
            onClick={() => void handleManualTranslateSpeak()}
            disabled={isTranslating || transcript.trim().length === 0}
          >
            {isTranslating
              ? '⏳ 번역·합성 중...'
              : `▶ ${targetSpec.id} ${targetSpec.nameKo} 즉시 번역·재생`}
          </button>

          {transcript.length > 0 && (
            <button
              type="button"
              className="mds-pastel-btn"
              style={{ backgroundColor: '#EDE0D4' }}
              onClick={() => {
                clearDebounceTimer();
                userEditedRef.current = false;
                lastSubmittedKeyRef.current = '';
                setTranscript('');
                transcriptLatestRef.current = '';
                textAreaRef.current?.focus();
              }}
            >
              지우기
            </button>
          )}
        </div>
      </section>

      {/* Active Translated Target Preview */}
      {targetPacket && (
        <section className="mds-panel" style={{ ['--card-pastel' as string]: targetSpec.pastelHex }}>
          <div className="mds-row-between">
            <div className="mds-card-title-group">
              <span className="mds-pastel-badge" style={{ backgroundColor: targetSpec.pastelHex }}>
                {targetSpec.id}
              </span>
              <strong>현재 선택 블록 실시간 결과 ({targetSpec.nameKo})</strong>
            </div>
            <button
              type="button"
              className="mds-mini-btn"
              style={{ backgroundColor: targetSpec.pastelHex }}
              onClick={() => onPlayPacket(targetSpec.id)}
            >
              🔊 다시 듣기
            </button>
          </div>
          <div
            className={`mds-block-display-text ${targetSpec.isRtl ? 'rtl' : ''}`}
            dir={targetSpec.isRtl ? 'rtl' : 'ltr'}
          >
            {targetPacket.displayText}
          </div>
          {targetPacket.displayText !== targetPacket.edgeTtsInputText && (
            <div className="mds-p2g-box">
              <span className="mds-p2g-label">Edge TTS P2G 입력:</span>
              <code>{targetPacket.edgeTtsInputText}</code>
            </div>
          )}
        </section>
      )}

      {/* Recent Live Transcripts (2x Arabic Noto Naskh Arabic + RTL for B10/B11/B12) */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#E3D5F9' }}>
        <h3 className="mds-section-title">최근 실시간 음성 전사 기록 ({liveHistory.length})</h3>
        {liveHistory.length === 0 ? (
          <p className="mds-helper-text">
            아직 실시간 음성 기록이 없습니다. 마이크로 말하거나 문장을 입력해 보세요.
          </p>
        ) : (
          <div className="mds-history-list">
            {liveHistory.map((item) => {
              const spec = getBlockSpec(item.targetBlockId);
              return (
                <div key={item.id} className="mds-history-item">
                  <div className="mds-row-between mds-wrap-gap">
                    <div className="mds-card-title-group">
                      <span className="mds-pastel-badge" style={{ backgroundColor: spec.pastelHex }}>
                        {spec.id} {spec.nameKo}
                      </span>
                      <span className="mds-muted-tag">
                        {new Date(item.timestampMs).toLocaleTimeString('ko-KR')}
                      </span>
                    </div>
                    <div className="mds-card-actions">
                      <button
                        type="button"
                        className="mds-mini-btn"
                        style={{ backgroundColor: '#C7F2E3' }}
                        onClick={() => {
                          clearDebounceTimer();
                          userEditedRef.current = false;
                          lastSubmittedKeyRef.current = `${item.targetBlockId}::${item.transcript.trim()}`;
                          setTranscript(item.transcript);
                          transcriptLatestRef.current = item.transcript;
                          void onTranslateAndSpeakLive(item.transcript, item.targetBlockId);
                        }}
                      >
                        ▶ 다시 재생
                      </button>
                      <button
                        type="button"
                        className="mds-mini-btn"
                        style={{ backgroundColor: '#FFCBC1' }}
                        onClick={() => onDeleteLiveHistory(item.id)}
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                  <div className="mds-history-source">원문: {item.transcript}</div>
                  <div
                    className={`mds-history-target ${spec.isRtl ? 'arabic-rtl' : ''}`}
                    dir={spec.isRtl ? 'rtl' : 'ltr'}
                  >
                    {item.translatedDisplay}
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
