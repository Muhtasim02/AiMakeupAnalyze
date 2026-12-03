import { Product, ProductVariant } from '../types';
import { SKIN_TONE_HEX_PALETTE, hexToLab } from './skinColorPalette';

/**
 * Deterministic, calibrated cosmetic swatch colors for skin tone & undertone spectrum
 * Calibrated against standard dermatological CIELAB L* bands (Very Fair 80-100 down to Deep <48)
 */
const SWATCH_PALETTE: Record<string, Record<string, string>> = {
  'Very Fair': {
    ...SKIN_TONE_HEX_PALETTE['Very Fair'],
    Universal: SKIN_TONE_HEX_PALETTE['Very Fair'].Neutral,
  },
  Fair: {
    ...SKIN_TONE_HEX_PALETTE['Fair'],
    Universal: SKIN_TONE_HEX_PALETTE['Fair'].Neutral,
  },
  Light: {
    ...SKIN_TONE_HEX_PALETTE['Light'],
    Universal: SKIN_TONE_HEX_PALETTE['Light'].Neutral,
  },
  Medium: {
    ...SKIN_TONE_HEX_PALETTE['Medium'],
    Universal: SKIN_TONE_HEX_PALETTE['Medium'].Neutral,
  },
  Tan: {
    ...SKIN_TONE_HEX_PALETTE['Tan'],
    Universal: SKIN_TONE_HEX_PALETTE['Tan'].Neutral,
  },
  Deep: {
    ...SKIN_TONE_HEX_PALETTE['Deep'],
    Universal: SKIN_TONE_HEX_PALETTE['Deep'].Neutral,
  },
};

function normalizeToSixTones(tone?: string | null): string {
  const t = (tone || 'Medium').trim().toLowerCase();
  if (t.includes('very fair')) return 'Very Fair';
  if (t.includes('fair')) return 'Fair';
  if (t.includes('light')) return 'Light';
  if (t.includes('tan')) return 'Tan';
  if (t.includes('deep')) return 'Deep';
  return 'Medium';
}

/**
 * Returns an authentic cosmetic hex color for the 6 official skin tones & 4 undertones
 */
export function getSwatchHex(tone?: string | null, undertone?: string | null, _shadeName?: string | null): string {
  const normTone = normalizeToSixTones(tone);
  const normUndertone = (undertone || 'Neutral').trim();

  const toneMap = SWATCH_PALETTE[normTone];
  if (toneMap) {
    if (toneMap[normUndertone]) return toneMap[normUndertone];
    if (toneMap['Neutral']) return toneMap['Neutral'];
    if (toneMap['Warm']) return toneMap['Warm'];
    if (toneMap['Universal']) return toneMap['Universal'];
  }

  return '#B98C6B';
}

/**
 * Extracts clean base product name by removing shade identifiers in parentheses or after dashes
 * Example: "Fit Me Matte + Poreless Foundation (100 Porcelain)" -> "Fit Me Matte + Poreless Foundation"
 */
export function extractBaseProductName(name: string): string {
  if (!name) return '';
  return name
    .replace(/\s*\([^)]*\)\s*$/, '') // remove "(100 Porcelain)"
    .replace(/\s*-\s*(Shade|shade|No\.|#)?\s*\d+.*$/i, '') // remove "- 100 Porcelain"
    .trim();
}

/**
 * Extracts shade name from parenthesis if not explicitly set
 */
export function extractShadeFromTitle(title: string): string | null {
  if (!title) return null;
  const match = title.match(/\(([^)]+)\)/);
  if (match && match[1]) {
    return match[1].trim();
  }
  return null;
}

