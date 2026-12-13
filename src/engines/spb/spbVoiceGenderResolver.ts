import voiceCfg from './spb_voice_gender_lock_v9_2.json';

export type SpbVoiceGender = 'female' | 'male';

export interface SpbVoiceMeta {
  gender: SpbVoiceGender;
  voiceId: 'ru-RU-SvetlanaNeural' | 'ru-RU-DmitryNeural';
  shortLabel: string;
  badgeLabel: string;
}

/**
 * B07 성별 상태에 따라 정확한 Microsoft Edge TTS 공식 ShortName 반환
 * - female -> ru-RU-SvetlanaNeural
 * - male   -> ru-RU-DmitryNeural
 */
export function resolveB07EdgeVoice(gender: SpbVoiceGender): SpbVoiceMeta {
  if (gender === 'male') {
    return {
      gender: 'male',
      voiceId: voiceCfg.voices.male.voiceId as 'ru-RU-DmitryNeural',
      shortLabel: voiceCfg.voices.male.shortLabel,
      badgeLabel: voiceCfg.voices.male.badgeLabel,
    };
  }
  return {
    gender: 'female',
    voiceId: voiceCfg.voices.female.voiceId as 'ru-RU-SvetlanaNeural',
    shortLabel: voiceCfg.voices.female.shortLabel,
    badgeLabel: voiceCfg.voices.female.badgeLabel,
  };
}

/**
 * 남/여 캐시 충돌 원천 차단용 캐시 키 생성기
 */
export function buildB07AudioCacheKey(
  voiceId: string,
  boostMode: string,
  ttsText: string
): string {
  return `b07_v103_v9_2::${voiceId}::${boostMode}::${ttsText}`;
}
