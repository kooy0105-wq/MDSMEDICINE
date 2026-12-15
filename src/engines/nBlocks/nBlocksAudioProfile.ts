import type { NDialectId } from './nBlocksDialectCompiler';

export interface NBlockAudioProfile {
  blockId: string;
  nDialectId: NDialectId;
  rate: number;
  preservesPitch: boolean;
  interChunkPauseMs: number;
  maxCharsOverride?: number;
  genderLocked?: 'female' | 'male';
  lockedVoiceId?: string;
}

export const N_BLOCKS_AUDIO_CACHE_PREFIX = 'nblocks_49_v104::';

export const N48_LOCKED_LATVIAN_VOICE = 'lv-LV-EveritaNeural';

export const N_BLOCK_AUDIO_PROFILES: Readonly<Record<string, NBlockAudioProfile>> = Object.freeze({
  N37: {
    blockId: 'N37',
    nDialectId: 'n37_nl_std',
    rate: 1.0,
    preservesPitch: true,
    interChunkPauseMs: 60,
    maxCharsOverride: 160,
  },
  N38: {
    blockId: 'N38',
    nDialectId: 'n38_nl_limburg',
    rate: 0.94,
    preservesPitch: true,
    interChunkPauseMs: 95,
    maxCharsOverride: 160,
  },
  N39: {
    blockId: 'N39',
    nDialectId: 'n39_nl_nholland',
    rate: 0.96,
    preservesPitch: true,
    interChunkPauseMs: 80,
    maxCharsOverride: 160,
  },
  N40: {
    blockId: 'N40',
    nDialectId: 'n40_sv_dalarna',
    rate: 0.96,
    preservesPitch: true,
    interChunkPauseMs: 85,
  },
  N41: {
    blockId: 'N41',
    nDialectId: 'n41_no_nord',
    rate: 0.95,
    preservesPitch: false,
    interChunkPauseMs: 90,
  },
  N42: {
    blockId: 'N42',
    nDialectId: 'n42_fi_savo',
    rate: 0.95,
    preservesPitch: true,
    interChunkPauseMs: 95,
  },
  N43: {
    blockId: 'N43',
    nDialectId: 'n43_ru_pomor',
    rate: 0.95,
    preservesPitch: true,
    interChunkPauseMs: 95,
  },
  N44: {
    blockId: 'N44',
    nDialectId: 'n44_et_q3',
    rate: 0.98,
    preservesPitch: true,
    interChunkPauseMs: 75,
  },
  N45: {
    blockId: 'N45',
    nDialectId: 'n45_ch_valais',
    rate: 0.94,
    preservesPitch: true,
    interChunkPauseMs: 95,
  },
  N46: {
    blockId: 'N46',
    nDialectId: 'n46_el_koine',
    rate: 0.94,
    preservesPitch: true,
    interChunkPauseMs: 100,
  },
  N47: {
    blockId: 'N47',
    nDialectId: 'n47_he_biblical',
    rate: 0.94,
    preservesPitch: false,
    interChunkPauseMs: 105,
    maxCharsOverride: 65,
  },
  N48: {
    blockId: 'N48',
    nDialectId: 'n48_lv_riga_female',
    rate: 0.97,
    preservesPitch: true,
    interChunkPauseMs: 75,
    genderLocked: 'female',
    lockedVoiceId: N48_LOCKED_LATVIAN_VOICE,
  },
  N49: {
    blockId: 'N49',
    nDialectId: 'n49_lt_crown',
    rate: 0.96,
    preservesPitch: true,
    interChunkPauseMs: 85,
  },
});

export function getNBlockAudioProfile(blockId?: string): NBlockAudioProfile | null {
  if (!blockId) return null;
  return N_BLOCK_AUDIO_PROFILES[blockId] ?? null;
}

export function getNBlockDialectIdForBlockId(blockId?: string): NDialectId | null {
  return getNBlockAudioProfile(blockId)?.nDialectId ?? null;
}

export function buildNBlockAudioCacheKey(blockId: string, voice: string, cleanText: string): string {
  return `${N_BLOCKS_AUDIO_CACHE_PREFIX}${blockId}::${voice}::${cleanText}`;
}

export function applyNBlockAudioProfile(
  audio: HTMLAudioElement,
  profile: NBlockAudioProfile,
  rateOverride?: number,
): void {
  const clamped = Math.min(1.0, Math.max(0.75, rateOverride ?? profile.rate));
  const apply = () => {
    audio.playbackRate = clamped;
    const pitchAware = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    pitchAware.preservesPitch = profile.preservesPitch;
    pitchAware.mozPreservesPitch = profile.preservesPitch;
    pitchAware.webkitPreservesPitch = profile.preservesPitch;
  };
  apply();
  audio.onplaying = apply;
}
