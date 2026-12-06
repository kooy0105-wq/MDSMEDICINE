import type { MultilingualSentenceBundle } from './mdsSpecs';
import {
  translateAll25Blocks,
  type TranslateAll25Result,
} from '../engines/fastParallelTranslator';

export { translateAll25Blocks, type TranslateAll25Result };

export async function translateFreeInputToTwentyFiveBlocks(
  rawInput: string,
): Promise<MultilingualSentenceBundle> {
  const result = await translateAll25Blocks(rawInput);
  if (result.allNetworkFailed) {
    throw new Error('번역이 아직 완료되지 않았습니다. 네트워크 확인 후 다시 번역해 주세요.');
  }
  return result.bundle;
}

export const translateFreeInputToSixteenBlocks = translateFreeInputToTwentyFiveBlocks;
