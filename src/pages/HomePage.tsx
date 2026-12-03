import React, { useState, useEffect, useMemo } from 'react';
import { Camera, Sparkles, ArrowRight, CheckCircle2, ShieldCheck, Globe, Sliders } from 'lucide-react';
import { Product, ProductCategory } from '../types';
import { ProductCard } from '../components/ProductCard';
import { heroImg, mockBrands } from '../data/mockData';
import { deduplicateAndGroupProducts } from '../utils/productUtils';
import { fetchCategories } from '../services/api';

interface HomePageProps {
  onNavigate: (page: string, params?: Record<string, string>) => void;
  featuredProducts: Product[];
  favoriteIds: string[];
  compareIds: string[];
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onSelectProduct: (id: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  onNavigate,
  featuredProducts,
  favoriteIds,
  compareIds,
  onToggleFavorite,
  onToggleCompare,
  onSelectProduct,
}) => {
  const [dbCategories, setDbCategories] = useState<any[]>([]);

  useEffect(() => {
    let isMounted = true;
    fetchCategories()
      .then((cats) => {
        if (isMounted && Array.isArray(cats)) {
          setDbCategories(cats);
        }
      })
      .catch((err) => console.warn('Could not load categories:', err));
    return () => {
      isMounted = false;
    };
  }, []);

  const displayCategories = useMemo(() => {
    if (dbCategories.length > 0) {
      return dbCategories.map((c) => ({
        name: (c.categoryName || c.category_name) as ProductCategory,
        desc: c.description || 'Formulated for flawless complexion harmony',
        count: `${c.productCount || c.product_count || 0} products`,
      }));
    }
    return [
      { name: 'Foundation' as ProductCategory, desc: 'Liquid & matte longwear matching your exact depth', count: 'Complexion formulas' },
      { name: 'Concealer' as ProductCategory, desc: 'Brightening & color-correcting botanical formulas', count: 'Complexion formulas' },
    ];
  }, [dbCategories]);


  return (
    <div className="space-y-24">
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden pt-8 pb-12 lg:pt-16 lg:pb-20">
        {/* Ambient luxury glow using palette */}
        <div className="absolute top-0 right-0 -z-10 w-[600px] h-[500px] bg-gradient-to-br from-[#FFE5D9]/40 via-[#FAD2E1]/20 to-transparent blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#A8585D] bg-[#FAD2E1]/50 px-3 py-1.5 rounded-full border border-[#FAD2E1]">
                <Sparkles className="w-3.5 h-3.5 text-[#E5989B]" />
                <span>AI-Powered Shade & Undertone Intelligence</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif-display font-bold text-stone-950 tracking-tight leading-[1.08] text-balance">
                Find Makeup That Matches You
              </h1>

              <p className="text-lg text-stone-600 max-w-xl leading-relaxed">
                AI-powered makeup recommendations based on your unique skin tone, undertone, and location.
              </p>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <button
                  onClick={() => onNavigate('analyze-selfie')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold uppercase tracking-wider text-white bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 rounded-xl transition-all cursor-pointer shadow-md hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0"
                >
                  <Camera className="w-4 h-4 text-[#FFE5D9]" />
                  <span>Analyze My Skin</span>
                </button>

                <button
                  onClick={() => onNavigate('products')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#A8585D] bg-white hover:bg-[#FFE5D9]/40 border border-[#FFE5D9] rounded-xl transition-all cursor-pointer shadow-2xs hover:border-[#E5989B]"
                >
                  <span>Explore Products</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Verification & Regional Trust Proof */}
              <div className="pt-6 border-t border-[#FFE5D9] grid grid-cols-3 gap-6 text-xs text-stone-500">
                <div>
                  <div className="font-semibold text-stone-900 font-mono-nums text-sm">98.4%</div>
                  <div>Shade Match Precision</div>
                </div>
                <div>
                  <div className="font-semibold text-stone-900 font-mono-nums text-sm">৳ BDT & USD</div>
                  <div>Localized Pricing</div>
                </div>
                <div>
                  <div className="font-semibold text-stone-900 font-mono-nums text-sm">Bangladesh & Global</div>
                  <div>Verified Stock Availability</div>
                </div>
              </div>
            </div>

            {/* Right Hero Image Card */}
            <div className="lg:col-span-5">
              <div className="relative rounded-2xl overflow-hidden shadow-2xl border border-stone-200 bg-stone-100 aspect-[4/3] lg:aspect-auto lg:h-[480px]">
                <img
                  src={heroImg}
                  alt="Peach C luxury velvet matte coral lipsticks on soft silk"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1586495777744-4413f21062fa?w=1200&auto=format&fit=crop&q=85';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-950/70 via-stone-950/20 to-transparent" />
                
                {/* Floating Analysis Card overlay */}
                <div className="absolute bottom-6 left-6 right-6 p-4 rounded-xl bg-white/95 backdrop-blur-md border border-stone-200 shadow-lg">
                  <div className="flex items-center justify-between text-xs text-stone-500 mb-1">
                    <span>Recent Live Scan</span>
                    <span className="font-mono-nums text-emerald-700 font-semibold">96% Match</span>
                  </div>
                  <div className="text-sm font-semibold text-stone-900">
                    Warm Coral 02 · Peach C Velvet Matte Lipstick
                  </div>
                  <div className="text-xs text-stone-600 mt-1 flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E57B62] border border-black/10 inline-block" />
                    <span>Velvet peach undertones matched with precision</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 2. How It Works Section */}
      <section className="py-12 bg-[#FFE5D9]/20 border-y border-[#FFE5D9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A8585D] mb-2">
              Three-Step Precision Process
            </h2>
            <p className="text-3xl font-serif-display font-bold text-stone-950">
              How AI MakeupMatch Works
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Step 1 */}
            <div className="bg-white p-6 rounded-2xl border border-[#FFE5D9] shadow-xs hover:border-[#E5989B]/50 hover:shadow-md transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E5989B] to-[#C97A7E] text-white flex items-center justify-center font-mono-nums font-bold text-sm shadow-2xs">
                  01
                </div>
                <h3 className="text-lg font-semibold text-stone-900">Upload or Snap Selfie</h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Take or drag a natural daylight photo. Our computer vision pre-calibrates lighting variance and color temperature.
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-[#FFE5D9]/60 text-xs text-stone-500">
                Privacy-first: Images analyzed securely with zero clinical storage
              </div>
            </div>

            {/* Step 2 */}
            <div className="bg-white p-6 rounded-2xl border border-[#FFE5D9] shadow-xs hover:border-[#E5989B]/50 hover:shadow-md transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E5989B] to-[#FFB4A2] text-white flex items-center justify-center font-mono-nums font-bold text-sm shadow-2xs">
                  02
                </div>
                <h3 className="text-lg font-semibold text-stone-900">Spectral Undertone Detection</h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Deep facial landmarking isolates cheek, jawline, and forehead melanin distribution to isolate Warm, Cool, Neutral, or Olive undertones.
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-[#FFE5D9]/60 text-xs text-stone-500">
                87%+ Confidence baseline scoring
              </div>
            </div>

            {/* Step 3 */}
            <div className="bg-white p-6 rounded-2xl border border-[#FFE5D9] shadow-xs hover:border-[#E5989B]/50 hover:shadow-md transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFB4A2] to-[#E5989B] text-white flex items-center justify-center font-mono-nums font-bold text-sm shadow-2xs">
                  03
                </div>
                <h3 className="text-lg font-semibold text-stone-900">Personalized Match Matrix</h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Compare exact shade swatches against thousands of verified formulas filtered by your calibrated complexion tone and stock availability.
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-[#FFE5D9]/60 text-xs text-stone-500">
                Direct buy links & side-by-side comparison
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 3. Popular Categories Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A8585D] mb-1">
              Curated Formulas
            </h2>
            <p className="text-3xl font-serif-display font-bold text-stone-950">
              Popular Categories
            </p>
          </div>
          <button
            onClick={() => onNavigate('products')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A8585D] hover:text-[#8F4349] transition-colors"
          >
            <span>View All Products</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {displayCategories.map((cat) => (
            <div
              key={cat.name}
              onClick={() => onNavigate('products', { category: cat.name })}
              className="group p-6 bg-white rounded-2xl border border-[#FFE5D9] shadow-xs hover:shadow-md hover:border-[#E5989B] transition-all cursor-pointer flex flex-col justify-between h-44"
            >
              <div>
                <div className="text-xs font-mono-nums text-[#A8585D] mb-2 font-medium">
                  {cat.count}
                </div>
                <h3 className="text-xl font-serif-display font-bold text-stone-900 group-hover:text-[#A8585D] transition-colors">
                  {cat.name}
                </h3>
                <p className="text-xs text-stone-600 mt-2 leading-relaxed">
                  {cat.desc}
                </p>
              </div>
              <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#A8585D] group-hover:translate-x-1 transition-transform">
                <span>Browse {cat.name}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Featured Products Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A8585D] mb-1">
              Top Rated Complexion Matches
            </h2>
            <p className="text-3xl font-serif-display font-bold text-stone-950">
              Featured Products
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-stone-600">
            <button
              onClick={() => onNavigate('profile')}
              className="hover:text-[#A8585D] hover:underline cursor-pointer"
            >
              Profile baseline: <strong className="font-semibold text-stone-900">Medium Warm</strong>
            </button>
            <span aria-hidden="true">·</span>
            <span>Target: <strong className="font-semibold text-stone-900">Bangladesh</strong></span>
          </div>
        </div>

        {featuredProducts.length === 0 ? (
          <div className="p-12 text-center bg-white rounded-3xl border border-[#FFE5D9] shadow-xs space-y-3">
            <Sparkles className="w-8 h-8 text-[#E5989B] mx-auto" />
            <h3 className="text-base font-semibold text-stone-900">Catalog Ready for Products</h3>
            <p className="text-xs text-stone-500 max-w-md mx-auto">
              All demo test products have been cleared. New products added by administrators will automatically appear here.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <button
                onClick={() => onNavigate('analyze-selfie')}
                className="px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white bg-gradient-to-r from-[#E5989B] to-[#C97A7E] rounded-xl hover:opacity-95 cursor-pointer shadow-xs"
              >
                Start Skin Analysis
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {deduplicateAndGroupProducts(featuredProducts).slice(0, 8).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isFavorite={favoriteIds.includes(product.id)}
                isInCompare={compareIds.includes(product.id)}
                onToggleFavorite={onToggleFavorite}
                onToggleCompare={onToggleCompare}
                onSelectProduct={onSelectProduct}
              />
            ))}
          </div>
        )}
      </section>

      {/* 5. Local & International Brands Section */}
      <section className="bg-[#241B1D] text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#FFB4A2] mb-2">
              Extensive Catalog Coverage
            </h2>
            <p className="text-3xl font-serif-display font-bold text-white">
              Local & International Brands
            </p>
            <p className="text-sm text-stone-300 mt-2">
              Cross-indexed with genuine distributors across Dhaka, Chittagong, and global authentic outlets.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {mockBrands.map((brand) => (
              <div
                key={brand.id}
                onClick={() => onNavigate('products', { brand: brand.name })}
                className="p-4 rounded-xl bg-white/5 border border-white/10 hover:border-[#E5989B]/50 transition-all cursor-pointer text-center group"
              >
                <div className="text-xs text-[#FFE5D9]/70 mb-1">{brand.type}</div>
                <div className="text-sm font-semibold text-white group-hover:text-[#FFB4A2] transition-colors">
                  {brand.name}
                </div>
                <div className="text-[11px] text-stone-400 font-mono-nums mt-1">
                  {brand.productCount} Shades Indexed
                </div>
              </div>
            ))}
          </div>

          {/* Quick CTA banner */}
          <div className="mt-12 p-8 rounded-2xl bg-gradient-to-r from-[#2F2124] via-[#3A292D] to-[#2F2124] border border-[#FFE5D9]/20 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
            <div>
              <h3 className="text-xl font-serif-display font-bold text-white">
                Unsure of your exact undertone?
              </h3>
              <p className="text-xs text-[#FFE5D9]/80 mt-1 max-w-xl">
                Avoid foundation flashback and orange oxidation. Let AI MakeupMatch analyze your facial skin tone in under 3 seconds.
              </p>
            </div>
            <button
              onClick={() => onNavigate('analyze-selfie')}
              className="shrink-0 px-6 py-3.5 text-xs font-semibold uppercase tracking-wider text-white bg-gradient-to-r from-[#E5989B] to-[#FFB4A2] hover:opacity-95 rounded-xl transition-all cursor-pointer shadow-md active:scale-[0.99]"
            >
              Start Free Analysis
            </button>
          </div>
        </div>
      </section>

      {/* 6. Monthly Membership Plans Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#A8585D] mb-1">
              Flexible Monthly Tiers · bKash Supported
            </h2>
            <p className="text-3xl font-serif-display font-bold text-stone-950">
              Membership Plans
            </p>
          </div>
          <button
            onClick={() => onNavigate('plans')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#A8585D] hover:text-[#8F4349] transition-colors cursor-pointer"
          >
            <span>Compare Plans & Manage</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              code: 'normal',
              name: 'Normal',
              price: '৳0',
              detail: '2 daily analyses · 0 live camera/day',
              desc: 'Included free for all members to explore shade matching.',
              dark: false,
            },
            {
              code: 'premium',
              name: 'Premium',
              price: '৳500',
              detail: '5 daily analyses · 1 live camera/day',
              desc: 'Monthly renewal via bKash (01309142640) for regular shade checks.',
              dark: false,
            },
            {
              code: 'elite',
              name: 'Elite',
              price: '৳1,000',
              detail: '10 daily analyses · 3 live camera/day',
              desc: 'Maximum daily scans and full live camera calibration.',
              dark: true,
            },
          ].map((tier) => (
            <div
              key={tier.code}
              className={`rounded-3xl border p-6 flex flex-col justify-between space-y-5 ${
                tier.dark
                  ? 'bg-[#241B1D] border-[#241B1D] text-white shadow-lg'
                  : 'bg-white border-[#FFE5D9] text-stone-900 shadow-xs'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-baseline justify-between">
                  <h3 className={`text-xl font-serif-display font-bold ${tier.dark ? 'text-white' : 'text-stone-950'}`}>
                    {tier.name}
                  </h3>
                  <span className={`text-xl font-mono-nums font-bold ${tier.dark ? 'text-[#FFB4A2]' : 'text-[#A8585D]'}`}>
                    {tier.price}<span className="text-xs font-normal opacity-75">/mo</span>
                  </span>
                </div>
                <div className={`text-xs font-semibold font-mono-nums ${tier.dark ? 'text-[#FFE5D9]' : 'text-stone-800'}`}>
                  {tier.detail}
                </div>
                <p className={`text-xs leading-relaxed ${tier.dark ? 'text-stone-300' : 'text-stone-600'}`}>
                  {tier.desc}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('plans')}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors ${
                  tier.dark
                    ? 'bg-gradient-to-r from-[#E5989B] to-[#FFB4A2] text-stone-950 font-bold'
                    : tier.code === 'premium'
                    ? 'bg-[#E2136E] hover:bg-[#c90f61] text-white'
                    : 'bg-[#FFE5D9]/70 hover:bg-[#FFE5D9] text-[#8F4349]'
                }`}
              >
                {tier.code === 'normal' ? 'View Free Plan' : `Upgrade to ${tier.name}`}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

