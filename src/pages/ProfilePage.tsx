import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  Camera,
  Upload,
  Phone,
  MapPin,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Save,
  Globe,
  Mail,
  ShieldCheck,
  Palette,
  Trash2,
  Database,
  Link as LinkIcon,
  Sparkles,
} from 'lucide-react';
import { UserProfile, SkinTone, Undertone } from '../types';
import { updateUserProfile, fetchUserProfile, checkBackendHealth } from '../services/api';

interface ProfilePageProps {
  user: UserProfile;
  onUpdateUser: (updated: Partial<UserProfile>) => void;
  onNavigate: (page: string) => void;
}

const skinToneOptions: { tone: SkinTone; label: string; hex: string; desc: string }[] = [
  { tone: 'Very Fair', label: 'Pale / Very Fair', hex: '#F8E4D6', desc: 'Extremely light with minimal melanin, delicate peach or pink hue' },
  { tone: 'Fair', label: 'Fair', hex: '#E6C9A8', desc: 'Low melanin with soft beige or ivory appearance' },
  { tone: 'Light', label: 'Light / Honey', hex: '#D1AC8A', desc: 'Low-to-medium melanin with golden, yellow, or light beige undertones' },
  { tone: 'Medium', label: 'Medium / Wheatish', hex: '#B98C6B', desc: 'Balanced melanin, natural wheatish lighter brown tone' },
  { tone: 'Tan', label: 'Olive / Dusky (Tan)', hex: '#8F6B4A', desc: 'High melanin, richer dusky tone with greenish or golden brown undertones' },
  { tone: 'Deep', label: 'Dark / Deep', hex: '#5A3E2B', desc: 'Highest melanin content, ranging from deep brown to espresso' },
];

