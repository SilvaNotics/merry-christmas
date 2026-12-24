export type QualityTier = 'low' | 'medium' | 'high';

export interface QualitySettings {
  tier: QualityTier;
  dpr: number;
  dprCap: number;
  bloom: boolean;
  bloomStrength: number;
  bloomRadius: number;
  msaaSamples: number;
  shadowMapSize: number;
  softShadows: boolean;
  snowCount: number;
  needleCount: number;
  sparkleCount: number;
}

export interface QualityInput {
  search?: string;
  dpr?: number;
  reducedMotion?: boolean;
  mobile?: boolean;
  deviceMemory?: number;
  hardwareConcurrency?: number;
}

const CAPS: Record<QualityTier, Omit<QualitySettings, 'tier' | 'dpr'>> = {
  high: {
    dprCap: 2,
    bloom: true,
    bloomStrength: 0.18,
    bloomRadius: 0.38,
    msaaSamples: 4,
    shadowMapSize: 2048,
    softShadows: true,
    snowCount: 1500,
    needleCount: 52000,
    sparkleCount: 520,
  },
  medium: {
    dprCap: 1.4,
    bloom: true,
    bloomStrength: 0.15,
    bloomRadius: 0.36,
    msaaSamples: 2,
    shadowMapSize: 1024,
    softShadows: false,
    snowCount: 980,
    needleCount: 36000,
    sparkleCount: 280,
  },
  low: {
    dprCap: 1,
    bloom: false,
    bloomStrength: 0,
    bloomRadius: 0.4,
    msaaSamples: 0,
    shadowMapSize: 512,
    softShadows: false,
    snowCount: 520,
    needleCount: 21000,
    sparkleCount: 120,
  },
};

function isTier(value: string | null): value is QualityTier {
  return value === 'low' || value === 'medium' || value === 'high';
}

export function buildQuality(tier: QualityTier, dpr = 1): QualitySettings {
  const caps = CAPS[tier];
  return {
    tier,
    ...caps,
    dpr: Math.min(caps.dprCap, Math.max(0.75, dpr)),
  };
}

export function resolveQuality(input: QualityInput = {}): QualitySettings {
  const search = input.search ?? (typeof location !== 'undefined' ? location.search : '');
  const dpr = input.dpr ?? (typeof window !== 'undefined' ? window.devicePixelRatio : 1) ?? 1;
  const forced = new URLSearchParams(search).get('quality');

  if (isTier(forced)) return buildQuality(forced, forced === 'low' ? 1 : dpr);
  if (input.reducedMotion || input.mobile) return buildQuality('medium', dpr);
  if ((input.deviceMemory ?? 8) <= 2 || (input.hardwareConcurrency ?? 8) <= 2) {
    return buildQuality('low', 1);
  }
  return buildQuality('high', dpr);
}

export function lowerQuality(current: QualitySettings): QualitySettings | null {
  if (current.tier === 'high') return buildQuality('medium', Math.min(current.dpr, 1.25));
  if (current.tier === 'medium') return buildQuality('low', 1);
  return null;
}
