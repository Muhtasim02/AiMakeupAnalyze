export type StandardSkinTone = 'Very Fair' | 'Fair' | 'Light' | 'Medium' | 'Tan' | 'Deep';
export type StandardUndertone = 'Cool' | 'Warm' | 'Neutral' | 'Olive';

export interface StandardSkinAnchor {
  id: string;
  skinTone: StandardSkinTone;
  undertone: StandardUndertone;
  standardName: string;
  standardHex: string;
  tierLabel: string;
  description: string;
  // Calibrated real-photograph CIELAB center (takes photographic contrast/exposure into account)
  photoLab: { L: number; a: number; b: number };
}

export interface StandardTierSummary {
  tierNumber: number;
  skinTone: StandardSkinTone;
  displayName: string;
  representativeHex: string;
  melaninLevel: string;
  description: string;
}

export const STANDARD_TIER_SUMMARIES: StandardTierSummary[] = [
  {
    tierNumber: 1,
    skinTone: 'Very Fair',
    displayName: 'Very Fair (Pale Porcelain)',
    representativeHex: '#FCEEE6',
    melaninLevel: 'Very Low Melanin',
    description: 'Extremely light porcelain complexion with minimal melanin and delicate pink/peach translucency.',
  },
  {
    tierNumber: 2,
    skinTone: 'Fair',
    displayName: 'Fair (Soft Ivory / Beige)',
    representativeHex: '#F3D5C1',
    melaninLevel: 'Low Melanin',
    description: 'Slightly higher melanin than pale skin with a soft ivory, beige, or light peach complexion.',
  },
  {
    tierNumber: 3,
    skinTone: 'Light',
    displayName: 'Light (Honey / Warm Beige)',
    representativeHex: '#E4BB9B',
    melaninLevel: 'Low to Medium Melanin',
    description: 'Light complexion carrying gentle yellow, golden-honey, or neutral beige warmth.',
  },
  {
    tierNumber: 4,
    skinTone: 'Medium',
    displayName: 'Medium (Wheatish / Balanced Brown)',
    representativeHex: '#C88E67',
    melaninLevel: 'Medium Melanin',
    description: 'Light-to-medium brown ("wheatish") complexion with balanced golden, neutral, or warm brown pigment.',
  },
  {
    tierNumber: 5,
    skinTone: 'Tan',
    displayName: 'Tan (Dusky / Bronze / Rich Olive)',
    representativeHex: '#9B633F',
    melaninLevel: 'High Melanin',
    description: 'Richer caramel, bronze, olive, or dusky brown complexion with higher melanin density.',
  },
  {
    tierNumber: 6,
    skinTone: 'Deep',
    displayName: 'Deep / Dark (Cocoa / Espresso)',
    representativeHex: '#4F2B18',
    melaninLevel: 'Very High Melanin',
    description: 'Highest melanin richness ranging from deep mahogany brown to rich espresso.',
  },
];

