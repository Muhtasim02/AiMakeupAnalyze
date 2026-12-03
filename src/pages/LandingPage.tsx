import React from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { BrandFlowerIcon } from '../components/BrandFlowerIcon';

interface LandingPageProps {
  onNavigateToLogin: () => void;
  onNavigateToSignUp: () => void;
  onNavigateToProducts: () => void;
  onNavigateToHome?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onNavigateToLogin,
  onNavigateToSignUp,
  onNavigateToProducts,
  onNavigateToHome,
}) => {

  return (
    <div className="min-h-screen bg-[#FDF9F7] flex flex-col text-stone-900 selection:bg-[#FAD2E1]">
      {/* ---------------------------------------------------- */}
      {/* HEADER NAVIGATION */}
      {/* ---------------------------------------------------- */}
      <header className="w-full bg-[#FDF9F7]/90 backdrop-blur-md border-b border-[#FFE5D9] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Brand Logo */}
          <div className="flex items-center gap-2.5">
            <BrandFlowerIcon className="w-6 h-6 text-[#E5989B]" size={24} />
            <span className="font-serif-display text-xl sm:text-2xl font-bold tracking-tight text-stone-950">
              AI MakeupMatch
            </span>
          </div>

          {/* Right Navigation */}
          <nav className="flex items-center gap-3 sm:gap-5">
            <button
              onClick={onNavigateToProducts}
              className="text-stone-700 hover:text-[#A8585D] font-medium text-xs sm:text-sm cursor-pointer transition-colors px-2 py-1"
            >
              Products
            </button>
            <button
              onClick={onNavigateToLogin}
              className="bg-white border border-[#FFE5D9] hover:border-[#E5989B] text-stone-900 text-xs sm:text-sm font-semibold px-4 sm:px-5 py-2 rounded-full cursor-pointer transition-all shadow-2xs hover:bg-[#FFE5D9]/30"
            >
              Login
            </button>
            <button
              onClick={onNavigateToSignUp}
              className="bg-gradient-to-r from-[#E5989B] to-[#C97A7E] hover:from-[#C97A7E] hover:to-[#A8585D] text-white text-xs sm:text-sm font-semibold px-4 sm:px-5 py-2 rounded-full cursor-pointer transition-all shadow-xs"
            >
              Sign Up
            </button>
          </nav>
        </div>
      </header>

      {/* ---------------------------------------------------- */}
      {/* HERO SECTION */}
      {/* ---------------------------------------------------- */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16 flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          
          {/* Left Column Content */}
          <div className="lg:col-span-6 space-y-6 sm:space-y-8">
            <div className="space-y-3">
              <span className="inline-block text-[#A8585D] text-xs font-bold uppercase tracking-wider bg-[#FAD2E1]/40 px-3 py-1 rounded-full border border-[#FAD2E1]">
                AI-POWERED BEAUTY RECOMMENDATIONS
              </span>
              <h1 className="font-serif-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold text-stone-950 tracking-tight leading-[1.12]">
                Find Your Perfect <br className="hidden sm:inline" />
                Makeup Match
              </h1>
            </div>

            <div className="space-y-2 text-stone-600 text-sm sm:text-base leading-relaxed max-w-lg">
              <p>
                Upload your photo, discover your skin profile, and find makeup shades selected for your unique skin tone.
              </p>
              <p className="text-stone-500 text-xs sm:text-sm">
                Personalized recommendations. Real products. Better matches.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                onClick={onNavigateToSignUp}
                className="bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white font-medium text-xs sm:text-sm px-6 sm:px-7 py-3 rounded-full inline-flex items-center gap-2 cursor-pointer shadow-sm hover:shadow-md transition-all active:scale-[0.99]"
              >
                <span>Get Started</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={onNavigateToLogin}
                className="bg-white border border-[#FFE5D9] hover:border-[#E5989B] text-stone-900 font-medium text-xs sm:text-sm px-6 sm:px-7 py-3 rounded-full cursor-pointer transition-all shadow-2xs hover:bg-[#FFE5D9]/30 active:scale-[0.99]"
              >
                Login
              </button>
            </div>

            {/* Features Triad (Matching Screenshot bottom grid) */}
            <div className="pt-6 sm:pt-10 border-t border-[#FFE5D9] grid grid-cols-1 sm:grid-cols-3 gap-6">
              {/* Feature 1 */}
              <div className="space-y-1.5">
                <div className="w-3.5 h-3.5 bg-gradient-to-br from-[#E5989B] to-[#FFB4A2] rounded-[3px] mb-2 shadow-2xs" />
                <h2 className="text-xs font-bold text-stone-900">
                  AI Skin Analysis
                </h2>
                <p className="text-[11px] text-stone-500 leading-snug">
                  Understand your skin profile
                </p>
              </div>

              {/* Feature 2 */}
              <div className="space-y-1.5">
                <div className="w-3.5 h-3.5 bg-gradient-to-br from-[#E5989B] to-[#FAD2E1] rounded-[3px] mb-2 shadow-2xs" />
                <h2 className="text-xs font-bold text-stone-900">
                  Smart Recommendations
                </h2>
                <p className="text-[11px] text-stone-500 leading-snug">
                  Shade matches from your profile
                </p>
              </div>

              {/* Feature 3 */}
              <div className="space-y-1.5">
                <div className="w-3.5 h-3.5 bg-gradient-to-br from-[#FFB4A2] to-[#E5989B] rounded-[3px] mb-2 shadow-2xs" />
                <h2 className="text-xs font-bold text-stone-900">
                  Verified Products
                </h2>
                <p className="text-[11px] text-stone-500 leading-snug">
                  Real products and shade details
                </p>
              </div>
            </div>
          </div>

          {/* Right Column Visual (Matching Screenshot with floating cards) */}
          <div className="lg:col-span-6 relative mt-4 lg:mt-0">
            {/* Main Portrait Card */}
            <div className="relative rounded-[2.2rem] overflow-hidden shadow-xl border border-[#FFE5D9] bg-stone-200 aspect-[4/5] max-h-[560px] w-full max-w-lg mx-auto">
              <img
                src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=1200&auto=format&fit=crop&q=85"
                alt="Radiant cosmetic skin profile"
                className="w-full h-full object-cover object-top"
                loading="eager"
              />

              {/* Subtle light vignette */}
              <div className="absolute inset-0 bg-radial from-transparent via-transparent to-black/15 pointer-events-none" />
            </div>

            {/* Floating Overlay Card 1: Top Right */}
            <div className="absolute -top-4 sm:top-6 -right-2 sm:-right-4 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-[#FFE5D9] p-4 w-56 sm:w-64 space-y-2 z-10 animate-in fade-in slide-in-from-top-4 duration-300">
              <div className="text-xs font-bold text-stone-950">
                Your Skin Analysis
              </div>
              
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded-full bg-[#E5B58C] border border-white shadow-2xs shrink-0" />
                <div>
                  <div className="text-[11px] font-semibold text-stone-900 leading-tight">
                    Skin profile
                  </div>
                  <div className="text-[10px] text-stone-500 leading-tight">
                    Personalized after analysis
                  </div>
                </div>
              </div>

              {/* Swatch spectrum dots */}
              <div className="flex items-center gap-1.5 pt-0.5">
                <span className="w-3.5 h-3.5 rounded-full bg-[#FAD9C4] border border-[#FFE5D9]" title="Fair Warm" />
                <span className="w-3.5 h-3.5 rounded-full bg-[#EDBF99] border border-[#FFE5D9]" title="Light Warm" />
                <span className="w-3.5 h-3.5 rounded-full bg-[#CD9264] border border-[#FFE5D9]" title="Medium Warm" />
              </div>

              <div className="font-serif italic text-[11px] text-[#A8585D] pt-0.5">
                Your skin. Your shades. Your match.
              </div>
            </div>

            {/* Floating Overlay Card 2: Bottom Right */}
            <div className="absolute -bottom-4 sm:bottom-6 -right-2 sm:-right-6 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-[#FFE5D9] p-3 sm:p-3.5 flex items-center justify-between gap-3 w-64 sm:w-72 z-10 animate-in fade-in slide-in-from-bottom-4 duration-300">
              <div className="flex items-center gap-2.5 min-w-0">
                {/* Thumbnail bottle/shade */}
                <div className="w-8 h-10 rounded-md bg-[#FFE5D9]/40 border border-[#FFE5D9] flex items-center justify-center p-1 shrink-0 shadow-2xs">
                  <div className="w-3.5 h-6 bg-[#CD9264] rounded-xs opacity-90" />
                </div>
                <div className="min-w-0">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 truncate">
                    Recommended for you
                  </div>
                  <div className="text-xs font-bold text-stone-900 truncate">
                    Foundation
                  </div>
                  <div className="text-[10px] text-stone-500 truncate">
                    Shade matched to your profile
                  </div>
                </div>
              </div>

              {/* Round berry action button with arrow */}
              <button
                onClick={onNavigateToSignUp}
                className="w-7 h-7 rounded-full bg-gradient-to-r from-[#E5989B] to-[#C97A7E] hover:from-[#C97A7E] hover:to-[#A8585D] text-white flex items-center justify-center shrink-0 cursor-pointer shadow-xs transition-all"
                title="View Match"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
};
