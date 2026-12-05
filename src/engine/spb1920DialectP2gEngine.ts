/**
 * Compatibility re-export bridge for spbEkanyeP2gEngine.ts
 * Ensures any legacy imports continue working seamlessly with the upgraded B5 Ekan'ye engine.
 */
export {
  type SpbEraMode as SpbDialectEra,
  type SpbEraMode,
  type EkanyeIntensity,
  type SpbEkanyePacket,
  applySpbEkanyeDisplay as applySpb1920Display,
  toSpbEkanyeEdgeTtsVariants,
  generateSpbEkanyeEdgeIpa,
  buildSpbEkanyePacket,
} from './spbEkanyeP2gEngine';