export const STANDARD_SKIN_ANCHORS: StandardSkinAnchor[] = [
  // 1. VERY FAIR (Extremely pale porcelain, minimal melanin)
  {
    id: 'vf-cool',
    skinTone: 'Very Fair',
    undertone: 'Cool',
    standardName: 'Very Fair Porcelain Rose',
    standardHex: '#FBE6E0',
    tierLabel: 'Tier 1 · Pale / Minimal Melanin',
    description: 'Ultra-light alabaster with subtle pink/rosy surface flush.',
    photoLab: { L: 82.0, a: 10.5, b: 8.5 },
  },
  {
    id: 'vf-neutral',
    skinTone: 'Very Fair',
    undertone: 'Neutral',
    standardName: 'Very Fair Pure Ivory',
    standardHex: '#FCEEE6',
    tierLabel: 'Tier 1 · Pale / Minimal Melanin',
    description: 'Extremely pale balanced porcelain without strong pink or yellow cast.',
    photoLab: { L: 83.0, a: 7.2, b: 10.2 },
  },
  {
    id: 'vf-warm',
    skinTone: 'Very Fair',
    undertone: 'Warm',
    standardName: 'Very Fair Warm Alabaster',
    standardHex: '#FCE7D8',
    tierLabel: 'Tier 1 · Pale / Minimal Melanin',
    description: 'Porcelain skin with a delicate warm peach/champagne tint.',
    photoLab: { L: 81.5, a: 8.0, b: 14.5 },
  },
  {
    id: 'vf-olive',
    skinTone: 'Very Fair',
    undertone: 'Olive',
    standardName: 'Very Fair Pale Olive',
    standardHex: '#F6E8D7',
    tierLabel: 'Tier 1 · Pale / Minimal Melanin',
    description: 'Minimal-melanin pale tone with muted cool-greenish neutrality.',
    photoLab: { L: 81.0, a: 5.2, b: 13.8 },
  },

  // 2. FAIR (Ivory / Light Beige, low melanin)
  {
    id: 'fair-cool',
    skinTone: 'Fair',
    undertone: 'Cool',
    standardName: 'Fair Rosy Ivory',
    standardHex: '#F2CFC3',
    tierLabel: 'Tier 2 · Fair / Low Melanin',
    description: 'Clear fair complexion with cool rosy-pink undertones.',
    photoLab: { L: 72.5, a: 14.5, b: 13.0 },
  },
  {
    id: 'fair-neutral',
    skinTone: 'Fair',
    undertone: 'Neutral',
    standardName: 'Fair Soft Natural Ivory',
    standardHex: '#F3D5C1',
    tierLabel: 'Tier 2 · Fair / Low Melanin',
    description: 'Classic fair beige-ivory with balanced neutral undertones.',
    photoLab: { L: 73.5, a: 10.8, b: 15.8 },
  },
  {
    id: 'fair-warm',
    skinTone: 'Fair',
    undertone: 'Warm',
    standardName: 'Fair Warm Peach Ivory',
    standardHex: '#F4D1B6',
    tierLabel: 'Tier 2 · Fair / Low Melanin',
    description: 'Fair skin carrying gentle golden-peach warmth.',
    photoLab: { L: 73.0, a: 11.2, b: 20.5 },
  },
  {
    id: 'fair-olive',
    skinTone: 'Fair',
    undertone: 'Olive',
    standardName: 'Fair Soft Olive',
    standardHex: '#EAD0B7',
    tierLabel: 'Tier 2 · Fair / Low Melanin',
    description: 'Fair complexion with muted neutral-olive beige cast.',
    photoLab: { L: 71.5, a: 8.2, b: 17.5 },
  },

  // 3. LIGHT (Light / Honey / Soft Tan-Beige)
  {
    id: 'light-cool',
    skinTone: 'Light',
    undertone: 'Cool',
    standardName: 'Light Cool Almond',
    standardHex: '#DFB099',
    tierLabel: 'Tier 3 · Light / Honey',
    description: 'Light beige skin with subtle cool rosy-almond hue.',
    photoLab: { L: 63.5, a: 15.2, b: 18.0 },
  },
  {
    id: 'light-neutral',
    skinTone: 'Light',
    undertone: 'Neutral',
    standardName: 'Light Natural Sand',
    standardHex: '#E4BB9B',
    tierLabel: 'Tier 3 · Light / Honey',
    description: 'Even light sand-beige tone balanced between pink and gold.',
    photoLab: { L: 64.5, a: 12.2, b: 21.8 },
  },
  {
    id: 'light-warm',
    skinTone: 'Light',
    undertone: 'Warm',
    standardName: 'Light Golden Honey',
    standardHex: '#E6B78B',
    tierLabel: 'Tier 3 · Light / Honey',
    description: 'Light-honey complexion with visible yellow-golden warmth.',
    photoLab: { L: 64.0, a: 13.0, b: 27.5 },
  },
  {
    id: 'light-olive',
    skinTone: 'Light',
    undertone: 'Olive',
    standardName: 'Light Warm Olive',
    standardHex: '#D9B38A',
    tierLabel: 'Tier 3 · Light / Honey',
    description: 'Light golden-khaki complexion with subtle olive undertone.',
    photoLab: { L: 62.5, a: 9.2, b: 24.5 },
  },

  // 4. MEDIUM (Wheatish / Golden-Medium / Balanced Brown)
  {
    id: 'med-cool',
    skinTone: 'Medium',
    undertone: 'Cool',
    standardName: 'Medium Cool Rose-Beige',
    standardHex: '#C6886B',
    tierLabel: 'Tier 4 · Medium / Wheatish',
    description: 'Medium complexion with subtle berry-rose depth.',
    photoLab: { L: 54.0, a: 18.2, b: 22.0 },
  },
  {
    id: 'med-neutral',
    skinTone: 'Medium',
    undertone: 'Neutral',
    standardName: 'Medium Wheatish Natural',
    standardHex: '#C88E67',
    tierLabel: 'Tier 4 · Medium / Wheatish',
    description: 'Classic South Asian wheatish / neutral medium brown-beige.',
    photoLab: { L: 55.0, a: 14.5, b: 25.5 },
  },
  {
    id: 'med-warm',
    skinTone: 'Medium',
    undertone: 'Warm',
    standardName: 'Medium Golden Caramel',
    standardHex: '#CA8B5B',
    tierLabel: 'Tier 4 · Medium / Wheatish',
    description: 'Warm wheatish / honey-caramel medium melanin.',
    photoLab: { L: 54.5, a: 15.8, b: 31.5 },
  },
  {
    id: 'med-olive',
    skinTone: 'Medium',
    undertone: 'Olive',
    standardName: 'Medium Classic Olive',
    standardHex: '#BC8859',
    tierLabel: 'Tier 4 · Medium / Wheatish',
    description: 'Medium wheatish complexion with prominent green-gold olive cast.',
    photoLab: { L: 52.5, a: 11.2, b: 28.5 },
  },

  // 5. TAN (Dusky / Bronze / Golden-Brown)
  {
    id: 'tan-cool',
    skinTone: 'Tan',
    undertone: 'Cool',
    standardName: 'Tan Cool Terracotta',
    standardHex: '#9D5E43',
    tierLabel: 'Tier 5 · Tan / Dusky / Bronze',
    description: 'High-melanin dusky bronze with cool red-mahogany depth.',
    photoLab: { L: 42.0, a: 19.5, b: 22.5 },
  },
  {
    id: 'tan-neutral',
    skinTone: 'Tan',
    undertone: 'Neutral',
    standardName: 'Tan Rich Caramel',
    standardHex: '#9B633F',
    tierLabel: 'Tier 5 · Tan / Dusky / Bronze',
    description: 'Balanced high-melanin dusky caramel-brown complexion.',
    photoLab: { L: 43.0, a: 16.0, b: 26.5 },
  },
  {
    id: 'tan-warm',
    skinTone: 'Tan',
    undertone: 'Warm',
    standardName: 'Tan Burnished Amber',
    standardHex: '#A4683D',
    tierLabel: 'Tier 5 · Tan / Dusky / Bronze',
    description: 'Rich golden-amber bronze with warm sun-kissed melanin.',
    photoLab: { L: 44.0, a: 17.2, b: 32.0 },
  },
  {
    id: 'tan-olive',
    skinTone: 'Tan',
    undertone: 'Olive',
    standardName: 'Tan Deep Dusky Olive',
    standardHex: '#8E5E36',
    tierLabel: 'Tier 5 · Tan / Dusky / Bronze',
    description: 'Dusky bronze-olive skin with deep muted golden-green warmth.',
    photoLab: { L: 41.0, a: 12.2, b: 27.5 },
  },

  // 6. DEEP (Dark / Deep Espresso)
  {
    id: 'deep-cool',
    skinTone: 'Deep',
    undertone: 'Cool',
    standardName: 'Deep Espresso Berry',
    standardHex: '#582F1E',
    tierLabel: 'Tier 6 · Deep / Dark Espresso',
    description: 'Very high melanin deep espresso with cool plum/reddish depth.',
    photoLab: { L: 26.0, a: 16.5, b: 16.0 },
  },
  {
    id: 'deep-neutral',
    skinTone: 'Deep',
    undertone: 'Neutral',
    standardName: 'Deep Rich Cocoa',
    standardHex: '#4F2B18',
    tierLabel: 'Tier 6 · Deep / Dark Espresso',
    description: 'Balanced deep dark brown / cocoa complexion.',
    photoLab: { L: 25.0, a: 13.5, b: 17.0 },
  },
  {
    id: 'deep-warm',
    skinTone: 'Deep',
    undertone: 'Warm',
    standardName: 'Deep Warm Mahogany',
    standardHex: '#62371E',
    tierLabel: 'Tier 6 · Deep / Dark Espresso',
    description: 'Deep golden-brown / warm mahogany with amber highlights.',
    photoLab: { L: 29.0, a: 15.8, b: 22.5 },
  },
  {
    id: 'deep-olive',
    skinTone: 'Deep',
    undertone: 'Olive',
    standardName: 'Deep Ebony Olive',
    standardHex: '#4A2B16',
    tierLabel: 'Tier 6 · Deep / Dark Espresso',
    description: 'Deep dark espresso carrying subtle muted olive-bronze depth.',
    photoLab: { L: 24.5, a: 10.5, b: 16.5 },
  },
];

