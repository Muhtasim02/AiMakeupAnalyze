import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Camera,
  XCircle,
  Filter,
  DollarSign,
  Globe,
  Sliders,
  RefreshCw,
  Info,
  ChevronRight,
  TrendingUp,
  Tag,
  AlertTriangle,
} from 'lucide-react';
import { Product, SkinTone, Undertone, UserProfile } from '../types';
import { ProductCard } from '../components/ProductCard';
import { fetchRecommendations, fetchCategories, RecommendationResult } from '../services/api';
import { deduplicateAndGroupProducts } from '../utils/productUtils';

interface RecommendationsPageProps {
  user: UserProfile;
  products: Product[];
  favoriteIds: string[];
  compareIds: string[];
  onToggleFavorite: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onSelectProduct: (id: string) => void;
  onNavigate: (page: string) => void;
}

export const RecommendationsPage: React.FC<RecommendationsPageProps> = ({
  user,
  products: fallbackProducts,
  favoriteIds,
  compareIds,
  onToggleFavorite,
  onToggleCompare,
  onSelectProduct,
  onNavigate,
}) => {
  // Recommendation Input States
  const [selectedCountry, setSelectedCountry] = useState<string>(user.country || 'Bangladesh');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeSkinTone, setActiveSkinTone] = useState<string>(user.skinTone || 'Medium');
  const [activeUndertone, setActiveUndertone] = useState<string>(user.undertone || 'Warm');

  // Keep state synchronized with user profile changes (e.g. immediately after selfie skin analysis)
  useEffect(() => {
    if (user.skinTone && user.skinTone !== 'Unknown') {
      setActiveSkinTone(user.skinTone);
    }
    if (user.undertone && user.undertone !== 'Unknown') {
      setActiveUndertone(user.undertone);
    }
    if (user.country) {
      setSelectedCountry(user.country);
    }
  }, [user.skinTone, user.undertone, user.country]);

  // Recommendation Results
  const [recommendations, setRecommendations] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Available countries
  const countries = ['Bangladesh', 'United States', 'United Kingdom', 'Canada', 'Australia', 'India'];

  // Categories list
  const [categories, setCategories] = useState<string[]>([
    'All',
    'Foundation',
    'Concealer',
    'Compact Powder',
    'Setting Powder',
    'BB Cream',
    'CC Cream',
    'Tinted Moisturizer',
    'Primer',
    'Bronzer',
    'Highlighter',
    'Blush',
    'Lipstick',
    'Lip Gloss',
    'Mascara',
    'Eyeliner',
    'Eyeshadow',
  ]);

  useEffect(() => {
    fetchCategories()
      .then((cats) => {
        if (cats && cats.length > 0) {
          setCategories(['All', ...cats.map((c: any) => c.categoryName)]);
        }
      })
      .catch(() => {});
  }, []);

  // Fetch deterministic recommendations from Express backend
  useEffect(() => {
    let isMounted = true;
    async function loadRecommendations() {
      setIsLoading(true);
      try {
        const result: RecommendationResult = await fetchRecommendations({
          skinTone: activeSkinTone,
          undertone: activeUndertone,
          country: selectedCountry,
          category: selectedCategory !== 'All' ? selectedCategory : undefined,
        });

        if (isMounted) {
          setRecommendations(result.data || []);
        }
      } catch (err) {
        console.warn('Could not fetch recommendations from backend:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadRecommendations();
    return () => {
      isMounted = false;
    };
  }, [activeSkinTone, activeUndertone, selectedCountry, selectedCategory]);

  const displayedProducts = useMemo(() => {
    return deduplicateAndGroupProducts(recommendations, activeSkinTone, activeUndertone);
  }, [recommendations, activeSkinTone, activeUndertone]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      
      {/* Top Hero: Persona & Active Skin Profile Header */}
      <div className="bg-[#241B1D] text-white rounded-3xl p-6 sm:p-10 shadow-xl border border-[#FFE5D9]/20 space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#FFB4A2] bg-[#FFE5D9]/10 px-3 py-1 rounded-full border border-[#FFB4A2]/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Deterministic Complexion Engine</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-serif-display font-bold text-[#FFE5D9]">
              Your Personalized Makeup Recommendations
            </h1>
            <p className="text-xs sm:text-sm text-[#FFE5D9]/80 leading-relaxed">
              Scored via our category-specific recommendation engine evaluating complexion depth, undertone harmony, color matching for lips and blush, and local availability.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => onNavigate('analyze-selfie')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all border-none cursor-pointer shadow-md"
            >
              <Camera className="w-3.5 h-3.5 text-white" />
              <span>Re-Analyze Skin</span>
            </button>
          </div>
        </div>

        {/* REQUIRED: User Skin Profile Display Card */}
        <div className="bg-[#1c1517]/80 p-5 rounded-2xl border border-[#FFE5D9]/15 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#FFE5D9]/70 uppercase tracking-wider font-semibold border-b border-[#FFE5D9]/15 pb-2">
            <span>Your Active Skin Profile & Preferences</span>
            <span className="text-[11px] text-[#FFE5D9]/50 font-normal">Adjust any field below to recalculate recommendations</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            
            {/* 1. Skin Tone */}
            <div className="p-3 bg-[#2a1e22] rounded-xl border border-[#FFE5D9]/20 space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-[#FFE5D9]/70 block font-medium">
                Skin Tone
              </label>
              <select
                value={activeSkinTone}
                onChange={(e) => setActiveSkinTone(e.target.value)}
                className="w-full bg-[#1c1517] text-white text-sm font-semibold rounded-lg px-2.5 py-1.5 border border-[#FFE5D9]/30 focus:outline-none focus:border-[#FFB4A2] cursor-pointer"
              >
                {['Very Fair', 'Fair', 'Light', 'Medium', 'Tan', 'Deep'].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            {/* 2. Undertone */}
            <div className="p-3 bg-[#2a1e22] rounded-xl border border-[#FFE5D9]/20 space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-[#FFE5D9]/70 block font-medium">
                Undertone
              </label>
              <select
                value={activeUndertone}
                onChange={(e) => setActiveUndertone(e.target.value)}
                className="w-full bg-[#1c1517] text-white text-sm font-semibold rounded-lg px-2.5 py-1.5 border border-[#FFE5D9]/30 focus:outline-none focus:border-[#FFB4A2] cursor-pointer"
              >
                {['Warm', 'Cool', 'Neutral', 'Olive'].map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>

            {/* 3. Country */}
            <div className="p-3 bg-[#2a1e22] rounded-xl border border-[#FFE5D9]/20 space-y-1">
              <label className="text-[11px] uppercase tracking-wider text-[#FFE5D9]/70 block font-medium">
                Country
              </label>
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                className="w-full bg-[#1c1517] text-white text-sm font-semibold rounded-lg px-2.5 py-1.5 border border-[#FFE5D9]/30 focus:outline-none focus:border-[#FFB4A2] cursor-pointer"
              >
                {countries.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

          </div>
        </div>

      </div>

      {/* Category Preference Navigation Filter */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#A8585D] flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#A8585D]" />
            <span>Select Makeup Category:</span>
          </div>
          <span className="text-xs text-[#B5838D] font-mono-nums">
            Showing {recommendations.length} formulas in {selectedCountry}
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 text-xs font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] text-white shadow-sm'
                  : 'bg-white text-stone-700 hover:bg-[#FFE5D9]/40 border border-[#FFE5D9]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Products Grid */}
      <div className="space-y-6">
        {isLoading ? (
          <div className="bg-white rounded-3xl border border-[#FFE5D9] p-16 text-center space-y-3 shadow-xs">
            <RefreshCw className="w-8 h-8 animate-spin text-[#E5989B] mx-auto" />
            <p className="text-sm font-semibold text-stone-900">Calculating Complexion Recommendations...</p>
            <p className="text-xs text-stone-500">Querying catalog and evaluating shade & undertone harmony criteria.</p>
          </div>
        ) : displayedProducts.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#FFE5D9] p-12 text-center space-y-4 shadow-xs">
            <AlertTriangle className="w-10 h-10 text-[#E5989B] mx-auto" />
            <h3 className="text-lg font-serif-display font-bold text-stone-900">
              No formulas matched in this category
            </h3>
            <p className="text-xs text-stone-600 max-w-md mx-auto">
              No recommendations available in this category for {activeSkinTone} skin with {activeUndertone} undertones in {selectedCountry}. Switch to <strong>All</strong> categories or explore the full catalog.
            </p>
            <div className="pt-2 flex justify-center gap-3">
              <button
                onClick={() => setSelectedCategory('All')}
                className="px-5 py-2.5 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl cursor-pointer shadow-md transition-all"
              >
                View All Categories
              </button>
              <button
                onClick={() => onNavigate('products')}
                className="px-5 py-2.5 bg-white hover:bg-[#FFE5D9]/40 text-[#A8585D] text-xs font-semibold uppercase tracking-wider rounded-xl border border-[#FFE5D9] cursor-pointer shadow-2xs transition-all"
              >
                Browse Catalog
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedProducts.map((product) => (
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
      </div>
    </div>
  );
};
