import React, { useState } from 'react';
import { User, Mail, Lock, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import { BrandFlowerIcon } from '../components/BrandFlowerIcon';
import { GoogleAuthButton } from '../components/GoogleAuthButton';
import { UserProfile } from '../types';
import { checkEmailExistence } from '../services/api';

interface SignUpPageProps {
  onSignUpSuccess: (profile: Partial<UserProfile>) => Promise<any>;
  onAuthComplete: (authData: { user: any; token?: string; isNewUser?: boolean }) => Promise<any> | void;
  onNavigateToLogin: () => void;
  onNavigateHome: () => void;
}

export const SignUpPage: React.FC<SignUpPageProps> = ({
  onSignUpSuccess,
  onAuthComplete,
  onNavigateToLogin,
  onNavigateHome,
}) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Live domain/mailbox existence status
  const [emailStatus, setEmailStatus] = useState<{
    checking: boolean;
    checkedEmail: string;
    valid?: boolean;
    message?: string;
    suggestion?: string;
  }>({ checking: false, checkedEmail: '' });

  const handleEmailBlur = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@') || trimmed === emailStatus.checkedEmail) {
      return;
    }

    setEmailStatus({ checking: true, checkedEmail: trimmed });
    try {
      const res = await checkEmailExistence(trimmed);
      setEmailStatus({
        checking: false,
        checkedEmail: trimmed,
        valid: res.valid,
        message: res.valid ? 'Verified mail domain' : res.error,
      });
    } catch (err: any) {
      setEmailStatus({
        checking: false,
        checkedEmail: trimmed,
        valid: false,
        message: err?.message || 'This email address cannot be verified.',
      });
    }
  };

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
      {/* HEADER NAVIGATION */}
      <header className="w-full bg-[#FDF9F7]/90 backdrop-blur-md border-b border-[#FFE5D9] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <button
            onClick={onNavigateHome}
            className="flex items-center gap-2.5 cursor-pointer text-left group"
          >
            <BrandFlowerIcon className="w-6 h-6 text-[#E5989B]" size={24} />
            <span className="font-serif-display text-xl sm:text-2xl font-bold tracking-tight text-stone-950 group-hover:text-[#A8585D] transition-colors">
              AI MakeupMatch
            </span>
          </button>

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

      {/* MAIN SIGN UP CARD */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex items-center justify-center">
        <div className="bg-white rounded-3xl overflow-hidden border border-[#FFE5D9] shadow-xl grid grid-cols-1 md:grid-cols-2 w-full max-w-4xl">
          {/* Left Visual Column */}
          <div className="relative min-h-[380px] md:min-h-[580px] bg-stone-200 overflow-hidden flex flex-col justify-end">
            <img
              src="https://images.unsplash.com/photo-1517841905240-472988babdf9?w=1000&auto=format&fit=crop&q=85"
              alt="Chic brunette woman with flawless makeup and bangs"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/35 to-transparent" />

            <div className="relative z-10 p-8 sm:p-10 space-y-2 text-white">
              <h2 className="font-serif-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                Your Beauty, <br />
                Our AI.
              </h2>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-xs">
                Create your verified account for personalized makeup recommendations.
              </p>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="p-8 sm:p-10 lg:p-12 flex flex-col justify-center space-y-4">
            <div className="space-y-1">
              <h1 className="font-serif-display text-2xl sm:text-3xl font-bold text-stone-950 tracking-tight">
                Create Your Account
              </h1>
              <p className="text-xs sm:text-sm text-stone-500">
                Join us with Google or a valid email address
              </p>
            </div>

                {error && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                    {error}
                  </div>
                )}

                {/* Sign up with Google */}
                <GoogleAuthButton
                  mode="signup"
                  label="Sign up with Google"
                  onSuccess={async (authData) => {
                    setError(null);
                    await onAuthComplete({ ...authData, isNewUser: authData.isNewUser ?? true });
                  }}
                  onError={(msg) => setError(msg)}
                />

                <div className="relative flex items-center">
                  <div className="flex-grow border-t border-[#FFE5D9]" />
                  <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-stone-400 font-medium">
                    or register with email
                  </span>
                  <div className="flex-grow border-t border-[#FFE5D9]" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                  {/* Full Name */}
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

                  {/* Email Address with real domain/existence verification */}
                  <div className="space-y-1">
                    <div className="relative">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (emailStatus.checkedEmail) {
                            setEmailStatus({ checking: false, checkedEmail: '' });
                          }
                        }}
                        onBlur={handleEmailBlur}
                        placeholder="Real email address (e.g. name@gmail.com)"
                        className="w-full text-xs sm:text-sm bg-white border border-[#FFE5D9] rounded-xl pl-10 pr-4 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                      />
                      <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                    </div>
                    {emailStatus.checking && (
                      <div className="text-[11px] text-stone-500 flex items-center gap-1.5 pl-1">
                        <RefreshCw className="w-3 h-3 animate-spin" />
                        <span>Checking if email domain exists...</span>
                      </div>
                    )}
                    {!emailStatus.checking && emailStatus.valid === true && (
                      <div className="text-[11px] text-emerald-700 flex items-center gap-1.5 pl-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{emailStatus.message}</span>
                      </div>
                    )}
                    {!emailStatus.checking && emailStatus.valid === false && emailStatus.message && (
                      <div className="text-[11px] text-rose-700 flex items-center gap-1.5 pl-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{emailStatus.message}</span>
                      </div>
                    )}
                  </div>

                  {/* Password */}
                  <div className="relative">
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password (min 6 characters)"
                      className="w-full text-xs sm:text-sm bg-white border border-[#FFE5D9] rounded-xl pl-10 pr-4 py-2.5 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                    />
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
                  </div>

                  {/* Confirm Password */}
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

                  {/* Submit Button */}
                  <button
                    type="submit"
                    disabled={isLoading || emailStatus.valid === false}
                    className="w-full py-3 px-4 bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] hover:opacity-95 text-white text-xs sm:text-sm font-semibold rounded-full transition-all shadow-sm cursor-pointer flex items-center justify-center gap-2 mt-1 disabled:opacity-50 active:scale-[0.99]"
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Checking Email &amp; Creating Account...</span>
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

                <div className="text-center font-serif italic text-xs text-[#A8585D] pt-1">
                  Join thousands finding their perfect match today.
                </div>
          </div>
        </div>
      </main>
    </div>
  );
};
