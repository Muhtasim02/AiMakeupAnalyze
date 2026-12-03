import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Heart, Scale, ExternalLink, CheckCircle2, XCircle, Check, Palette, X, Star } from 'lucide-react';
import { Product, ProductVariant } from '../types';
import { ProductImage } from './ProductImage';
import {
  getSwatchHex,
  getPrioritizedMatchingVariants,
  getNormalizedHex,
  PrioritizedVariantMatch,
} from '../utils/productUtils';

interface ProductCardProps {
  product: Product;
  isFavorite: boolean;
  isInCompare: boolean;
  onToggleFavorite: (productId: string) => void;
  onToggleCompare: (productId: string) => void;
  onSelectProduct: (productId: string, shadeName?: string) => void;
  recommendationContext?: {
    skinTone: string;
    undertone: string;
    userHex?: string;
  };
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isFavorite,
  isInCompare,
  onToggleFavorite,
  onToggleCompare,
  onSelectProduct,
  recommendationContext,
}) => {
  // Variants and active shade state
  const variants: ProductVariant[] = product.variants && product.variants.length > 0
    ? product.variants
    : [
        {
          variantId: Number(product.id?.replace('prod_', '') || product.productId || 1),
          productId: Number(product.id?.replace('prod_', '') || product.productId || 1),
          shadeName: product.shade || product.shadeName || 'Default Shade',
          skinTone: product.skinTone || 'Medium',
          undertone: product.undertone || 'Warm',
          swatchHex: product.shadeHex || getSwatchHex(product.skinTone, product.undertone),
          imageUrl: product.imageUrl || product.image,
          purchaseLink: product.purchaseLink || product.sourceUrl || product.officialUrl || '#',
          isVerified: product.isVerified ?? true,
          isActive: true,
        },
      ];

  const getMatchingVariant = (p: Product, vars: ProductVariant[]): ProductVariant => {
    // 1. If explicit target shade is provided and exists in variants
    const targetShade = p.shade || p.shadeName;
    if (targetShade) {
      const match = vars.find(
        (v) => v.shadeName.toLowerCase() === targetShade.toLowerCase()
      );
      if (match) return match;
    }

    // 2. Exact skin tone and undertone match
    if (p.skinTone && p.skinTone !== 'Unknown' && p.skinTone !== 'All') {
      const pTone = p.skinTone.toLowerCase();
      const pUnder = p.undertone && p.undertone !== 'Unknown' && p.undertone !== 'All' ? p.undertone.toLowerCase() : null;

      const matchTone = (t?: string | null) => {
        if (!t) return false;
        const low = t.toLowerCase();
        return low.includes(pTone) || low.includes('universal');
      };

      const matchUnder = (u?: string | null) => {
        if (!pUnder) return true;
        if (!u) return false;
        const low = u.toLowerCase();
        return low.includes(pUnder) || low.includes('universal') || low.includes('neutral') || pUnder === 'neutral';
      };

      const exactVerified = vars.find((v) => v.isVerified && matchTone(v.skinTone) && matchUnder(v.undertone));
      if (exactVerified) return exactVerified;

      const anyVerifiedTone = vars.find((v) => v.isVerified && matchTone(v.skinTone));
      if (anyVerifiedTone) return anyVerifiedTone;

      const anyToneMatch = vars.find((v) => matchTone(v.skinTone));
      if (anyToneMatch) return anyToneMatch;
    }

    return vars[0];
  };

  const isRecommendationMode = Boolean(recommendationContext);

  const prioritizedMatches = useMemo<PrioritizedVariantMatch[]>(() => {
    if (!recommendationContext) return [];
    const matches = getPrioritizedMatchingVariants(
      product,
      recommendationContext.skinTone,
      recommendationContext.undertone,
      recommendationContext.userHex
    );
    if (matches.length > 0) return matches;

    const fallbackVar = variants[0];
    return [
      {
        variant: fallbackVar,
        tier: 3,
        tierLabel: 'Universal Shade',
        resolvedHex: getNormalizedHex(
          fallbackVar.swatchHex || product.shadeHex,
          fallbackVar.skinTone,
          fallbackVar.undertone,
          fallbackVar.shadeName
        ),
      },
    ];
  }, [
    product,
    variants,
    recommendationContext?.skinTone,
    recommendationContext?.undertone,
    recommendationContext?.userHex,
  ]);

  const topMatchingShades = useMemo(() => prioritizedMatches.slice(0, 5), [prioritizedMatches]);
  const extraMatchingShades = useMemo(() => prioritizedMatches.slice(5), [prioritizedMatches]);

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant>(() =>
    isRecommendationMode && prioritizedMatches[0]
      ? prioritizedMatches[0].variant
      : getMatchingVariant(product, variants)
  );
  const [isShadeMenuOpen, setIsShadeMenuOpen] = useState(false);
  const [isExtraShadesOpen, setIsExtraShadesOpen] = useState(false);
  const [hasClickedShade, setHasClickedShade] = useState(false);
  const shadeMenuRef = useRef<HTMLDivElement>(null);
  const extraShadesRef = useRef<HTMLDivElement>(null);

  // Sync when product or matching profile changes
  useEffect(() => {
    if (isRecommendationMode && prioritizedMatches.length > 0) {
      setSelectedVariant(prioritizedMatches[0].variant);
      setHasClickedShade(false);
      setIsExtraShadesOpen(false);
    } else if (variants.length > 0) {
      setSelectedVariant(getMatchingVariant(product, variants));
    }
  }, [
    product.id,
    product.shade,
    product.shadeName,
    product.skinTone,
    product.undertone,
    isRecommendationMode,
    recommendationContext?.skinTone,
    recommendationContext?.undertone,
  ]);

  // Close menus when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (shadeMenuRef.current && !shadeMenuRef.current.contains(event.target as Node)) {
        setIsShadeMenuOpen(false);
      }
      if (extraShadesRef.current && !extraShadesRef.current.contains(event.target as Node)) {
        setIsExtraShadesOpen(false);
      }
    }
    if (isShadeMenuOpen || isExtraShadesOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isShadeMenuOpen, isExtraShadesOpen]);

  const isPlaceholderImage = (url?: string | null): boolean => {
    if (!url || typeof url !== 'string') return true;
    const lower = url.toLowerCase().trim();
    return (
      lower === '' ||
      lower.includes('product_foundation_bottle') ||
      lower.includes('placeholder') ||
      lower.includes('blank.gif') ||
      lower.includes('pixel.gif')
    );
  };

  const activeShadeName = selectedVariant?.shadeName || product.shade || product.shadeName || 'Natural Shade';
  const activeSkinTone = selectedVariant?.skinTone || product.skinTone || 'Medium';
  const activeUndertone = selectedVariant?.undertone || product.undertone || 'Warm';
  const activeShadeHex = selectedVariant?.swatchHex || product.shadeHex || getSwatchHex(activeSkinTone, activeUndertone, activeShadeName);
  
  const variantImg = selectedVariant?.imageUrl;
  const productImg = product.imageUrl || product.image;
  const hasCustomVariantImg = variantImg && !isPlaceholderImage(variantImg) && variantImg !== productImg && hasClickedShade;
  const activeImage = hasCustomVariantImg ? variantImg : (!isPlaceholderImage(productImg) ? productImg : (!isPlaceholderImage(variantImg) ? variantImg : productImg || variantImg));
  
  const activePurchaseLink = selectedVariant?.purchaseLink || product.purchaseLink || product.sourceUrl || product.officialUrl;

  const isAvailable = product.isAvailableInCountry ?? (product.availability?.includes('Available in') || product.availability === 'In Stock');
  const displayAvailability = isAvailable ? 'In Stock' : 'Out of Stock';

  const reviewsCount = Number(product.reviewsCount || 0);
  const rating = reviewsCount > 0 && product.rating ? Number(product.rating) : 0;

  const handleSelectShade = (v: ProductVariant, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedVariant(v);
    setHasClickedShade(true);
    setIsShadeMenuOpen(false);
    setIsExtraShadesOpen(false);
  };

  return (
    <div
      onClick={() => onSelectProduct(product.id, isRecommendationMode ? activeShadeName : undefined)}
      className="group relative flex flex-col bg-white rounded-2xl border border-[#FFE5D9] overflow-visible shadow-xs hover:shadow-md hover:border-[#E5989B]/70 transition-all duration-300 cursor-pointer"
    >
      
      {/* Product Image Area with Match Score and Quick Compare */}
      <div className="relative aspect-[4/3] bg-[#FFE5D9]/20 rounded-t-2xl overflow-hidden">
        <ProductImage
          src={activeImage}
          alt={`${product.name} - ${activeShadeName}`}
          category={product.category}
          shadeHex={activeShadeHex}
          shadeName={activeShadeName}
          isVerified={product.isVerified ?? Boolean(activeImage && (activePurchaseLink || product.barcode))}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
        />

        {/* Match Percentage Callout */}
        <div className="absolute top-3 left-3 bg-stone-900/90 text-white backdrop-blur-md px-2.5 py-1 rounded-md text-xs font-semibold tracking-wide flex items-center gap-1 shadow-sm pointer-events-none">
          <span className="font-mono-nums text-[#FFB4A2] font-bold">{product.matchPercentage || product.matchScore || 90}%</span>
          <span className="text-[11px] text-[#FFE5D9]">Match</span>
        </div>

        {/* Compare shortcut in top corner (Compare part: stops propagation) */}
        <div className="absolute top-3 right-3 flex items-center gap-1.5 z-10">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCompare(product.id);
            }}
            title={isInCompare ? 'Remove from Compare' : 'Add to Compare'}
            className={`p-2 rounded-full backdrop-blur-md transition-all cursor-pointer ${
              isInCompare
                ? 'bg-gradient-to-r from-[#E5989B] to-[#C97A7E] text-white shadow-sm'
                : 'bg-white/90 text-stone-700 hover:bg-white hover:text-[#A8585D] shadow-xs'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Current Active Shade Badge */}
        <div className="absolute bottom-3 left-3 flex items-center gap-2 bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-md text-[11px] text-stone-800 shadow-xs border border-[#FFE5D9] pointer-events-none z-10">
          <span
            className="w-3 h-3 rounded-full border border-black/15 shrink-0"
            style={{ backgroundColor: activeShadeHex }}
            aria-hidden="true"
          />
          <span className="truncate max-w-[140px] font-medium">{activeShadeName}</span>
          {hasClickedShade && (
            <span className="text-[10px] text-[#A8585D] border-l border-[#FFE5D9] pl-1.5 ml-0.5 font-semibold">
              {activeSkinTone} · {activeUndertone}
            </span>
          )}
        </div>
      </div>

      {/* Card Content */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          {/* Metadata line: Brand · Category */}
          <div className="flex items-center gap-2 text-xs text-stone-500 uppercase tracking-wider mb-1.5 font-medium">
            <span>{product.brand}</span>
            <span aria-hidden="true">·</span>
            <span>{product.category}</span>
          </div>

          {/* Product Title */}
          <h3
            className="text-sm font-semibold text-stone-900 group-hover:text-[#A8585D] transition-colors line-clamp-2 leading-snug"
            title={`${product.name} (Click to view shades and reviews)`}
          >
            {product.name}
          </h3>

          {/* Tone & Undertone specifications: Only shown when shade is clicked */}
          {hasClickedShade && (
            <div className="flex items-center gap-2 text-xs text-stone-700 mt-2 animate-fadeIn bg-[#FFE5D9]/30 px-2.5 py-1 rounded-lg border border-[#FFE5D9] w-fit">
              <span>Tone: <strong className="font-semibold text-stone-900">{activeSkinTone}</strong></span>
              <span aria-hidden="true" className="text-stone-300">·</span>
              <span>Undertone: <strong className="font-semibold text-stone-900">{activeUndertone}</strong></span>
            </div>
          )}

          {/* Recommendation mode: All Matching Shades rendered as Round Hex Boxes (Top 5 + Extra Box) */}
          {isRecommendationMode && prioritizedMatches.length > 0 && (
            <div
              className="mt-3 pt-2.5 border-t border-[#FFE5D9]/60 space-y-2 relative"
              ref={extraShadesRef}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-stone-500">
                  Matching Shades ({prioritizedMatches.length})
                </span>
                <span className="font-mono-nums text-stone-500">
                  {hasClickedShade ? activeShadeHex.toUpperCase() : 'Tap shade to inspect'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {topMatchingShades.map((match) => {
                  const isSelected = selectedVariant?.shadeName === match.variant.shadeName;
                  return (
                    <button
                      key={`${match.variant.variantId || match.variant.productId}-${match.variant.shadeName}`}
                      type="button"
                      onClick={(e) => handleSelectShade(match.variant, e)}
                      title={`${match.variant.shadeName} · ${match.resolvedHex} (${match.tierLabel})`}
                      aria-label={`Select shade ${match.variant.shadeName} (${match.resolvedHex})`}
                      className={`w-7 h-7 rounded-full border transition-all cursor-pointer relative shrink-0 ${
                        isSelected
                          ? 'ring-2 ring-[#A8585D] ring-offset-2 border-stone-900/30 scale-105 shadow-xs'
                          : 'border-black/20 hover:scale-105 hover:border-[#A8585D]'
                      }`}
                      style={{ backgroundColor: match.resolvedHex }}
                    />
                  );
                })}

                {extraMatchingShades.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsExtraShadesOpen((prev) => !prev);
                    }}
                    title={`View ${extraMatchingShades.length} more matching shades`}
                    aria-label={`View ${extraMatchingShades.length} more matching shades`}
                    className={`h-7 min-w-[28px] px-2 rounded-full border text-[11px] font-bold font-mono-nums transition-all cursor-pointer flex items-center justify-center shrink-0 ${
                      isExtraShadesOpen || extraMatchingShades.some((m) => m.variant.shadeName === selectedVariant?.shadeName)
                        ? 'bg-[#241B1D] text-white border-[#241B1D] shadow-xs'
                        : 'bg-[#FDF9F7] text-[#A8585D] border-[#E5989B]/60 hover:bg-[#FFE5D9]/50'
                    }`}
                  >
                    +{extraMatchingShades.length}
                  </button>
                )}
              </div>

              {/* Clicked shade name reveal */}
              {hasClickedShade && (
                <div className="text-xs text-stone-800 flex items-center justify-between gap-2 pt-0.5 animate-fadeIn">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: activeShadeHex }}
                    />
                    <span className="font-semibold text-stone-900 truncate">{activeShadeName}</span>
                  </div>
                  <span className="text-[10px] font-medium text-[#A8585D] shrink-0">
                    {prioritizedMatches.find((m) => m.variant.shadeName === activeShadeName)?.tierLabel || `${activeSkinTone} · ${activeUndertone}`}
                  </span>
                </div>
              )}

              {/* Extra shades popover when >5 matching shades */}
              {isExtraShadesOpen && extraMatchingShades.length > 0 && (
                <div
                  className="absolute bottom-full left-0 right-0 mb-2 bg-white rounded-2xl border border-[#FFE5D9] shadow-xl p-3 z-50 animate-fadeIn"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#FFE5D9]">
                    <span className="text-xs font-bold text-stone-900">
                      Other Matching Shades ({extraMatchingShades.length})
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsExtraShadesOpen(false);
                      }}
                      className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {extraMatchingShades.map((match) => {
                      const isSelected = selectedVariant?.shadeName === match.variant.shadeName;
                      return (
                        <button
                          key={`${match.variant.variantId || match.variant.productId}-${match.variant.shadeName}`}
                          type="button"
                          onClick={(e) => handleSelectShade(match.variant, e)}
                          className={`w-full text-left p-1.5 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-gradient-to-r from-[#E5989B] to-[#C97A7E] text-white font-medium shadow-2xs'
                              : 'hover:bg-[#FFE5D9]/40 text-stone-800'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-5 h-5 rounded-full border border-black/20 shrink-0"
                              style={{ backgroundColor: match.resolvedHex }}
                            />
                            <div className="truncate">
                              <div className="font-semibold truncate text-[11px] leading-tight">
                                {match.variant.shadeName}
                              </div>
                              <div className={`text-[10px] ${isSelected ? 'text-[#FFE5D9]' : 'text-stone-500'}`}>
                                {match.resolvedHex} · {match.tierLabel}
                              </div>
                            </div>
                          </div>
                          {isSelected && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recommendation Reason snippet */}
          {product.reason && (
            <p className="text-[11px] text-stone-600 mt-2 line-clamp-2 bg-[#FDF9F7] p-2 rounded-lg border border-[#FFE5D9]/70 leading-relaxed">
              {product.reason}
            </p>
          )}
        </div>

        {/* Footer Area: Rating on up of Price, Availability, Shade Swatch Selector, Love/Favorite, Store Link */}
        <div className="pt-3 border-t border-[#FFE5D9]/60 flex items-center justify-between gap-2 relative">
          <div>
            {/* Review Rating (on up of price) - Only shown when people add reviews */}
            {reviewsCount > 0 && (
              <div className="flex items-center gap-1.5 mb-1">
                <div className="flex items-center text-amber-500">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400 shrink-0" />
                </div>
                <span className="font-bold text-stone-900 text-xs font-mono-nums leading-none">
                  {rating.toFixed(1)}
                </span>
                <span className="text-[11px] text-stone-500 font-mono-nums leading-none">
                  ({reviewsCount})
                </span>
              </div>
            )}

            <div className="text-base font-semibold text-stone-950 font-mono-nums">
              {product.currency}{(product.price || 0).toLocaleString()}
            </div>
            
            <div className={`text-[11px] font-medium flex items-center gap-1 mt-0.5 ${
              isAvailable ? 'text-emerald-700' : 'text-rose-700'
            }`}>
              {isAvailable ? (
                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
              ) : (
                <XCircle className="w-3 h-3 text-rose-600 shrink-0" />
              )}
              <span className="truncate max-w-[110px] sm:max-w-[130px] font-medium">{displayAvailability}</span>
            </div>
          </div>

          {/* Action Row: Shade Swatch Selector (normal mode only), Love Icon (love part), Store Button (store part) */}
          <div className="flex items-center gap-2 shrink-0" ref={shadeMenuRef}>
            
            {/* ROUND SHADE SELECTOR (Normal catalog view keeps single round box) */}
            {!isRecommendationMode && (
            <div className="relative">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setHasClickedShade(true);
                  setIsShadeMenuOpen(!isShadeMenuOpen);
                }}
                title={
                  variants.length > 1
                    ? `Click to select from ${variants.length} shades (shows undertone & tone)`
                    : `Active shade: ${activeShadeName} (Click to show skin tone & undertone)`
                }
                className="relative p-1 rounded-full hover:bg-[#FFE5D9]/50 transition-all cursor-pointer flex items-center justify-center border border-[#FFE5D9] hover:border-[#E5989B] group/swatch"
              >
                {/* Outer Color Circle */}
                <span
                  className="w-6 h-6 rounded-full border border-black/20 shadow-xs block transition-transform group-hover/swatch:scale-105"
                  style={{ backgroundColor: activeShadeHex }}
                />
                
                {/* Multiple shades indicator badge */}
                {variants.length > 1 && (
                  <span className="absolute -top-1 -right-1 bg-gradient-to-r from-[#E5989B] to-[#C97A7E] text-white text-[9px] font-bold px-1 rounded-full shadow-xs leading-none py-0.5 border border-white">
                    {variants.length}
                  </span>
                )}
              </button>

              {/* INTERACTIVE ROUND SHADE POPUP */}
              {isShadeMenuOpen && (
                <div
                  className="absolute bottom-full right-0 mb-2 w-64 bg-white rounded-2xl border border-[#FFE5D9] shadow-xl p-3 z-50 animate-fadeIn"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#FFE5D9]">
                    <div className="flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-[#A8585D]" />
                      <span className="text-xs font-bold text-stone-900">
                        Select Shade ({variants.length})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsShadeMenuOpen(false);
                      }}
                      className="p-1 text-stone-400 hover:text-stone-700 rounded-lg cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {variants.map((v) => {
                      const isSelected = selectedVariant?.shadeName === v.shadeName;
                      const swatch = v.swatchHex || getSwatchHex(v.skinTone, v.undertone, v.shadeName);

                      return (
                        <button
                          key={`${v.variantId || v.productId}-${v.shadeName}`}
                          type="button"
                          onClick={(e) => handleSelectShade(v, e)}
                          className={`w-full text-left p-1.5 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-gradient-to-r from-[#E5989B] to-[#C97A7E] text-white font-medium shadow-2xs'
                              : 'hover:bg-[#FFE5D9]/40 text-stone-800'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-4 h-4 rounded-full border border-black/20 shrink-0 shadow-2xs"
                              style={{ backgroundColor: swatch }}
                            />
                            <div className="truncate">
                              <div className="font-semibold truncate text-[11px] leading-tight">
                                {v.shadeName}
                              </div>
                              <div className={`text-[10px] ${isSelected ? 'text-[#FFE5D9]' : 'text-stone-500'}`}>
                                {v.skinTone} · {v.undertone}
                              </div>
                            </div>
                          </div>

                          {isSelected && <Check className="w-3.5 h-3.5 text-white shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            )}

            {/* ADD TO FAVORITES / LOVE ICON (Love part: stops propagation) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(product.id);
              }}
              title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              className={`p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center ${
                isFavorite
                  ? 'bg-[#FAD2E1]/60 text-[#A8585D] border border-[#E5989B]/50 shadow-2xs hover:bg-[#FAD2E1]'
                  : 'text-stone-400 hover:text-[#E5989B] hover:bg-[#FAD2E1]/30 border border-[#FFE5D9] bg-white'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#E5989B] text-[#E5989B]' : ''}`} />
            </button>

            {/* RETAILER EXTERNAL STORE LINK (Store part: stops propagation) */}
            {activePurchaseLink && (activePurchaseLink.startsWith('http://') || activePurchaseLink.startsWith('https://')) && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  window.open(activePurchaseLink, '_blank', 'noopener,noreferrer');
                }}
                title="Visit brand/retailer page"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#A8585D] hover:text-[#8F4349] bg-[#FFE5D9]/40 hover:bg-[#FFE5D9] border border-[#FFE5D9] transition-colors cursor-pointer py-1.5 px-2.5 rounded-xl shrink-0"
              >
                <span>Store</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