export function parseToneTokens(val?: string | null): string[] {
  if (!val) return [];
  return val
    .toLowerCase()
    .split(/[,/|;&+]|\band\b/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isSkinToneMatch(variantTone?: string | null, targetTone?: string | null): boolean {
  if (!targetTone || targetTone === 'All' || targetTone === 'Unknown') return true;
  if (!variantTone) return false;
  const tokens = parseToneTokens(variantTone);
  const tLower = targetTone.toLowerCase().trim();
  if (tokens.includes('universal') || tokens.includes('all') || tokens.includes(tLower)) return true;
  return false;
}

export function isUndertoneMatch(variantUndertone?: string | null, targetUndertone?: string | null): boolean {
  if (!targetUndertone || targetUndertone === 'All' || targetUndertone === 'Unknown') return true;
  if (!variantUndertone) return true;
  const tokens = parseToneTokens(variantUndertone);
  const tLower = targetUndertone.toLowerCase().trim();
  if (
    tokens.includes('universal') ||
    tokens.includes('all') ||
    tLower === 'neutral' ||
    tokens.includes('neutral') ||
    tokens.includes(tLower)
  ) {
    return true;
  }
  if ((tLower === 'warm' && tokens.includes('olive')) || (tLower === 'olive' && tokens.includes('warm'))) {
    return true;
  }
  return false;
}

/**
 * Deduplicates and groups a list of product records so each physical product appears ONCE.
 * All shades are aggregated into `product.variants` and can be switched dynamically on the card.
 */
export function deduplicateAndGroupProducts(
  products: Product[],
  preferredTone?: string,
  preferredUndertone?: string
): Product[] {
  if (!products || products.length === 0) return [];

  const groups = new Map<string, { baseProduct: Product; variants: ProductVariant[] }>();

  for (const p of products) {
    const cleanName = extractBaseProductName(p.name);
    const brand = p.brand || 'Cosmetic';
    const groupKey = `${brand.toLowerCase()}___${cleanName.toLowerCase()}`;

    // Extract shade name for this record
    const shadeName = p.shade || p.shadeName || extractShadeFromTitle(p.name) || 'Default Shade';
    const swatchHex = p.shadeHex || getSwatchHex(p.skinTone, p.undertone, shadeName);

    const variant: ProductVariant = {
      variantId: typeof p.productId === 'number' ? p.productId : Number(String(p.id).replace('prod_', '') || 1),
      productId: typeof p.productId === 'number' ? p.productId : Number(String(p.id).replace('prod_', '') || 1),
      shadeName,
      skinTone: p.skinTone || 'Medium',
      undertone: p.undertone || 'Warm',
      swatchHex,
      imageUrl: p.imageUrl || p.image,
      purchaseLink: p.purchaseLink || p.sourceUrl || p.officialUrl || '#',
      isVerified: p.isVerified ?? true,
      isActive: true,
    };

    if (!groups.has(groupKey)) {
      // First instance of this base product
      const baseProduct: Product = {
        ...p,
        name: cleanName,
        shade: shadeName,
        shadeName: shadeName,
        shadeHex: swatchHex,
        sourceUrl: p.sourceUrl || p.officialUrl || p.purchaseLink,
        purchaseLink: p.purchaseLink || p.sourceUrl || p.officialUrl || '#',
      };

      const initialVariants: ProductVariant[] = [];
      // If the incoming product already has variants from DB, include them
      if (p.variants && p.variants.length > 0) {
        for (const v of p.variants) {
          initialVariants.push({
            ...v,
            swatchHex: v.swatchHex || getSwatchHex(v.skinTone, v.undertone, v.shadeName),
          });
        }
      } else {
        initialVariants.push(variant);
      }

      groups.set(groupKey, {
        baseProduct,
        variants: initialVariants,
      });
    } else {
      // Subsequent shade of the same product
      const existing = groups.get(groupKey)!;
      // Add variant if not already present
      const alreadyHasVariant = existing.variants.some(
        (v) => v.shadeName.toLowerCase() === shadeName.toLowerCase()
      );
      if (!alreadyHasVariant) {
        existing.variants.push(variant);
      }
    }
  }

  // Finalize each grouped product: pick best active shade & attach full variant list
  const results: Product[] = [];

  for (const { baseProduct, variants } of groups.values()) {
    // Sort variants by shade name / tone
    const sortedVariants = [...variants].sort((a, b) => a.shadeName.localeCompare(b.shadeName));

    // Choose default active variant:
    // Priority 1: If baseProduct has an explicitly recommended target shade from recommendation engine,
    // and that shade exists in variants, use it!
    let defaultVariant: ProductVariant | undefined;
    const designatedShade = baseProduct.shade || baseProduct.shadeName;
    if (designatedShade) {
      defaultVariant = sortedVariants.find(
        (v) => v.shadeName.toLowerCase() === designatedShade.toLowerCase()
      );
    }

    // Priority 2: When preferredTone (and optional preferredUndertone) is specified (e.g. after skin analysis),
    // find the authentic shade variant matching the customer's analyzed profile!
    if (!defaultVariant && preferredTone && preferredTone !== 'All' && preferredTone !== 'Unknown') {
      const pTone = preferredTone.toLowerCase();
      const pUnder = preferredUndertone && preferredUndertone !== 'All' && preferredUndertone !== 'Unknown'
        ? preferredUndertone.toLowerCase()
        : null;

      // 1. Verified variant matching both skinTone AND undertone
      defaultVariant = sortedVariants.find((v) => {
        return (v.isVerified ?? true) && isSkinToneMatch(v.skinTone, pTone) && isUndertoneMatch(v.undertone, pUnder);
      });

      // 2. Any variant matching both skinTone AND undertone
      if (!defaultVariant) {
        defaultVariant = sortedVariants.find((v) => {
          return isSkinToneMatch(v.skinTone, pTone) && isUndertoneMatch(v.undertone, pUnder);
        });
      }

      // 3. Any variant matching skinTone
      if (!defaultVariant) {
        defaultVariant = sortedVariants.find((v) => isSkinToneMatch(v.skinTone, pTone));
      }
    }

    // Priority 3: Fallback to first variant
    if (!defaultVariant) {
      defaultVariant = sortedVariants[0];
    }

    const isPh = (u?: string | null) => !u || u.includes('product_foundation_bottle') || u.includes('placeholder');
    const bestProductImg = !isPh(baseProduct.imageUrl) ? baseProduct.imageUrl : (!isPh(baseProduct.image) ? baseProduct.image : null);
    const bestVariantImg = !isPh(defaultVariant.imageUrl) ? defaultVariant.imageUrl : null;
    const resolvedImg = bestProductImg || bestVariantImg || baseProduct.imageUrl || baseProduct.image || defaultVariant.imageUrl;

    const finalized: Product = {
      ...baseProduct,
      shade: defaultVariant.shadeName,
      shadeName: defaultVariant.shadeName,
      shadeHex: defaultVariant.swatchHex || getSwatchHex(defaultVariant.skinTone, defaultVariant.undertone, defaultVariant.shadeName),
      skinTone: defaultVariant.skinTone || baseProduct.skinTone,
      undertone: defaultVariant.undertone || baseProduct.undertone,
      imageUrl: resolvedImg,
      image: resolvedImg,
      purchaseLink: defaultVariant.purchaseLink || baseProduct.purchaseLink,
      sourceUrl: defaultVariant.purchaseLink || baseProduct.sourceUrl || baseProduct.purchaseLink,
      variants: sortedVariants,
      hasVariants: sortedVariants.length > 1,
      variantCount: sortedVariants.length,
    };

    results.push(finalized);
  }

  return results;
}

export type ShadeMatchTier = 1 | 2 | 3;

export interface PrioritizedVariantMatch {
  variant: ProductVariant;
  tier: ShadeMatchTier;
  tierLabel: string;
  resolvedHex: string;
}

/**
 * Ensures any variant has a normalized uppercase #RRGGBB hex code.
 */
export function getNormalizedHex(
  swatchHex?: string | null,
  skinTone?: string | null,
  undertone?: string | null,
  shadeName?: string | null
): string {
  const raw = (swatchHex || '').trim();
  if (/^#[0-9A-F]{6}$/i.test(raw)) {
    return raw.toUpperCase();
  }
  if (/^#[0-9A-F]{3}$/i.test(raw)) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`.toUpperCase();
  }
  return getSwatchHex(skinTone, undertone, shadeName).toUpperCase();
}

function isExactTokenMatch(fieldVal: string | null | undefined, target: string): boolean {
  if (!fieldVal) return false;
  const tokens = parseToneTokens(fieldVal);
  return tokens.includes(target.toLowerCase().trim());
}

function isUniversalField(fieldVal: string | null | undefined): boolean {
  if (!fieldVal) return false;
  const tokens = parseToneTokens(fieldVal);
  return tokens.includes('universal') || tokens.includes('all');
}

function getDeltaEFromHex(hexA: string, hexB: string): number {
  const a = hexToLab(hexA);
  const b = hexToLab(hexB);
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
}

/**
 * Filters and ranks all matching shade variants of a product strictly by priority:
 *   Tier 1: Exact SkinTone AND Exact Undertone
 *   Tier 2: Exact SkinTone (compatible or other undertone)
 *   Tier 3: Universal / All shades
 */
export function getPrioritizedMatchingVariants(
  product: Product,
  targetTone?: string | null,
  targetUndertone?: string | null,
  userHex?: string | null
): PrioritizedVariantMatch[] {
  const rawVariants: ProductVariant[] =
    product.variants && product.variants.length > 0
      ? product.variants
      : [
          {
            variantId: Number(String(product.id || product.productId || '1').replace('prod_', '') || 1),
            productId: Number(String(product.id || product.productId || '1').replace('prod_', '') || 1),
            shadeName: product.shade || product.shadeName || 'Natural Shade',
            skinTone: product.skinTone || 'Universal',
            undertone: product.undertone || 'Universal',
            swatchHex: product.shadeHex,
            swatchImageUrl: undefined,
            imageUrl: product.imageUrl || product.image,
            purchaseLink: product.purchaseLink || product.sourceUrl || product.officialUrl || '#',
            isVerified: product.isVerified ?? true,
            isActive: true,
          },
        ];

  // Deduplicate variants by shadeName cleanly
  const seenShades = new Set<string>();
  const uniqueVariants: ProductVariant[] = [];
  for (const v of rawVariants) {
    const key = (v.shadeName || 'Default Shade').trim().toLowerCase();
    if (!seenShades.has(key)) {
      seenShades.add(key);
      uniqueVariants.push(v);
    }
  }

  const normTone = targetTone && targetTone !== 'All' && targetTone !== 'Unknown' ? targetTone.trim() : '';
  const normUnder =
    targetUndertone && targetUndertone !== 'All' && targetUndertone !== 'Unknown'
      ? targetUndertone.trim()
      : '';

  interface ScoredMatch extends PrioritizedVariantMatch {
    subRank: number;
    colorDistance: number;
  }

  const scored: ScoredMatch[] = [];

  for (const variant of uniqueVariants) {
    const vTone = variant.skinTone ?? product.skinTone ?? '';
    const vUnder = variant.undertone ?? product.undertone ?? '';
    const resolvedHex = getNormalizedHex(variant.swatchHex, vTone || normTone, vUnder || normUnder, variant.shadeName);

    let tier: ShadeMatchTier | null = null;
    let tierLabel = '';
    let subRank = 99;

    const exactTone = normTone ? isExactTokenMatch(vTone, normTone) : false;
    const universalTone = isUniversalField(vTone) || !vTone.trim();
    const exactUnder = normUnder ? isExactTokenMatch(vUnder, normUnder) : false;
    const universalUnder = isUniversalField(vUnder) || !vUnder.trim();
    const compatibleUnder =
      !normUnder ||
      exactUnder ||
      universalUnder ||
      isExactTokenMatch(vUnder, 'neutral') ||
      (normUnder.toLowerCase() === 'warm' && isExactTokenMatch(vUnder, 'olive')) ||
      (normUnder.toLowerCase() === 'olive' && isExactTokenMatch(vUnder, 'warm'));

    if (!normTone) {
      // No specific skin tone target — match by undertone then universal
      if (exactUnder) {
        tier = 1;
        tierLabel = 'Exact Undertone Match';
        subRank = 0;
      } else if (universalTone || universalUnder || compatibleUnder) {
        tier = 3;
        tierLabel = 'Universal Shade';
        subRank = 1;
      }
    } else if (exactTone && exactUnder) {
      // Priority 1: Exact SkinTone AND Exact Undertone
      tier = 1;
      tierLabel = 'Skin Tone & Undertone Match';
      subRank = 0;
    } else if (exactTone) {
      // Priority 2: Exact SkinTone (compatible undertone slightly before contrasting)
      tier = 2;
      tierLabel = 'Skin Tone Match';
      subRank = compatibleUnder ? (isUniversalField(vUnder) ? 1 : 2) : 3;
    } else if (universalTone) {
      // Priority 3: Universal / All
      tier = 3;
      tierLabel = 'Universal Shade';
      subRank = exactUnder ? 0 : compatibleUnder ? 1 : 2;
    } else if (universalUnder && !vTone.trim()) {
      tier = 3;
      tierLabel = 'Universal Shade';
      subRank = 2;
    }

    if (tier !== null) {
      const colorDistance =
        userHex && /^#[0-9A-F]{6}$/i.test(userHex.trim())
          ? getDeltaEFromHex(resolvedHex, userHex.trim())
          : 999;

      scored.push({
        variant: {
          ...variant,
          swatchHex: resolvedHex,
        },
        tier,
        tierLabel,
        resolvedHex,
        subRank,
        colorDistance,
      });
    }
  }

  scored.sort((a, b) => {
    if (a.tier !== b.tier) return a.tier - b.tier;
    if (a.subRank !== b.subRank) return a.subRank - b.subRank;
    if (a.colorDistance !== b.colorDistance) return a.colorDistance - b.colorDistance;
    const aVer = a.variant.isVerified ? 1 : 0;
    const bVer = b.variant.isVerified ? 1 : 0;
    if (bVer !== aVer) return bVer - aVer;
    return a.variant.shadeName.localeCompare(b.variant.shadeName);
  });

  return scored.map(({ variant, tier, tierLabel, resolvedHex }) => ({
    variant,
    tier,
    tierLabel,
    resolvedHex,
  }));
}

/**
 * Picks the single highest-priority matching shade for a product
 * (Tone + Undertone > Tone > Universal), with fallback to its primary shade if none matched explicitly.
 */
export function getBestMatchingShade(
  product: Product,
  targetTone?: string | null,
  targetUndertone?: string | null,
  userHex?: string | null
): PrioritizedVariantMatch | null {
  const matches = getPrioritizedMatchingVariants(product, targetTone, targetUndertone, userHex);
  if (matches.length > 0) return matches[0];

  const fallbackVariant = product.variants?.[0] || {
    variantId: Number(String(product.id || product.productId || '1').replace('prod_', '') || 1),
    productId: Number(String(product.id || product.productId || '1').replace('prod_', '') || 1),
    shadeName: product.shade || product.shadeName || 'Natural Shade',
    skinTone: product.skinTone || 'Universal',
    undertone: product.undertone || 'Universal',
    swatchHex: product.shadeHex,
    imageUrl: product.imageUrl || product.image,
    purchaseLink: product.purchaseLink || '#',
    isVerified: product.isVerified ?? true,
    isActive: true,
  };

  return {
    variant: fallbackVariant,
    tier: 3,
    tierLabel: 'Universal Shade',
    resolvedHex: getNormalizedHex(
      fallbackVariant.swatchHex || product.shadeHex,
      fallbackVariant.skinTone || targetTone,
      fallbackVariant.undertone || targetUndertone,
      fallbackVariant.shadeName
    ),
  };
}

/**
 * Ensures recommended products have the complete variant catalog merged from catalogProducts
 * so multi-shade swatch cards and row matching always see every shade of each product.
 */
export function hydrateProductsWithCatalogVariants(
  recommendedProducts: Product[],
  catalogProducts: Product[]
): Product[] {
  if (!recommendedProducts || recommendedProducts.length === 0) return [];
  if (!catalogProducts || catalogProducts.length === 0) return recommendedProducts;

  const catalogByKey = new Map<string, ProductVariant[]>();
  for (const cp of catalogProducts) {
    const cleanName = extractBaseProductName(cp.name).toLowerCase();
    const brand = (cp.brand || 'cosmetic').toLowerCase();
    const key = `${brand}___${cleanName}`;
    const existing = catalogByKey.get(key) || [];
    const cpVariants = cp.variants && cp.variants.length > 0 ? cp.variants : [];
    for (const v of cpVariants) {
      if (!existing.some((ev) => ev.shadeName.toLowerCase() === v.shadeName.toLowerCase())) {
        existing.push(v);
      }
    }
    catalogByKey.set(key, existing);
  }

  return recommendedProducts.map((rec) => {
    const cleanName = extractBaseProductName(rec.name).toLowerCase();
    const brand = (rec.brand || 'cosmetic').toLowerCase();
    const key = `${brand}___${cleanName}`;
    const catalogVariants = catalogByKey.get(key);
    if (!catalogVariants || catalogVariants.length === 0) return rec;

    const merged = [...(rec.variants || [])];
    for (const cv of catalogVariants) {
      if (!merged.some((mv) => mv.shadeName.toLowerCase() === cv.shadeName.toLowerCase())) {
        merged.push(cv);
      }
    }
    return {
      ...rec,
      variants: merged,
      variantCount: merged.length,
      hasVariants: merged.length > 1,
    };
  });
}