export const STANDARD_SWATCH_MAP: Record<string, string> = STANDARD_SKIN_ANCHORS.reduce(
  (acc, item) => {
    acc[`${item.skinTone}-${item.undertone}`] = item.standardHex;
    return acc;
  },
  {} as Record<string, string>
);

export function getStandardAnchor(
  skinTone: string,
  undertone: string
): StandardSkinAnchor | undefined {
  return (
    STANDARD_SKIN_ANCHORS.find(
      (a) =>
        a.skinTone.toLowerCase() === skinTone.trim().toLowerCase() &&
        a.undertone.toLowerCase() === undertone.trim().toLowerCase()
    ) ||
    STANDARD_SKIN_ANCHORS.find(
      (a) =>
        a.skinTone.toLowerCase() === skinTone.trim().toLowerCase() &&
        a.undertone === 'Neutral'
    )
  );
}

export interface StandardMatchCandidate {
  anchor: StandardSkinAnchor;
  deltaE: number;
}

/**
 * Finds the top closest Standard Skin Anchors from photographed CIELAB (L*, a*, b*).
 * Applies optional gentle indoor-dimness compensation ONLY when scene exposure is dark
 * AND pigment chroma (a* + b*) is visibly low-melanin (prevents shaded Fair skin from
 * wrongly collapsing into Medium/Tan while never artificially lightening true deep melanin).
 */
