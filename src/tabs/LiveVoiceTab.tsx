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
  const [micMessage, setMicMessage] = useState('마이크 버튼을 누르고 한국어 또는 영어로 말씀하세요.');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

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
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const targetSpec = getBlockSpec(selectedBlockId);
  const targetPacket = packets[selectedBlockId];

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

    if (!speechCtor) {
      setMicMessage(
        '현재 WebView/브라우저에서 Web Speech API를 지원하지 않습니다. 아래 입력창에 직접 입력 후 즉시 번역·발화를 실행하세요.',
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
      setTranscript(combined.trim());
    };

    rec.onerror = (event) => {
      setIsListening(false);
      setMicMessage(`음성 인식 오류(${event.error}): 마이크 권한을 확인하거나 텍스트로 입력해 주세요.`);
    };

    rec.onend = () => {
      setIsListening(false);
      const spoken = (finalText || transcript).trim();
      if (spoken) {
        setMicMessage(`인식 완료: "${spoken}" → 16블록 번역 및 ${selectedBlockId} 즉시 재생 중...`);
        void onTranslateAndSpeakLive(spoken, selectedBlockId);
      } else {
        setMicMessage('인식된 음성이 없습니다. 다시 시도해 주세요.');
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setIsListening(true);
      setMicMessage(`🎙️ 듣는 중 (${speechLang === 'ko-KR' ? '한국어' : 'English'})... 말씀이 끝나면 자동 번역됩니다.`);
    } catch {
      setIsListening(false);
      setMicMessage('마이크 시작에 실패했습니다. 브라우저/앱 마이크 권한을 확인해 주세요.');
    }
  };

  const handleManualTranslateSpeak = () => {
    if (!transcript.trim()) return;
    setMicMessage(`"${transcript.trim()}" → 16블록 번역 및 ${selectedBlockId} Edge TTS 발화 요청 중...`);
    void onTranslateAndSpeakLive(transcript.trim(), selectedBlockId);
  };

  return (
    <div className="mds-tab-stack">
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#C1F0F6' }}>
        <div className="mds-row-between mds-wrap-gap">
          <div>
            <h2 className="mds-section-title">실시간 음성 인식 · 즉시 16블록 번역·발화</h2>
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

        {/* Target Block Selector */}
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
                {spec.id} {spec.nameKo}
              </button>
            );
          })}
        </div>

        {/* Big Mic Control + Live Transcript */}
        <div className="mds-live-mic-bar">
          <button
            type="button"
            className={`mds-mic-trigger ${isListening ? 'recording' : ''}`}
            style={{ backgroundColor: isListening ? '#FFCBC1' : '#C1F0F6' }}
            onClick={handleToggleMic}
          >
            {isListening ? '⏹ 녹음 중지 · 즉시 번역' : '🎙️ 마이크 음성 인식 시작'}
          </button>
        </div>

        <textarea
          className="mds-textarea"
          rows={2}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="음성 인식 결과가 여기에 실시간 표시됩니다. 직접 입력 후 즉시 번역·재생도 가능합니다."
          aria-label="실시간 음성 전사 텍스트"
        />

        <div className="mds-action-row">
          <button
            type="button"
            className="mds-pastel-btn"
            style={{ backgroundColor: targetSpec.pastelHex }}
            onClick={handleManualTranslateSpeak}
            disabled={isTranslating || !transcript.trim()}
          >
            {isTranslating
              ? '⏳ 번역·합성 중...'
              : `▶ ${targetSpec.id} ${targetSpec.nameKo} 즉시 번역·재생`}
          </button>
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

      {/* Recent Live Transcripts */}
      <section className="mds-panel" style={{ ['--card-pastel' as string]: '#E3D5F9' }}>
        <h3 className="mds-section-title">최근 실시간 음성 전사 기록 ({liveHistory.length})</h3>
        {liveHistory.length === 0 ? (
          <p className="mds-helper-text">아직 실시간 음성 기록이 없습니다. 마이크로 말하거나 문장을 입력해 보세요.</p>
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
                          setTranscript(item.transcript);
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
                  <div className="mds-history-target" dir={spec.isRtl ? 'rtl' : 'ltr'}>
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
