import React, { useState, useEffect } from 'react';
import {
  Heart,
  Scale,
  ArrowLeft,
  Check,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Globe,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Star,
  MessageSquare,
  Send,
  CheckCircle,
} from 'lucide-react';
import { Product } from '../types';
import {
  fetchProductById,
  fetchProductReviews,
  submitProductReview,
} from '../services/api';
import { ProductImage } from '../components/ProductImage';

interface ProductDetailsPageProps {
  productId: string;
  initialProduct?: Product;
  isFavorite: boolean;
  isInCompare: boolean;
  currentUser?: any;
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onBack: () => void;
  onNavigateToCompare: () => void;
  onNavigate?: (page: string) => void;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({
  productId,
  initialProduct,
  isFavorite,
  isInCompare,
  currentUser,
  onToggleFavorite,
  onToggleCompare,
  onBack,
  onNavigateToCompare,
  onNavigate,
}) => {
  const [product, setProduct] = useState<any>(initialProduct);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reviews state
  const [reviewsList, setReviewsList] = useState<any[]>([]);
  const [averageRating, setAverageRating] = useState<number>(5.0);
  const [totalReviews, setTotalReviews] = useState<number>(0);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Review Form state
  const [newRating, setNewRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [newReviewerName, setNewReviewerName] = useState(currentUser?.name || '');
  const [newReviewTitle, setNewReviewTitle] = useState('');
  const [newReviewComment, setNewReviewComment] = useState('');
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState<string | null>(null);

  // Load product directly from backend API
  useEffect(() => {
    let isMounted = true;
    async function loadProduct() {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchProductById(productId);
        if (isMounted) {
          setProduct(data);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('Failed to load product from backend:', err);
          setError(err.message || 'Unable to retrieve product from Supabase database.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadProduct();
    return () => {
      isMounted = false;
    };
  }, [productId]);

  useEffect(() => {
    if (initialProduct) {
      setProduct(initialProduct);
    }
  }, [initialProduct]);

  // Load reviews from Supabase backend
  const loadReviews = async () => {
    setReviewsLoading(true);
    setReviewError(null);
    try {
      const res = await fetchProductReviews(productId);
        setReviewsList(res.reviews || []);
        const total = res.totalReviews || 0;
        setTotalReviews(total);
        setAverageRating(total > 0 ? (res.averageRating || 5.0) : 0);
    } catch (err: any) {
      console.warn('Reviews fetch notice:', err.message);
      setReviewError(err.message || 'Unable to load reviews.');
    } finally {
      setReviewsLoading(false);
    }
  };

  useEffect(() => {
    loadReviews();
  }, [productId]);

  // Sync user name if currentUser changes
  useEffect(() => {
    if (currentUser?.name && !newReviewerName) {
      setNewReviewerName(currentUser.name);
    }
  }, [currentUser]);

  // Extract active shades list
  const shadesList: any[] = product?.variants && product.variants.length > 0
    ? product.variants
    : [
        {
          variantId: Number(product?.id?.replace('prod_', '') || product?.productId || 1),
          productId: Number(product?.id?.replace('prod_', '') || product?.productId || 1),
          shadeName: product?.shade || product?.shadeName || 'Default Shade',
          shadeNumber: null,
          skinTone: product?.skinTone || 'Medium',
          undertone: product?.undertone || 'Warm',
          swatchHex: product?.shadeHex || null,
          swatchImageUrl: product?.swatchImageUrl || null,
          imageUrl: product?.imageUrl || product?.image,
          purchaseLink: product?.purchaseLink || product?.sourceUrl || product?.officialUrl || '#',
          isVerified: product?.isVerified ?? true,
        },
      ];

  const getInitialShadeIndex = (): number => {
    const target = initialProduct?.shade || initialProduct?.shadeName || product?.shade || product?.shadeName;
    if (target && shadesList.length > 0) {
      const idx = shadesList.findIndex(
        (s) => s.shadeName?.toLowerCase() === target.toLowerCase()
      );
      if (idx !== -1) return idx;
    }
    const toneTarget = initialProduct?.skinTone || product?.skinTone;
    const undertoneTarget = initialProduct?.undertone || product?.undertone;
    if (toneTarget && shadesList.length > 0) {
      const idx = shadesList.findIndex(
        (s) =>
          (s.skinTone?.toLowerCase().includes(toneTarget.toLowerCase()) || s.skinTone?.toLowerCase().includes('universal')) &&
          (!undertoneTarget || s.undertone?.toLowerCase().includes(undertoneTarget.toLowerCase()) || s.undertone?.toLowerCase().includes('neutral') || s.undertone?.toLowerCase().includes('universal') || undertoneTarget.toLowerCase() === 'neutral')
      );
      if (idx !== -1) return idx;
    }
    return 0;
  };

  const [selectedShadeIndex, setSelectedShadeIndex] = useState<number>(getInitialShadeIndex);

  useEffect(() => {
    setSelectedShadeIndex(getInitialShadeIndex());
  }, [product?.productId, product?.id, product?.shade, product?.shadeName, initialProduct?.shade, initialProduct?.shadeName]);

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

  const activeShade = shadesList[selectedShadeIndex] || shadesList[0];
  const activeShadeName = activeShade?.shadeName || product?.shade || product?.shadeName || 'Default Shade';
  const activeSkinTone = activeShade?.skinTone || product?.skinTone || 'Medium';
  const activeUndertone = activeShade?.undertone || product?.undertone || 'Warm';
  const activeSwatchHex = activeShade?.swatchHex;

  const shadeImg = activeShade?.imageUrl;
  const productImg = product?.imageUrl || product?.image || product?.image_url;
  const activeProductImage = (!isPlaceholderImage(shadeImg) ? shadeImg : (!isPlaceholderImage(productImg) ? productImg : shadeImg || productImg));
  
  const activeIsVerified = activeShade?.isVerified === true || activeShade?.isVerified === 1;

  // Direct Shade Link vs Parent Product Link
  const parentProductLink = product?.purchaseLink || product?.sourceUrl || product?.officialUrl || '#';
  const shadeSpecificLink = activeShade?.purchaseLink && activeShade.purchaseLink !== '#' && activeShade.purchaseLink !== parentProductLink
    ? activeShade.purchaseLink
    : null;
  const targetPurchaseLink = shadeSpecificLink || (parentProductLink !== '#' ? parentProductLink : null);

  const numericProductId = Number(String(product?.productId || product?.id || productId).replace('prod_', ''));
  const unitPrice = Number(product?.price || 0);
  const currencySymbol = product?.currency || '৳';

  // Handle Review Submission to Supabase
  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewError(null);
    setReviewSuccessMsg(null);

    if (!newReviewComment.trim()) {
      setReviewError('Please write your review feedback.');
      return;
    }

    setIsSubmittingReview(true);
    try {
      const author = newReviewerName.trim() || currentUser?.name || 'Verified Beauty Enthusiast';
      await submitProductReview(numericProductId, {
        rating: newRating,
        title: newReviewTitle.trim() || `${activeShadeName} Review`,
        comment: newReviewComment.trim(),
        userName: author,
        skinTone: activeSkinTone,
        undertone: activeUndertone,
      });

      setReviewSuccessMsg('Your review has been successfully submitted! Thank you for your feedback.');
      setNewReviewTitle('');
      setNewReviewComment('');
      // Refresh review list immediately
      await loadReviews();
    } catch (err: any) {
      console.error('Review submission error:', err);
      setReviewError(err.message || 'Failed to submit review.');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  if (loading && !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-24 text-center space-y-4">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-stone-700" />
        <p className="text-sm text-stone-600 font-medium">Loading product specifications...</p>
      </div>
    );
  }

  if (error && !product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
        <h2 className="text-xl font-serif-display font-bold text-stone-900">Product Unavailable</h2>
        <p className="text-xs text-stone-600">{error}</p>
        <button
          onClick={onBack}
          className="mt-4 px-5 py-2.5 bg-stone-900 text-white text-xs font-semibold uppercase tracking-wider rounded-xl cursor-pointer"
        >
          Return to Catalog
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      
      {/* Top Navigation */}
      <div className="flex items-center justify-between border-b border-stone-200/60 pb-4">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-stone-600 hover:text-stone-950 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Products</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Verified Authentic Catalog
          </span>
        </div>
      </div>

      {/* Main Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        
        {/* Left Column: Product Imagery & Detailed Specs */}
        <div className="lg:col-span-7 space-y-8">
          
          {/* Main Visual Display */}
          <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-stone-100 border border-stone-200 shadow-sm">
            <ProductImage
              src={activeProductImage}
              alt={`${product.name} - ${activeShadeName}`}
              category={product.category}
              shadeHex={activeSwatchHex}
              shadeName={activeShadeName}
              isVerified={activeIsVerified}
              className="w-full h-full object-cover object-center"
            />
            
            {/* Match Badge */}
            <div className="absolute top-4 left-4 bg-stone-900/90 backdrop-blur-md text-white px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-sm pointer-events-none">
              <span className="font-mono-nums text-emerald-400 font-bold">{product.matchPercentage || 92}%</span>
              <span>Overall Match</span>
            </div>

            {/* Quick Actions */}
            <div className="absolute top-4 right-4 flex items-center gap-2">
              <button
                onClick={() => onToggleCompare(product.id || `prod_${product.productId}`)}
                title="Add to Compare"
                className={`p-2.5 rounded-full backdrop-blur-md transition-all cursor-pointer ${
                  isInCompare ? 'bg-stone-900 text-white' : 'bg-white/80 text-stone-700 hover:bg-white'
                }`}
              >
                <Scale className="w-4 h-4" />
              </button>

              <button
                onClick={() => onToggleFavorite(product.id || `prod_${product.productId}`)}
                title="Save to Favorites"
                className={`p-2.5 rounded-full backdrop-blur-md transition-all cursor-pointer ${
                  isFavorite ? 'bg-rose-500 text-white' : 'bg-white/80 text-stone-700 hover:bg-white hover:text-rose-600'
                }`}
              >
                <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          {/* Description & Formula Highlights */}
          <div className="space-y-4 bg-white p-6 rounded-2xl border border-stone-200 shadow-xs">
            <h3 className="text-base font-serif-display font-bold text-stone-950">
              Formula & Finish Description
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {product.description ||
                'High-performance, blendable formulation engineered to align seamlessly with natural skin undertones. Delivers radiant, weightless coverage with lasting hydration.'}
            </p>

            <div className="pt-4 border-t border-stone-100 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="flex items-center gap-2 text-stone-700">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Dermatologist Tested</span>
              </div>
              <div className="flex items-center gap-2 text-stone-700">
                <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Retailer Verified</span>
              </div>
              <div className="flex items-center gap-2 text-stone-700">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Non-Oxidizing</span>
              </div>
              <div className="flex items-center gap-2 text-stone-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Authentic Guarantee</span>
              </div>
            </div>
          </div>

        </div>

        {/* Right Column: Title, Shades, Pricing & Order Box */}
        <div className="lg:col-span-5 space-y-6">
          
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-stone-500">
              <span>{product.brand}</span>
              <span>{product.category}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif-display font-bold text-stone-950 leading-tight">
              {product.name}
            </h1>
            
            {/* Reviews Summary Header */}
            {totalReviews > 0 ? (
              <div className="flex items-center gap-2 pt-1">
                <div className="flex items-center text-amber-500">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        star <= Math.round(averageRating)
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-stone-300'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs font-bold text-stone-900">{averageRating.toFixed(1)}</span>
                <span className="text-xs text-stone-500">
                  ({totalReviews} {totalReviews === 1 ? 'review' : 'reviews'} in database)
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 pt-1 text-xs text-stone-500">
                <Star className="w-3.5 h-3.5 text-stone-300" />
                <span>No customer reviews yet. Be the first to add one below!</span>
              </div>
            )}

            <div className="flex items-baseline gap-2 pt-2">
              <span className="text-2xl sm:text-3xl font-bold font-mono-nums text-stone-950">
                {currencySymbol}{unitPrice.toLocaleString()}
              </span>
              <span className="text-xs text-stone-500">Inclusive of all local import taxes</span>
            </div>
          </div>

          {/* Available Shades Selection */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-800">
                Available Shades ({shadesList.length})
              </label>
              <span className="text-xs text-stone-500">
                Selected: <strong className="text-stone-900">{activeShadeName}</strong>
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {shadesList.map((shade, idx) => {
                const isSelected = selectedShadeIndex === idx;
                const swatch = shade.swatchHex || '#D6A374';
                return (
                  <button
                    key={`${shade.variantId || idx}-${shade.shadeName}`}
                    type="button"
                    onClick={() => setSelectedShadeIndex(idx)}
                    className={`relative p-2 rounded-xl flex flex-col items-center gap-1.5 transition-all cursor-pointer border ${
                      isSelected
                        ? 'border-[#E5989B] bg-[#FAD2E1]/30 ring-2 ring-[#E5989B]/40 shadow-xs'
                        : 'border-[#FFE5D9] hover:border-[#E5989B]/50 bg-white'
                    }`}
                  >
                    <span
                      className="w-7 h-7 rounded-full border border-black/15 shadow-2xs block"
                      style={{ backgroundColor: swatch }}
                    />
                    <span className="text-[10px] font-medium text-stone-800 truncate w-full text-center">
                      {shade.shadeName}
                    </span>
                    {isSelected && (
                      <span className="absolute -top-1 -right-1 bg-gradient-to-r from-[#E5989B] to-[#C97A7E] text-white rounded-full p-0.5 shadow-2xs">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Specifications */}
          <div className="grid grid-cols-2 gap-3 text-xs pt-1">
            <div className="p-3 bg-white rounded-xl border border-[#FFE5D9]">
              <div className="text-stone-500 text-[11px]">Skin Tone Fit</div>
              <div className="font-semibold text-stone-900 mt-0.5">{activeSkinTone || 'All Tones'}</div>
            </div>
            <div className="p-3 bg-white rounded-xl border border-[#FFE5D9]">
              <div className="text-stone-500 text-[11px]">Undertone Fit</div>
              <div className="font-semibold text-stone-900 mt-0.5">{activeUndertone || 'Warm/Neutral'}</div>
            </div>
          </div>

          {/* Price, Retailer Link & Actions Box */}
          <div className="bg-white p-5 rounded-2xl border border-[#FFE5D9] space-y-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-stone-800">
                Shade &amp; Availability
              </div>
              <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                {currencySymbol}{unitPrice.toLocaleString()}
              </span>
            </div>

            {/* External Retailer Link */}
            {targetPurchaseLink && targetPurchaseLink !== '#' && (
              <a
                href={targetPurchaseLink}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 px-4 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Visit Official Retailer Page</span>
              </a>
            )}

            {/* Secondary Save & Compare Buttons */}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => onToggleFavorite(product.id || `prod_${product.productId}`)}
                className={`flex-1 py-2.5 px-4 text-xs font-semibold rounded-xl border transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                  isFavorite
                    ? 'bg-[#FAD2E1]/60 border-[#E5989B]/50 text-[#A8585D]'
                    : 'bg-white border-[#FFE5D9] text-stone-800 hover:bg-[#FFE5D9]/30'
                }`}
              >
                <Heart className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#E5989B] text-[#E5989B]' : ''}`} />
                <span>{isFavorite ? 'Saved in Favorites' : 'Add to Favorites'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleCompare(product.id || `prod_${product.productId}`);
                  onNavigateToCompare();
                }}
                className={`flex-1 py-2.5 px-4 text-xs font-semibold rounded-xl border transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                  isInCompare
                    ? 'bg-gradient-to-r from-[#E5989B] to-[#C97A7E] border-transparent text-white shadow-2xs'
                    : 'bg-white border-[#FFE5D9] text-stone-800 hover:bg-[#FFE5D9]/30'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                <span>Compare</span>
              </button>
            </div>
          </div>

        </div>

      </div>

      {/* ========================================================================= */}
      {/* CUSTOMER REVIEWS & RATINGS SECTION */}
      {/* ========================================================================= */}
      <div className="pt-8 border-t border-[#FFE5D9] space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-serif-display font-bold text-stone-950 flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#A8585D]" />
              <span>Customer Reviews & Ratings</span>
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
              Verified feedback from beauty enthusiasts.
            </p>
          </div>

          <div className="flex items-center gap-3 bg-[#FFE5D9]/20 border border-[#FFE5D9] px-4 py-2.5 rounded-2xl">
            <div className="text-2xl font-bold font-mono-nums text-stone-950">
              {averageRating.toFixed(1)}
            </div>
            <div>
              <div className="flex items-center text-amber-500">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`w-3.5 h-3.5 ${
                      s <= Math.round(averageRating)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-stone-300'
                    }`}
                  />
                ))}
              </div>
              <div className="text-[11px] text-stone-500 font-medium">
                Based on {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
              </div>
            </div>
          </div>
        </div>

        {/* Two Columns: Write a Review Form + Existing Reviews List */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Write a Review Card */}
          <div className="lg:col-span-5 bg-white p-6 rounded-3xl border border-[#FFE5D9] shadow-sm space-y-4">
            <div className="space-y-1">
              <h3 className="font-serif-display text-base font-bold text-stone-950">
                Write a Review
              </h3>
              <p className="text-xs text-stone-500">
                Share your skin shade match experience for shade <strong>"{activeShadeName}"</strong>.
              </p>
            </div>

            {reviewSuccessMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{reviewSuccessMsg}</span>
              </div>
            )}

            {reviewError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{reviewError}</span>
              </div>
            )}

            <form onSubmit={handleReviewSubmit} className="space-y-4">
              {/* Star Rating Selector */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-stone-700 block">Overall Rating</label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setNewRating(star)}
                      className="p-1 rounded-md text-amber-400 hover:scale-110 transition-transform cursor-pointer"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= (hoverRating || newRating)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-stone-300'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="text-xs font-bold text-stone-800 ml-2">
                    {hoverRating || newRating} / 5 Stars
                  </span>
                </div>
              </div>

              {/* Reviewer Name */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 block">Your Name</label>
                <input
                  type="text"
                  required
                  value={newReviewerName}
                  onChange={(e) => setNewReviewerName(e.target.value)}
                  placeholder="e.g. Sabrina Ahmed"
                  className="w-full text-xs bg-white border border-[#FFE5D9] rounded-xl px-3 py-2.5 text-stone-900 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                />
              </div>

              {/* Review Title */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 block">Review Headline</label>
                <input
                  type="text"
                  value={newReviewTitle}
                  onChange={(e) => setNewReviewTitle(e.target.value)}
                  placeholder="e.g. Flawless match for warm medium skin!"
                  className="w-full text-xs bg-white border border-[#FFE5D9] rounded-xl px-3 py-2.5 text-stone-900 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                />
              </div>

              {/* Detailed Comments */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-stone-700 block">Review Details</label>
                <textarea
                  required
                  rows={3}
                  value={newReviewComment}
                  onChange={(e) => setNewReviewComment(e.target.value)}
                  placeholder="How did the undertone, coverage, and blendability work for you?"
                  className="w-full text-xs bg-white border border-[#FFE5D9] rounded-xl px-3 py-2.5 text-stone-900 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                />
              </div>

              {/* Complexion Meta Tags */}
              <div className="flex items-center gap-2 text-[11px] text-stone-600 bg-[#FFE5D9]/20 p-2.5 rounded-xl border border-[#FFE5D9]">
                <span>Matching Tags:</span>
                <span className="font-semibold text-stone-900">{activeSkinTone}</span>
                <span>·</span>
                <span className="font-semibold text-stone-900">{activeUndertone}</span>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmittingReview}
                className="w-full py-3 px-4 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99]"
              >
                {isSubmittingReview ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving to Database...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Post Review</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Existing Reviews List */}
          <div className="lg:col-span-7 space-y-4">
            {reviewsLoading ? (
              <div className="py-12 text-center text-stone-500 space-y-2">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#E5989B]" />
                <p className="text-xs font-medium">Loading reviews...</p>
              </div>
            ) : reviewsList.length === 0 ? (
              <div className="bg-[#FFE5D9]/20 p-8 rounded-3xl border border-[#FFE5D9] text-center space-y-2">
                <Star className="w-8 h-8 text-amber-400 mx-auto fill-amber-100" />
                <h4 className="font-serif-display font-bold text-stone-900 text-sm">
                  Be the First to Review This Shade!
                </h4>
                <p className="text-xs text-stone-500 max-w-sm mx-auto">
                  No customer reviews yet. Write a review on the left to submit the first verified feedback for this formula.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {reviewsList.map((rev) => (
                  <div
                    key={rev.reviewId || `${rev.userName}-${rev.createdAt}`}
                    className="bg-white p-5 rounded-2xl border border-[#FFE5D9] shadow-2xs space-y-2.5 transition-all hover:border-[#E5989B]/50"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-stone-900">{rev.userName}</span>
                        {rev.isVerified && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Verified Buyer
                          </span>
                        )}
                      </div>
                      
                      <div className="flex items-center text-amber-500">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-3.5 h-3.5 ${
                              s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-200'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {rev.title && (
                      <h5 className="font-semibold text-xs text-stone-900">{rev.title}</h5>
                    )}

                    <p className="text-xs text-stone-600 leading-relaxed">{rev.comment}</p>

                    <div className="pt-2 border-t border-[#FFE5D9]/50 flex items-center justify-between text-[11px] text-stone-400">
                      <div className="flex items-center gap-2">
                        {rev.skinTone && (
                          <span className="bg-[#FFE5D9]/30 text-stone-700 px-2 py-0.5 rounded-md text-[10px] font-medium border border-[#FFE5D9]">
                            {rev.skinTone} {rev.undertone ? `· ${rev.undertone}` : ''}
                          </span>
                        )}
                      </div>
                      <span>
                        {rev.createdAt ? new Date(rev.createdAt).toLocaleDateString() : 'Recently'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>

    </div>
  );
};
