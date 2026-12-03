import React, { useState } from 'react';
import { Camera, Heart, User, Shield, Menu, X, LogOut, Bell } from 'lucide-react';
import { PlanStatusInfo, UserProfile } from '../types';
import { BrandFlowerIcon } from './BrandFlowerIcon';

interface NavbarProps {
  currentPage: string;
  onNavigate: (page: string, params?: Record<string, string>) => void;
  user: UserProfile;
  favoritesCount: number;
  compareCount: number;
  unreadNotificationsCount?: number;
  planStatus?: PlanStatusInfo | null;
  onOpenNotifications?: () => void;
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPage,
  onNavigate,
  user,
  favoritesCount,
  compareCount,
  unreadNotificationsCount = 0,
  planStatus,
  onOpenNotifications,
  onLogout,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { id: 'home', label: 'Home' },
    { id: 'products', label: 'Catalog' },
    { id: 'recommendations', label: 'Recommendations' },
    { id: 'plans', label: 'Plans' },
    { id: 'profile', label: 'Profile' },
    { id: 'compare', label: 'Compare', count: compareCount },
    { id: 'favorites', label: 'Favorites', count: favoritesCount },
  ];

  const handleLinkClick = (pageId: string) => {
    onNavigate(pageId);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FDF9F7]/95 backdrop-blur-md border-b border-[#FFE5D9]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Brand Wordmark */}
          <button
            onClick={() => handleLinkClick('home')}
            className="text-left group cursor-pointer flex items-center gap-2"
          >
            <BrandFlowerIcon className="w-5 h-5 text-[#E5989B]" size={20} />
            <span className="text-xl font-serif-display font-bold tracking-tight text-stone-900 group-hover:text-[#A8585D] transition-colors">
              AI MakeupMatch
            </span>
          </button>

          {/* Text navigation links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-stone-600">
            {navLinks.map((link) => {
              const isActive = currentPage === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => handleLinkClick(link.id)}
                  className={`relative py-1 text-xs uppercase tracking-wider transition-colors cursor-pointer flex items-center gap-1.5 ${
                    isActive ? 'text-[#A8585D] font-bold' : 'hover:text-[#A8585D] text-stone-600 font-medium'
                  }`}
                >
                  <span>{link.label}</span>
                  {link.count !== undefined && link.count > 0 && (
                    <span className="text-[10px] font-mono-nums bg-[#FAD2E1]/70 text-[#A8585D] font-bold px-1.5 py-0.2 rounded-full">
                      {link.count}
                    </span>
                  )}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#E5989B] to-[#FFB4A2] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Primary actions & User status */}
          <div className="hidden md:flex items-center gap-2.5">
            {/* Notifications Bell Button */}
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                title="View Payment & Admin Notifications"
                className="relative p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center text-stone-600 hover:text-[#A8585D] hover:bg-[#FFE5D9]/50 border border-[#FFE5D9] bg-white"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 bg-[#E2136E] text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full border border-white font-mono-nums">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}

            {/* Quick Favorites Button */}
            <button
              onClick={() => handleLinkClick('favorites')}
              title={`View My Favorites (${favoritesCount} saved)`}
              className={`relative p-2 rounded-xl transition-all cursor-pointer flex items-center justify-center ${
                currentPage === 'favorites'
                  ? 'bg-[#FAD2E1]/50 text-[#A8585D] border border-[#E5989B]/40 shadow-2xs'
                  : 'text-stone-600 hover:text-[#E5989B] hover:bg-[#FAD2E1]/30 border border-[#FFE5D9] bg-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${favoritesCount > 0 ? 'fill-[#E5989B] text-[#E5989B]' : ''}`} />
              {favoritesCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-[#E5989B] text-white text-[9px] font-bold px-1.5 py-0.2 rounded-full border border-white font-mono-nums">
                  {favoritesCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleLinkClick('analyze-selfie')}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] rounded-xl hover:opacity-95 transition-all cursor-pointer shadow-xs active:scale-[0.99]"
            >
              <Camera className="w-3.5 h-3.5 text-[#FFE5D9]" />
              <span>Analyze My Skin</span>
            </button>

            {(user.email === 'admin@gmail.com' || user.role === 'admin') && (
              <button
                onClick={() => handleLinkClick('admin')}
                title="Admin Management Console (admin@gmail.com)"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded-xl transition-colors cursor-pointer"
              >
                <Shield className="w-3.5 h-3.5 text-amber-700" />
                <span className="hidden lg:inline text-[11px] uppercase tracking-wider">Admin</span>
              </button>
            )}

            {/* User Profile Info & Logout */}
            <div className="flex items-center gap-2 pl-2 border-l border-[#FFE5D9]">
              <button
                onClick={() => handleLinkClick('profile')}
                className={`flex items-center gap-2 text-xs rounded-xl px-2.5 py-1.5 transition-all cursor-pointer ${
                  currentPage === 'profile' ? 'bg-[#FFE5D9] text-[#A8585D] ring-1 ring-[#E5989B]' : 'text-stone-700 hover:text-[#A8585D] hover:bg-[#FFE5D9]/40'
                }`}
                title="My Profile (Edit Photo, Phone, Skin Tone & Address)"
              >
                <div className="w-7 h-7 rounded-full overflow-hidden border border-[#FFE5D9] bg-gradient-to-br from-[#E5989B] to-[#C97A7E] text-white flex items-center justify-center font-bold text-[11px] shadow-2xs shrink-0">
                  {user.avatarUrl || user.profilePic ? (
                    <img
                      src={user.avatarUrl || user.profilePic}
                      alt={user.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{user.name ? user.name.charAt(0).toUpperCase() : 'U'}</span>
                  )}
                </div>
                <div className="text-left hidden sm:block">
                  <div className="font-semibold text-stone-900 leading-tight truncate max-w-[100px]">{user.name || 'Profile'}</div>
                  <div className="text-[10px] text-stone-500">
                    {planStatus ? `${planStatus.planName} · ` : ''}{user.skinTone || 'Medium'}
                  </div>
                </div>
              </button>

              {onLogout && (
                <button
                  onClick={onLogout}
                  title="Sign Out"
                  className="p-1.5 text-stone-400 hover:text-[#A8585D] hover:bg-[#FAD2E1]/40 rounded-lg transition-colors cursor-pointer ml-1"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Mobile menu trigger */}
          <div className="flex md:hidden items-center gap-1.5">
            {onOpenNotifications && (
              <button
                type="button"
                onClick={onOpenNotifications}
                title="View Notifications"
                className="relative p-1.5 rounded-lg text-stone-600 hover:text-[#A8585D] border border-[#FFE5D9] bg-white cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-[#E2136E] text-white text-[8px] font-bold px-1 rounded-full leading-none py-0.5">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
            )}
            <button
              onClick={() => handleLinkClick('profile')}
              title="My Profile (Edit Photo, Phone, Skin Tone & Address)"
              className={`relative p-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center ${
                currentPage === 'profile'
                  ? 'bg-[#FFE5D9] text-[#A8585D] border border-[#E5989B]/40'
                  : 'text-stone-600 hover:text-stone-950 border border-[#FFE5D9] bg-white'
              }`}
            >
              <User className="w-4 h-4" />
            </button>

            <button
              onClick={() => handleLinkClick('favorites')}
              title={`View My Favorites (${favoritesCount} saved)`}
              className={`relative p-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center ${
                currentPage === 'favorites'
                  ? 'bg-[#FAD2E1]/50 text-[#A8585D] border border-[#E5989B]/40'
                  : 'text-stone-600 hover:text-[#E5989B] border border-[#FFE5D9] bg-white'
              }`}
            >
              <Heart className={`w-4 h-4 ${favoritesCount > 0 ? 'fill-[#E5989B] text-[#E5989B]' : ''}`} />
              {favoritesCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#E5989B] text-white text-[8px] font-bold px-1 rounded-full leading-none py-0.5">
                  {favoritesCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleLinkClick('analyze-selfie')}
              className="px-2.5 py-1.5 text-xs font-semibold text-white bg-gradient-to-r from-[#E5989B] to-[#FFB4A2] rounded-lg shadow-xs"
            >
              Analyze
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-stone-700 hover:text-stone-950"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-[#FFE5D9] bg-[#FDF9F7] px-4 pt-2 pb-6 space-y-3">
          <div className="flex flex-col space-y-1.5">
            {navLinks.map((link) => (
              <button
                key={link.id}
                onClick={() => handleLinkClick(link.id)}
                className={`text-left px-3 py-2 text-xs font-semibold uppercase tracking-wider rounded-lg ${
                  currentPage === link.id
                    ? 'bg-gradient-to-r from-[#E5989B] to-[#C97A7E] text-white font-bold'
                    : 'text-stone-700 hover:bg-[#FFE5D9]/40'
                }`}
              >
                {link.label} {link.count !== undefined && link.count > 0 ? `(${link.count})` : ''}
              </button>
            ))}
            
            <div className="pt-3 border-t border-[#FFE5D9] flex flex-col gap-2">
              <button
                onClick={() => handleLinkClick('profile')}
                className={`text-left px-3 py-2 text-xs rounded-lg flex items-center gap-2 font-semibold ${
                  currentPage === 'profile'
                    ? 'bg-gradient-to-r from-[#E5989B] to-[#C97A7E] text-white font-bold'
                    : 'text-stone-700 hover:bg-[#FFE5D9]/40'
                }`}
              >
                <User className="w-4 h-4 text-[#E5989B]" />
                <span>My Profile (Edit Photo, Skin Tone & Details)</span>
              </button>

              {(user.email === 'admin@gmail.com' || user.role === 'admin') && (
                <button
                  onClick={() => handleLinkClick('admin')}
                  className="text-left px-3 py-2 text-xs text-amber-900 bg-amber-50 hover:bg-amber-100 rounded-lg flex items-center gap-2 font-semibold"
                >
                  <Shield className="w-4 h-4 text-amber-700" />
                  <span>Admin Console (admin@gmail.com)</span>
                </button>
              )}

              {onLogout && (
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="text-left px-3 py-2 text-xs text-[#A8585D] hover:bg-[#FAD2E1]/40 rounded-lg flex items-center gap-2 font-semibold"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out ({user.name})</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
