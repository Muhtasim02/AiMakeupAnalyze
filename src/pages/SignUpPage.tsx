import React, { useState } from 'react';
import { User, Mail, Lock, RefreshCw } from 'lucide-react';
import { BrandFlowerIcon } from '../components/BrandFlowerIcon';
import { UserProfile } from '../types';

interface SignUpPageProps {
  onSignUpSuccess: (profile: Partial<UserProfile>) => void;
  onNavigateToLogin: () => void;
  onNavigateHome: () => void;
}

export const SignUpPage: React.FC<SignUpPageProps> = ({
  onSignUpSuccess,
  onNavigateToLogin,
  onNavigateHome,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim() || !email.trim() || !password.trim()) {
      setError('Please fill in all required fields.');
      return;
    }

    if (password.length < 6) {
      setError('Password should be at least 6 characters.');
      return;
    }

    if (confirmPassword && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      await onSignUpSuccess({
        name: name.trim(),
        email: email.trim(),
        password: password.trim(),
        skinTone: 'Medium',
        undertone: 'Warm',
        country: 'Bangladesh',
        budget: 3000,
        currency: '৳',
        savedFavoriteIds: [],
        compareListIds: [],
      });
    } catch (err: any) {
      setError(err.message || 'Account creation failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDF9F7] flex flex-col text-stone-900 selection:bg-[#FAD2E1]">
      {/* ---------------------------------------------------- */}
      {/* HEADER NAVIGATION */}
      {/* ---------------------------------------------------- */}
      <header className="w-full bg-[#FDF9F7]/90 backdrop-blur-md border-b border-[#FFE5D9] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Logo brand (Clickable to home) */}
          <button
            onClick={onNavigateHome}
            className="flex items-center gap-2.5 cursor-pointer text-left group"
          >
            <BrandFlowerIcon className="w-6 h-6 text-[#E5989B]" size={24} />
            <span className="font-serif-display text-xl sm:text-2xl font-bold tracking-tight text-stone-950 group-hover:text-[#A8585D] transition-colors">
              AI MakeupMatch
            </span>
          </button>

          {/* Right Header Navigation */}
          <div className="text-xs sm:text-sm text-stone-600">
            <span>Already have an account? </span>
            <button
              onClick={onNavigateToLogin}
              className="text-[#A8585D] font-bold hover:underline cursor-pointer ml-1"
            >
              Login
            </button>
          </div>
        </div>
      </header>

      {/* ---------------------------------------------------- */}
      {/* MAIN SIGN UP CARD */}
      {/* ---------------------------------------------------- */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex items-center justify-center">
        <div className="bg-white rounded-3xl overflow-hidden border border-[#FFE5D9] shadow-xl grid grid-cols-1 md:grid-cols-2 w-full max-w-4xl">
          
          {/* Left Visual Column */}
          <div className="relative min-h-[380px] md:min-h-[560px] bg-stone-200 overflow-hidden flex flex-col justify-end">
            <img
              src="https://images.unsplash.com/photo-1517841905240-472988babdf9?w=1000&auto=format&fit=crop&q=85"
              alt="Chic brunette woman with flawless makeup and bangs"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/35 to-transparent" />

            {/* Bottom Card Copy */}
            <div className="relative z-10 p-8 sm:p-10 space-y-2 text-white">
              <h2 className="font-serif-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                Your Beauty, <br />
                Our AI.
              </h2>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-xs">
                Create your account for personalized makeup recommendations.
              </p>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="p-8 sm:p-10 lg:p-12 flex flex-col justify-center space-y-5">
            <div className="space-y-1">
              <h1 className="font-serif-display text-2xl sm:text-3xl font-bold text-stone-950 tracking-tight">
                Create Your Account
              </h1>
              <p className="text-xs sm:text-sm text-stone-500">
                Join us and find your perfect makeup match
              </p>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* Full Name */}
              <div className="space-y-1">
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    className="w-full text-xs sm:text-sm bg-white border border-[#FFE5D9] rounded-xl pl-10 pr-4 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                  />
                  <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                </div>
              </div>

              {/* Email Address */}
              <div className="space-y-1">
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email address"
                    className="w-full text-xs sm:text-sm bg-white border border-[#FFE5D9] rounded-xl pl-10 pr-4 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                  />
                  <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1">
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full text-xs sm:text-sm bg-white border border-[#FFE5D9] rounded-xl pl-10 pr-4 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                  />
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                </div>
              </div>

              {/* Confirm Password */}
              <div className="space-y-1">
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm password"
                    className="w-full text-xs sm:text-sm bg-white border border-[#FFE5D9] rounded-xl pl-10 pr-4 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                  />
                  <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3 px-4 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs sm:text-sm font-semibold rounded-full transition-all shadow-sm cursor-pointer flex items-center justify-center gap-2 mt-2 disabled:opacity-50 active:scale-[0.99]"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <span>Create Account</span>
                )}
              </button>
            </form>

            {/* Bottom Login Redirect */}
            <div className="text-center text-xs text-stone-600">
              <span>Already have an account? </span>
              <button
                type="button"
                onClick={onNavigateToLogin}
                className="font-semibold text-[#A8585D] hover:underline cursor-pointer ml-1"
              >
                Login
              </button>
            </div>

            {/* Italic Brand Quote Footer */}
            <div className="text-center font-serif italic text-xs text-[#A8585D] pt-2">
              Join thousands finding their perfect match today.
            </div>
          </div>

        </div>
      </main>
    </div>
  );
};
