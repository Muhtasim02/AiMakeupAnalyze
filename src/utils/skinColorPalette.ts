/**
 * Calibrated Skin Tone & Undertone Hex Matrix and CIELAB Matcher
 * Based on the 6 Official Skin Tone Tiers + Reference Chart:
 *
 *   Very Fair (A-B) : HEX #F8E4D6 - #FFF1E1 | CIELAB L*: 82 - 100
 *   Fair      (C)   : HEX #E6C9A8 - #F3D7C0 | CIELAB L*: 76 - 81
 *   Light     (D)   : HEX #D1AC8A - #E1B792 | CIELAB L*: 69 - 75
 *   Medium    (E)   : HEX #B98C6B - #C69C6D | CIELAB L*: 58 - 68
 *   Tan       (F-G) : HEX #8F6B4A - #A67C52 | CIELAB L*: 48 - 57
 *   Deep      (H-J) : HEX #5A3E2B - #70452F | CIELAB L*: < 48
 *
 * Undertone Reference Anchors:
 *   Cool    (pink/rosy)     : #EBC0C6
 *   Neutral (balanced)      : #D7B896
 *   Warm    (yellow/golden) : #D4A373
 *   Olive   (greenish)      : #B7A87F
 */

export type SkinToneClass = 'Very Fair' | 'Fair' | 'Light' | 'Medium' | 'Tan' | 'Deep';
export type UndertoneClass = 'Cool' | 'Warm' | 'Neutral' | 'Olive';

export const OFFICIAL_SKIN_TONES: SkinToneClass[] = [
  'Very Fair',
  'Fair',
  'Light',
  'Medium',
  'Tan',
  'Deep',
];

export interface LabColor {
  L: number;
  a: number;
  b: number;
}

export const SKIN_TONE_HEX_RANGES: Record<SkinToneClass, { minHex: string; maxHex: string; lRange: string }> = {
  'Very Fair': { minHex: '#F8E4D6', maxHex: '#FFF1E1', lRange: '82-100' },
  Fair: { minHex: '#E6C9A8', maxHex: '#F3D7C0', lRange: '76-81' },
  Light: { minHex: '#D1AC8A', maxHex: '#E1B792', lRange: '69-75' },
  Medium: { minHex: '#B98C6B', maxHex: '#C69C6D', lRange: '58-68' },
  Tan: { minHex: '#8F6B4A', maxHex: '#A67C52', lRange: '48-57' },
  Deep: { minHex: '#5A3E2B', maxHex: '#70452F', lRange: '< 48' },
};

export const UNDERTONE_REFERENCE_HEXES: Record<UndertoneClass, string> = {
  Cool: '#EBC0C6',
  Neutral: '#D7B896',
  Warm: '#D4A373',
  Olive: '#B7A87F',
};

export const SKIN_TONE_HEX_PALETTE: Record<SkinToneClass, Record<UndertoneClass, string>> = {
  'Very Fair': {
    Cool: '#F7DFDC',
    Neutral: '#F8E4D6',
    Warm: '#FFF1E1',
    Olive: '#EFE4CE',
  },
  Fair: {
    Cool: '#EED0C8',
    Neutral: '#F3D7C0',
    Warm: '#E6C9A8',
    Olive: '#DFCCA8',
  },
  Light: {
    Cool: '#D9B0AA',
    Neutral: '#D1AC8A',
    Warm: '#E1B792',
    Olive: '#C9B58C',
  },
  Medium: {
    Cool: '#C18E88',
    Neutral: '#B98C6B',
    Warm: '#C69C6D',
    Olive: '#B09D75',
  },
  Tan: {
    Cool: '#9B6C66',
    Neutral: '#8F6B4A',
    Warm: '#A67C52',
    Olive: '#8B7B54',
  },
  Deep: {
    Cool: '#6B443E',
    Neutral: '#5A3E2B',
    Warm: '#70452F',
    Olive: '#594F33',
  },
};

export const SKIN_TONE_SWATCH_MAP: Record<string, string> = Object.entries(
  SKIN_TONE_HEX_PALETTE
).reduce<Record<string, string>>((acc, [tone, uMap]) => {
  for (const [undertone, hex] of Object.entries(uMap)) {
    acc[`${tone}-${undertone}`] = hex;
  }
  return acc;
}, {});

