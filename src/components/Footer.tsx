import React from 'react';
import { Sparkles, Shield, ArrowUpRight } from 'lucide-react';
import { BrandFlowerIcon } from './BrandFlowerIcon';

interface FooterProps {
  onNavigate: (page: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="bg-[#241B1D] text-[#FFE5D9]/80 border-t border-[#FFE5D9]/15 pt-16 pb-12 mt-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10 pb-12 border-b border-[#FFE5D9]/15">
          
          {/* Brand & Project Info */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <BrandFlowerIcon className="w-6 h-6 text-[#E5989B]" size={24} />
              <h2 className="text-2xl font-serif-display font-bold text-white tracking-wide">
                AI MakeupMatch
              </h2>
            </div>
            <p className="text-sm text-[#FFE5D9]/70 max-w-sm leading-relaxed">
              Personalized makeup finder using computer vision and undertone spectral matching. Designed for South Asian and global diverse complexions.
            </p>
            <div className="inline-flex items-center gap-2 text-xs text-[#FFE5D9]/80 bg-white/5 px-3 py-1.5 rounded-full border border-[#FFE5D9]/20">
              <span className="w-2 h-2 rounded-full bg-[#FFB4A2]"></span>
              <span>Intelligent Cosmetic Complexion & Match Engine</span>
            </div>
          </div>

          {/* Core Journey Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#FFB4A2]">
              Match Engine
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  onClick={() => onNavigate('analyze-selfie')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  Analyze Selfie
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('analysis-result')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  Analysis Result
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('recommendations')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  Recommendations
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('products')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  All Products
                </button>
              </li>
            </ul>
          </div>

          {/* User & Tools */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#FFB4A2]">
              User Experience
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  onClick={() => onNavigate('profile')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  My Profile
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('orders')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  Placed Orders
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('favorites')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  Saved Favorites
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('compare')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  Compare Products
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('login')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  Log In
                </button>
              </li>
              <li>
                <button
                  onClick={() => onNavigate('signup')}
                  className="text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  Sign Up
                </button>
              </li>
            </ul>
          </div>

          {/* Administrative & Technical */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-[#FFB4A2]">
              System Console
            </h4>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  onClick={() => onNavigate('admin')}
                  className="inline-flex items-center gap-1.5 text-[#FFE5D9]/70 hover:text-white transition-colors cursor-pointer text-left"
                >
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  <span>Admin Dashboard</span>
                </button>
              </li>
              <li className="text-xs text-[#FFE5D9]/50 pt-2 leading-relaxed">
                Core Features:
                <br />
                • Deterministic 100-Pt Scoring Engine
                <br />
                • Real-Time Product Stock & Pricing
                <br />
                • AI Multimodal Complexion Matching
                <br />
                • Side-by-Side Formula Comparison
              </li>
            </ul>
          </div>

        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-[#FFE5D9]/60 gap-4">
          <p>© 2026 AI MakeupMatch. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <button onClick={() => onNavigate('home')} className="hover:text-white cursor-pointer">Home</button>
            <button onClick={() => onNavigate('products')} className="hover:text-white cursor-pointer">Catalog</button>
            <button onClick={() => onNavigate('admin')} className="hover:text-white cursor-pointer">Admin</button>
          </div>
        </div>
      </div>
    </footer>
  );
};