export function matchStandardSkinCandidates(
  lab: { L: number; a: number; b: number },
  sceneInfo?: { frameMeanL?: number; sceneWhiteL?: number }
): {
  best: StandardMatchCandidate;
  top3: StandardMatchCandidate[];
  exposureCompensatedL: number;
} {
  let effectiveL = lab.L;

  // Dim ambient lighting guard for low-melanin complexions:
  // If scene luminance is low (< 128 on 0..255 luma) and pigment chroma (a + b) is mild (< 34),
  // restore photographic exposure gently (+3 to +9 L*) so shaded Fair skin stays Fair instead of Medium.
  const frameL = sceneInfo?.frameMeanL ?? 140;
  const whiteL = sceneInfo?.sceneWhiteL ?? 92;
  const pigmentSum = lab.a + lab.b;
  if ((frameL < 126 || whiteL < 85) && pigmentSum < 35 && lab.L >= 42 && lab.L <= 69) {
    const dimBoost = Math.min(9.5, Math.max(2.5, (128 - frameL) * 0.16 + (86 - Math.min(86, whiteL)) * 0.25));
    effectiveL = Math.min(76, lab.L + dimBoost);
  }

  const scored: StandardMatchCandidate[] = STANDARD_SKIN_ANCHORS.map((anchor) => {
    const dL = (effectiveL - anchor.photoLab.L) * 1.35;
    const dA = (lab.a - anchor.photoLab.a) * 1.1;
    const dB = (lab.b - anchor.photoLab.b) * 1.0;
    const deltaE = Number(Math.sqrt(dL * dL + dA * dA + dB * dB).toFixed(2));
    return { anchor, deltaE };
  });

  scored.sort((x, y) => x.deltaE - y.deltaE);
  return {
    best: scored[0],
    top3: scored.slice(0, 3),
    exposureCompensatedL: Number(effectiveL.toFixed(1)),
  };
}
