import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronRight,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { Product, SkinAnalysisResult, UserProfile } from '../types';
import { ProductImage } from '../components/ProductImage';
import { fetchRecommendations } from '../services/api';
import {
  deduplicateAndGroupProducts,
  getBestMatchingShade,
  getNormalizedHex,
  getPrioritizedMatchingVariants,
  hydrateProductsWithCatalogVariants,
  PrioritizedVariantMatch,
} from '../utils/productUtils';

interface MatchedShadesPageProps {
  user: UserProfile;
  analysisResult: SkinAnalysisResult;
  products: Product[];
  onSelectProduct: (productId: string, shadeName?: string) => void;
  onNavigate: (page: string) => void;
}

interface MatchedProductRow {
  product: Product;
  bestMatch: PrioritizedVariantMatch;
  productImage: string | undefined;
}

const isPlaceholderImg = (url?: string | null): boolean => {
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

export const MatchedShadesPage: React.FC<MatchedShadesPageProps> = ({
  user,
  analysisResult,
  products: catalogProducts,
  onSelectProduct,
  onNavigate,
}) => {
  const activeSkinTone =
    user.skinTone && user.skinTone !== 'Unknown'
      ? user.skinTone
      : analysisResult.skinTone && analysisResult.skinTone !== 'Unknown'
      ? analysisResult.skinTone
      : 'Medium';

  const activeUndertone =
    user.undertone && user.undertone !== 'Unknown'
      ? user.undertone
      : analysisResult.undertone && analysisResult.undertone !== 'Unknown'
      ? analysisResult.undertone
      : 'Warm';

  const userHex = analysisResult.hexColor || undefined;

  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [failedSwatchImgs, setFailedSwatchImgs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let isMounted = true;
    async function loadMatches() {
      setIsLoading(true);
      try {
        const res = await fetchRecommendations({
          skinTone: activeSkinTone,
          undertone: activeUndertone,
        });
        if (isMounted) {
          setRecommendedProducts(res.data || []);
        }
      } catch (err) {
        console.warn('MatchedShadesPage recommendation fetch notice:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }
    loadMatches();
    return () => {
      isMounted = false;
    };
  }, [activeSkinTone, activeUndertone]);

  const matchedRows = useMemo<MatchedProductRow[]>(() => {
    const sourceList =
      recommendedProducts.length > 0
        ? hydrateProductsWithCatalogVariants(recommendedProducts, catalogProducts)
        : catalogProducts;

    const grouped = deduplicateAndGroupProducts(sourceList, activeSkinTone, activeUndertone);

    const rows: MatchedProductRow[] = [];
    for (const product of grouped) {
      const prioritized = getPrioritizedMatchingVariants(
        product,
        activeSkinTone,
        activeUndertone,
        userHex
      );
      const bestMatch =
        prioritized[0] || getBestMatchingShade(product, activeSkinTone, activeUndertone, userHex);

      if (!bestMatch) continue;

      const prodImg = product.imageUrl || product.image;
      const varImg = bestMatch.variant.imageUrl;
      const resolvedProductImg = !isPlaceholderImg(prodImg)
        ? prodImg
        : !isPlaceholderImg(varImg)
        ? varImg
        : prodImg || varImg;

      rows.push({
        product,
        bestMatch,
        productImage: resolvedProductImg,
      });
    }

    // Prioritize Tier 1 (exact Skin Tone + Undertone) first, then Tier 2, then Tier 3, then matchPercentage
    rows.sort((a, b) => {
      if (a.bestMatch.tier !== b.bestMatch.tier) {
        return a.bestMatch.tier - b.bestMatch.tier;
      }
      return (b.product.matchPercentage || 0) - (a.product.matchPercentage || 0);
    });

    return rows;
  }, [recommendedProducts, catalogProducts, activeSkinTone, activeUndertone, userHex]);

  const analyzedHexDisplay = getNormalizedHex(userHex, activeSkinTone, activeUndertone);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Summary */}
      <div className="bg-[#241B1D] text-white rounded-3xl p-6 sm:p-8 shadow-lg border border-[#FFE5D9]/20 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#FFB4A2]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Post-Analysis Shade Directory</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif-display font-bold text-[#FFE5D9]">
            Exact Shade Matches for Your Complexion
          </h1>
          <p className="text-xs sm:text-sm text-[#FFE5D9]/80 leading-relaxed">
            Each row shows the top single shade matched to your{' '}
            <strong className="text-white">{activeSkinTone}</strong> skin tone and{' '}
            <strong className="text-white">{activeUndertone}</strong> undertone. Click any row to open the product page.
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-4 text-xs text-[#FFE5D9]/90">
            <div className="flex items-center gap-2">
              <span
                className="w-4 h-4 rounded-full border border-white/40 shrink-0"
                style={{ backgroundColor: analyzedHexDisplay }}
              />
              <span>
                Profile: <strong className="text-white">{activeSkinTone}</strong> ·{' '}
                <strong className="text-white">{activeUndertone}</strong>
              </span>
            </div>
            <span className="font-mono-nums text-[#FFB4A2]">{analyzedHexDisplay}</span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('recommendations')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all cursor-pointer shadow-md"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>All Multi-Shade Recommendations</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('analyze-selfie')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-[#FFE5D9] text-xs font-semibold uppercase tracking-wider rounded-xl border border-[#FFE5D9]/25 transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Analyze Again</span>
          </button>
        </div>
      </div>

      {/* Count bar */}
      <div className="flex items-center justify-between text-xs text-stone-600 px-1">
        <span className="font-semibold uppercase tracking-wider text-[#A8585D]">
          Matched Products &amp; Shades
        </span>
        <span className="font-mono-nums text-stone-500">
          {matchedRows.length} {matchedRows.length === 1 ? 'product' : 'products'} matched
        </span>
      </div>

      {/* Rows List */}
      {isLoading && matchedRows.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#FFE5D9] p-14 text-center space-y-3 shadow-xs">
          <RefreshCw className="w-8 h-8 animate-spin text-[#E5989B] mx-auto" />
          <p className="text-sm font-semibold text-stone-900">
            Finding Your Best Shade Matches...
          </p>
          <p className="text-xs text-stone-500">
            Matching shades to {activeSkinTone} · {activeUndertone}.
          </p>
        </div>
      ) : matchedRows.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#FFE5D9] p-12 text-center space-y-4 shadow-xs">
          <AlertTriangle className="w-10 h-10 text-[#E5989B] mx-auto" />
          <h2 className="text-lg font-serif-display font-bold text-stone-900">
            No shade matches found for this profile yet
          </h2>
          <p className="text-xs text-stone-600 max-w-md mx-auto">
            You can view our full recommendations engine or browse the full product catalog.
          </p>
          <div className="flex justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('recommendations')}
              className="px-5 py-2.5 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] text-white text-xs font-semibold uppercase tracking-wider rounded-xl cursor-pointer shadow-sm"
            >
              Open Recommendations
            </button>
            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="px-5 py-2.5 bg-white border border-[#FFE5D9] text-stone-800 text-xs font-semibold uppercase tracking-wider rounded-xl cursor-pointer hover:bg-[#FFE5D9]/30"
            >
              Browse Catalog
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#FFE5D9] divide-y divide-[#FFE5D9] overflow-hidden shadow-xs">
          {matchedRows.map(({ product, bestMatch, productImage }) => {
            const shadeKey = `${product.id}-${bestMatch.variant.shadeName}`;
            const hasSwatchPhoto =
              Boolean(bestMatch.variant.swatchImageUrl) &&
              !isPlaceholderImg(bestMatch.variant.swatchImageUrl) &&
              !failedSwatchImgs[shadeKey];

            return (
              <button
                key={product.id}
                type="button"
                onClick={() => onSelectProduct(product.id, bestMatch.variant.shadeName)}
                className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-[#FDF9F7] transition-colors cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E5989B]"
              >
                {/* Left Side: Product Name + Single Matching Shade Name */}
                <div className="flex-1 min-w-0 space-y-1.5 pr-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    {product.brand} · {product.category}
                  </div>

                  <h2 className="text-base sm:text-lg font-serif-display font-bold text-stone-900 group-hover:text-[#A8585D] transition-colors line-clamp-2">
                    {product.name}
                  </h2>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-stone-700 pt-0.5">
                    <span>
                      Shade:{' '}
                      <strong className="font-semibold text-stone-950">
                        {bestMatch.variant.shadeName}
                      </strong>
                    </span>
                    <span className="text-stone-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-[#A8585D] font-medium">
                      {bestMatch.variant.skinTone || activeSkinTone} ·{' '}
                      {bestMatch.variant.undertone || activeUndertone}
                    </span>
                    <span className="text-stone-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-mono-nums font-semibold text-stone-900">
                      {product.currency}
                      {(product.price || 0).toLocaleString()}
                    </span>
                  </div>
                </div>

                {/* Right Side: Product Image + Side-by-Side Shade Hex Pic with Hex Code Below */}
                <div className="flex items-center gap-2.5 sm:gap-3.5 shrink-0">
                  {/* Product Picture */}
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl border border-[#FFE5D9] bg-[#FDF9F7] overflow-hidden shrink-0">
                    <ProductImage
                      src={productImage}
                      alt={`${product.name} - ${bestMatch.variant.shadeName}`}
                      category={product.category}
                      shadeHex={bestMatch.resolvedHex}
                      shadeName={bestMatch.variant.shadeName}
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  {/* Shade Hex Visual ("hex pic") + Hex Code on lower side */}
                  <div className="w-16 sm:w-20 rounded-xl border border-[#FFE5D9] bg-white overflow-hidden shrink-0 flex flex-col shadow-2xs">
                    <div
                      className="h-11 sm:h-14 w-full relative"
                      style={{ backgroundColor: bestMatch.resolvedHex }}
                      title={`${bestMatch.variant.shadeName} (${bestMatch.resolvedHex})`}
                    >
                      {hasSwatchPhoto && (
                        <img
                          src={bestMatch.variant.swatchImageUrl}
                          alt={`${bestMatch.variant.shadeName} shade color`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedSwatchImgs((prev) => ({ ...prev, [shadeKey]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="py-1 px-1 bg-white border-t border-stone-200 text-center">
                      <span className="font-mono-nums text-[10px] sm:text-[11px] font-bold text-stone-900 tracking-tight block leading-none">
                        {bestMatch.resolvedHex}
                      </span>
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-stone-400 group-hover:text-[#A8585D] group-hover:translate-x-0.5 transition-all hidden sm:block shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