function sRgbToLinear(c: number): number {
  const norm = Math.max(0, Math.min(255, c)) / 255;
  return norm <= 0.04045 ? norm / 12.92 : Math.pow((norm + 0.055) / 1.055, 2.4);
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) || 185;
    const g = parseInt(clean[1] + clean[1], 16) || 140;
    const b = parseInt(clean[2] + clean[2], 16) || 107;
    return { r, g, b };
  }
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return {
    r: Number.isFinite(r) ? r : 185,
    g: Number.isFinite(g) ? g : 140,
    b: Number.isFinite(b) ? b : 107,
  };
}

export function rgbToLab(r: number, g: number, b: number): LabColor {
  const lr = sRgbToLinear(r);
  const lg = sRgbToLinear(g);
  const lb = sRgbToLinear(b);

  // Standard D65 illuminant
  const x = (0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb) / 0.95047;
  const y = (0.2126729 * lr + 0.7151522 * lg + 0.0721750 * lb) / 1.0;
  const z = (0.0193339 * lr + 0.1191920 * lg + 0.9503041 * lb) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function hexToLab(hex: string): LabColor {
  const { r, g, b } = hexToRgb(hex);
  return rgbToLab(r, g, b);
}

/**
 * Classifies Skin Tone strictly from the 6 calibrated CIELAB L* bands:
 *   82 - 100  -> Very Fair
 *   76 - 81   -> Fair
 *   69 - 75   -> Light
 *   58 - 68   -> Medium
 *   48 - 57   -> Tan
 *   Below 48  -> Deep
 */
export function getSkinToneFromLabL(L: number): SkinToneClass {
  const roundedL = Math.round(L);
  if (roundedL >= 82) return 'Very Fair';
  if (roundedL >= 76) return 'Fair';
  if (roundedL >= 69) return 'Light';
  if (roundedL >= 58) return 'Medium';
  if (roundedL >= 48) return 'Tan';
  return 'Deep';
}

/**
 * Matches a CIELAB color to its 6-tier Skin Tone (via CIELAB L*) and
 * closest Undertone Reference Hex (#EBC0C6 Cool, #D7B896 Neutral, #D4A373 Warm, #B7A87F Olive).
 */
export function classifySkinFromLab(lab: LabColor): {
  skinTone: SkinToneClass;
  undertone: UndertoneClass;
  closestReferenceHex: string;
  deltaE: number;
  ita: number;
} {
  const skinTone = getSkinToneFromLabL(lab.L);

  let bestUndertone: UndertoneClass = 'Neutral';
  let bestUtDist = Infinity;

  for (const [ut, refHex] of Object.entries(UNDERTONE_REFERENCE_HEXES) as Array<[UndertoneClass, string]>) {
    const refLab = hexToLab(refHex);
    const dChroma = Math.hypot((lab.a - refLab.a) * 1.2, (lab.b - refLab.b) * 1.0);
    if (dChroma < bestUtDist) {
      bestUtDist = dChroma;
      bestUndertone = ut;
    }
  }

  const closestReferenceHex = SKIN_TONE_HEX_PALETTE[skinTone][bestUndertone];
  const ita = Math.round((Math.atan2(lab.L - 50, Math.max(2.0, lab.b)) * 180) / Math.PI);

  return {
    skinTone,
    undertone: bestUndertone,
    closestReferenceHex,
    deltaE: Number(bestUtDist.toFixed(1)),
    ita,
  };
}

export function classifySkinFromHex(hex: string): {
  skinTone: SkinToneClass;
  undertone: UndertoneClass;
  closestReferenceHex: string;
  lab: LabColor;
  deltaE: number;
  ita: number;
} {
  const lab = hexToLab(hex);
  const res = classifySkinFromLab(lab);
  return {
    ...res,
    lab: {
      L: Number(lab.L.toFixed(1)),
      a: Number(lab.a.toFixed(1)),
      b: Number(lab.b.toFixed(1)),
    },
  };
}