const undertoneOptions: { undertone: Undertone; label: string; badgeColor: string; desc: string }[] = [
  { undertone: 'Warm', label: 'Warm (Golden/Yellow)', badgeColor: 'bg-amber-100 text-amber-900 border-amber-300', desc: 'Looks best in gold jewelry; veins appear greenish in natural daylight.' },
  { undertone: 'Cool', label: 'Cool (Rosy/Pink)', badgeColor: 'bg-rose-100 text-rose-900 border-rose-300', desc: 'Looks best in silver jewelry; veins appear bluish or purple.' },
  { undertone: 'Neutral', label: 'Neutral (Balanced)', badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300', desc: 'Equal balance of warm and cool pigments; looks flattering in all metallics.' },
  { undertone: 'Olive', label: 'Olive (Green/Gold Cast)', badgeColor: 'bg-lime-100 text-lime-900 border-lime-300', desc: 'Subtle greenish undertone common in South Asian, Mediterranean and Latin skin.' },
];

const avatarPresets = [
  { label: 'Warm Natural', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80' },
  { label: 'Radiant Glow', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80' },
  { label: 'Golden Buff', url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80' },
  { label: 'Sun-Kissed', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80' },
  { label: 'Caramel Tone', url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80' },
];

export const ProfilePage: React.FC<ProfilePageProps> = ({
  user,
  onUpdateUser,
  onNavigate,
}) => {
  // Form input states (all editable)
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [phoneNumber, setPhoneNumber] = useState(user.phoneNumber || user.phone_number || '');
  const [address, setAddress] = useState(user.address || '');
  const [country, setCountry] = useState(user.country || 'Bangladesh');
  const [skinTone, setSkinTone] = useState<SkinTone>(user.skinTone || 'Medium');
  const [undertone, setUndertone] = useState<Undertone>(user.undertone || 'Warm');
  const [avatarUrl, setAvatarUrl] = useState<string>(user.avatarUrl || user.profilePic || '');
  const [customUrlInput, setCustomUrlInput] = useState<string>('');
  const [showUrlInput, setShowUrlInput] = useState<boolean>(false);

  // UI state
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [dbStatus, setDbStatus] = useState<{ isConnected: boolean; message: string; version?: string } | null>(null);
  const [isCheckingDb, setIsCheckingDb] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState<boolean>(Boolean(user.isEmailVerified));
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check Supabase connection status
  const testSupabaseConnection = async () => {
    setIsCheckingDb(true);
    try {
      const res = await checkBackendHealth();
      setDbStatus({
        isConnected: res.database === 'connected',
        message: res.message || 'Connected to Supabase PostgreSQL',
        version: res.version,
      });
    } catch (err: any) {
      setDbStatus({
        isConnected: false,
        message: err?.message || 'Database connection check failed',
      });
    } finally {
      setIsCheckingDb(false);
    }
  };

  // Fetch fresh profile from Supabase on mount
  useEffect(() => {
    let active = true;
    fetchUserProfile()
      .then((p) => {
        if (!active) return;
        if (p.name) setName(p.name);
        if (p.email) setEmail(p.email);
        if (p.phoneNumber) setPhoneNumber(p.phoneNumber);
        if (p.address) setAddress(p.address);
        if (p.country) setCountry(p.country);
        if (p.skinTone && p.skinTone !== 'Unknown') setSkinTone(p.skinTone);
        if (p.undertone && p.undertone !== 'Unknown') setUndertone(p.undertone);
        if (p.avatarUrl || p.profilePic) setAvatarUrl(p.avatarUrl || p.profilePic || '');
        if (typeof p.isEmailVerified === 'boolean') setIsEmailVerified(p.isEmailVerified);
      })
      .catch((err) => console.warn('Could not load profile from Supabase:', err));

    testSupabaseConnection();

    return () => {
      active = false;
    };
  }, []);

  // Synchronize when external user state changes
  useEffect(() => {
    if (user.name) setName(user.name);
    if (user.email) setEmail(user.email);
    if (user.phoneNumber || user.phone_number) setPhoneNumber(user.phoneNumber || user.phone_number || '');
    if (user.address) setAddress(user.address);
    if (user.country) setCountry(user.country);
    if (user.skinTone && user.skinTone !== 'Unknown') setSkinTone(user.skinTone);
    if (user.undertone && user.undertone !== 'Unknown') setUndertone(user.undertone);
    if (user.avatarUrl || user.profilePic) setAvatarUrl(user.avatarUrl || user.profilePic || '');
    if (typeof user.isEmailVerified === 'boolean') setIsEmailVerified(user.isEmailVerified);
  }, [user]);

  // Handle local image file upload & conversion to base64
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setStatusMessage({ type: 'error', text: 'Please select a valid image file (JPG, PNG, WebP).' });
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setStatusMessage({ type: 'error', text: 'Image file is too large. Please select a photo under 8MB.' });
      return;
    }

    setIsUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      setAvatarUrl(base64);
      setIsUploadingPhoto(false);
      setStatusMessage({ type: 'success', text: 'Photo loaded! Click "Save Profile Changes" to update your profile.' });
    };
    reader.onerror = () => {
      setIsUploadingPhoto(false);
      setStatusMessage({ type: 'error', text: 'Failed to process image. Please try again.' });
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCustomUrl = () => {
    if (!customUrlInput.trim()) return;
    setAvatarUrl(customUrlInput.trim());
    setCustomUrlInput('');
    setShowUrlInput(false);
    setStatusMessage({ type: 'success', text: 'Profile picture URL applied! Click "Save Profile Changes" to save.' });
  };

  const handleRemovePhoto = () => {
    setAvatarUrl('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setStatusMessage(null);

    try {
      const updatedData = {
        name: name.trim(),
        email: email.trim(),
        country: country.trim(),
        phoneNumber: phoneNumber.trim(),
        address: address.trim(),
        skinTone,
        undertone,
        profilePic: avatarUrl,
        avatarUrl,
      };

      const serverResult = await updateUserProfile(updatedData);
      const nextVerified = Boolean(serverResult?.isEmailVerified ?? isEmailVerified);
      setIsEmailVerified(nextVerified);

      // Update parent application state immediately
      onUpdateUser({
        name: serverResult?.name || updatedData.name,
        email: serverResult?.email || updatedData.email,
        country: serverResult?.country || updatedData.country,
        phoneNumber: serverResult?.phoneNumber || serverResult?.phone_number || updatedData.phoneNumber,
        address: serverResult?.address || updatedData.address,
        skinTone: (serverResult?.skinTone || updatedData.skinTone) as SkinTone,
        undertone: (serverResult?.undertone || updatedData.undertone) as Undertone,
        avatarUrl: serverResult?.avatarUrl || serverResult?.profilePic || updatedData.avatarUrl,
        profilePic: serverResult?.profilePic || serverResult?.avatarUrl || updatedData.profilePic,
        isEmailVerified: nextVerified,
      });

      setStatusMessage({
        type: 'success',
        text: nextVerified
          ? 'Your profile details and complexion calibrations have been updated successfully!'
          : 'Profile saved! Please verify your updated email address below using the verification code.',
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Failed to save profile. Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 animate-fadeIn">
      
      {/* Page Header */}
      <div className="bg-[#241B1D] text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-[#FFE5D9]/20 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#FFB4A2] bg-[#FFE5D9]/10 px-3 py-1 rounded-full border border-[#FFE5D9]/20">
            <User className="w-3.5 h-3.5" />
            <span>Personal Profile & Preferences</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-serif-display font-bold text-white">
            My Beauty Profile
          </h1>
          <p className="text-xs sm:text-sm text-stone-300 max-w-xl leading-relaxed">
            Manage your personal details, delivery address, profile picture, and skin tone calibrations for personalized makeup recommendations.
          </p>
        </div>

        {/* Member Status Card */}
        <div className="shrink-0 p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5 min-w-[200px]">
          <span className="text-[11px] font-semibold text-stone-300 uppercase tracking-wider block">Account Status</span>
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${isEmailVerified ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            <span className="text-xs font-bold text-white">
              {isEmailVerified ? 'Email Verified' : 'Email Unverified'}
            </span>
          </div>
          <p className="text-[11px] text-stone-400 leading-tight">
            {isEmailVerified ? 'Database Verified Account' : 'Verification Code Required'}
          </p>
        </div>
      </div>

      {/* Action Notification Toast */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl border text-xs sm:text-sm flex items-center justify-between gap-3 animate-fadeIn ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-stone-400 hover:text-stone-700 cursor-pointer"
          >
            ×
          </button>
        </div>
      )}

      {/* Profile Form */}
      <form onSubmit={handleSubmit} className="space-y-8">
        
        {/* 1. Profile Picture & Avatar Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#FFE5D9] shadow-xs space-y-6">
          <div className="flex items-center justify-between border-b border-[#FFE5D9]/60 pb-3">
            <div>
              <h2 className="text-base font-serif-display font-bold text-stone-950 flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#A8585D]" />
                <span>Profile Picture</span>
              </h2>
              <p className="text-xs text-stone-500">
                Upload your custom photo, paste an image URL, or pick from shade avatars. Saved to <code className="text-[#A8585D]">profiles.profile_pic</code>.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Visual Avatar Preview */}
            <div className="relative group shrink-0">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border-3 border-[#FFE5D9] shadow-md bg-[#FDF9F7] flex items-center justify-center">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={name || 'Profile Avatar'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] flex items-center justify-center text-white text-3xl font-serif-display font-bold">
                    {name ? name.charAt(0).toUpperCase() : 'U'}
                  </div>
                )}
              </div>
            </div>

            {/* Upload & Controls */}
            <div className="space-y-3 flex-1 text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handlePhotoUpload}
                  accept="image/*"
                  className="hidden"
                />
                
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingPhoto}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#E5989B] to-[#C97A7E] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5 text-white" />
                  <span>{avatarUrl ? 'Change Photo' : 'Upload Photo'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowUrlInput(!showUrlInput)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FDF9F7] hover:bg-[#FFE5D9]/40 border border-[#FFE5D9] text-stone-800 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                >
                  <LinkIcon className="w-3.5 h-3.5 text-stone-500" />
                  <span>Enter Image URL</span>
                </button>

                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-stone-500" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              {/* URL Input collapse */}
              {showUrlInput && (
                <div className="flex items-center gap-2 pt-1 max-w-md">
                  <input
                    type="url"
                    value={customUrlInput}
                    onChange={(e) => setCustomUrlInput(e.target.value)}
                    placeholder="https://example.com/my-photo.jpg"
                    className="flex-1 text-xs bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl px-3 py-2 text-stone-900 focus:outline-none focus:ring-1 focus:ring-[#E5989B]"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCustomUrl}
                    className="px-3 py-2 bg-[#241B1D] text-white text-xs font-semibold rounded-xl hover:bg-stone-800 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
              )}

              {/* Presets */}
              <div className="pt-2">
                <div className="text-[11px] font-semibold text-stone-600 mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-[#E5989B]" />
                  <span>Or select a sample complexion avatar:</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {avatarPresets.map((pr) => (
                    <button
                      key={pr.label}
                      type="button"
                      onClick={() => setAvatarUrl(pr.url)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[#FFE5D9] bg-[#FDF9F7] hover:bg-white text-[11px] text-stone-700 hover:border-[#E5989B] cursor-pointer"
                    >
                      <img src={pr.url} alt={pr.label} className="w-4 h-4 rounded-full object-cover" />
                      <span>{pr.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Editable Personal Information & Contact Details (Name, Email, Phone, Country, Address) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#FFE5D9] shadow-xs space-y-6">
          <div className="border-b border-[#FFE5D9]/60 pb-3">
            <h2 className="text-base font-serif-display font-bold text-stone-950 flex items-center gap-2">
              <User className="w-4 h-4 text-[#A8585D]" />
              <span>Personal Information & Contact Details</span>
            </h2>
            <p className="text-xs text-stone-500">
              Update your contact and location information to ensure tailored product recommendations.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            
            {/* Full Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#E5989B]" />
                <span>Full Name *</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Muhtasim Rahman"
                className="w-full text-xs sm:text-sm bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl px-3.5 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
              />
            </div>

            {/* Email Address */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-[#E5989B]" />
                  <span>Email Address *</span>
                </label>
                {isEmailVerified && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-emerald-50 text-emerald-800 border-emerald-200">
                    Verified
                  </span>
                )}
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. user@example.com"
                className="w-full text-xs sm:text-sm bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl px-3.5 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
              />
            </div>

            {/* Phone Number */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#E5989B]" />
                <span>Phone Number *</span>
              </label>
              <input
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="e.g. +880 1712-345678"
                className="w-full text-xs sm:text-sm bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl px-3.5 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
              />
            </div>

            {/* Country / Market */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#E5989B]" />
                <span>Country / Market *</span>
              </label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full text-xs sm:text-sm bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl px-3.5 py-2.5 text-stone-900 focus:outline-none focus:ring-1 focus:ring-[#E5989B] cursor-pointer"
              >
                {['Bangladesh', 'United States', 'United Kingdom', 'Canada', 'India', 'Australia'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Delivery Address */}
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#E5989B]" />
                <span>Delivery & Shipping Address *</span>
              </label>
              <textarea
                rows={3}
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. House #24, Road #7, Dhanmondi, Dhaka-1205"
                className="w-full text-xs sm:text-sm bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl p-3.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
              />
            </div>

          </div>
        </div>

        {/* 3. Skin Tone & Undertone Complexion Calibration */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#FFE5D9] shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#FFE5D9]/60 pb-3">
            <div>
              <h2 className="text-base font-serif-display font-bold text-stone-950 flex items-center gap-2">
                <Palette className="w-4 h-4 text-[#A8585D]" />
                <span>Skin Tone & Undertone Calibration</span>
              </h2>
              <p className="text-xs text-stone-500">
                Calibrate your complexion tones to power high-precision shade matching.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('analyze-selfie')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#FFE5D9]/50 hover:bg-[#FFE5D9] text-[#A8585D] text-xs font-semibold rounded-xl border border-[#E5989B]/40 transition-all cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Re-Analyze with AI Camera</span>
            </button>
          </div>

          {/* Skin Tone Selector */}
          <div className="space-y-3">
            <label className="text-xs font-semibold text-stone-800 block">
              1. Melanin Depth / Skin Tone
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {skinToneOptions.map((opt) => {
                const isSelected = skinTone === opt.tone;
                return (
                  <button
                    key={opt.tone}
                    type="button"
                    onClick={() => setSkinTone(opt.tone)}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between h-28 ${
                      isSelected
                        ? 'border-[#A8585D] bg-[#FFE5D9]/30 ring-2 ring-[#E5989B]/50 shadow-xs'
                        : 'border-[#FFE5D9] bg-white hover:bg-[#FDF9F7] hover:border-[#E5989B]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="w-6 h-6 rounded-full border border-black/15 shadow-2xs"
                        style={{ backgroundColor: opt.hex }}
                      />
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-[#A8585D]" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-stone-900">{opt.label}</div>
                      <div className="text-[10px] text-stone-500 line-clamp-2 mt-0.5 leading-tight">{opt.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Undertone Selector */}
          <div className="space-y-3 pt-2">
            <label className="text-xs font-semibold text-stone-800 block">
              2. Spectral Undertone
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {undertoneOptions.map((opt) => {
                const isSelected = undertone === opt.undertone;
                return (
                  <button
                    key={opt.undertone}
                    type="button"
                    onClick={() => setUndertone(opt.undertone)}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#A8585D] bg-[#FFE5D9]/30 ring-2 ring-[#E5989B]/50 shadow-xs'
                        : 'border-[#FFE5D9] bg-white hover:bg-[#FDF9F7] hover:border-[#E5989B]'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${opt.badgeColor}`}>
                        {opt.label}
                      </span>
                      {isSelected && (
                        <CheckCircle2 className="w-4 h-4 text-[#A8585D]" />
                      )}
                    </div>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

        </div>

        {/* 4. Save Changes Footer */}
        <div className="bg-white rounded-3xl p-6 border border-[#FFE5D9] shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-stone-600 text-center sm:text-left flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Your personal details and complexion calibrations are stored securely.
              </span>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => onNavigate('home')}
                className="flex-1 sm:flex-none px-5 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold uppercase tracking-wider rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              
              <button
                type="submit"
                disabled={isSaving}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-8 py-3 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs font-semibold uppercase tracking-wider rounded-xl transition-all shadow-md cursor-pointer disabled:opacity-50 active:scale-[0.99]"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Saving Profile...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 text-[#FFE5D9]" />
                    <span>Save Profile Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

      </form>

    </div>
  );
};
