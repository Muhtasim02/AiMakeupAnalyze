import React, { useState } from 'react';
import { Mail, Lock, RefreshCw } from 'lucide-react';
import { BrandFlowerIcon } from '../components/BrandFlowerIcon';
import { GoogleAuthButton } from '../components/GoogleAuthButton';

interface LoginPageProps {
  onLoginSuccess: (email: string, password?: string) => Promise<any>;
  onAuthComplete: (authData: { user: any; token?: string; isNewUser?: boolean }) => Promise<any> | void;
  onVerify2FA?: (email: string, code: string) => Promise<any>;
  onNavigateToSignUp: () => void;
  onNavigateHome: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLoginSuccess,
  onAuthComplete,
  onNavigateToSignUp,
  onNavigateHome,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError('Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      await onLoginSuccess(email.trim(), password.trim());
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check credentials.');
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
            <span>New to MakeupMatch? </span>
            <button
              onClick={onNavigateToSignUp}
              className="text-[#A8585D] font-bold hover:underline cursor-pointer ml-1"
            >
              Sign up
            </button>
          </div>
        </div>
      </header>

      {/* MAIN LOGIN CARD */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex items-center justify-center">
        <div className="bg-white rounded-3xl overflow-hidden border border-[#FFE5D9] shadow-xl grid grid-cols-1 md:grid-cols-2 w-full max-w-4xl">
          {/* Left Visual Column */}
          <div className="relative min-h-[380px] md:min-h-[540px] bg-stone-200 overflow-hidden flex flex-col justify-end">
            <img
              src="https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=1000&auto=format&fit=crop&q=85"
              alt="Radiant blonde model with flawless makeup"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-stone-950/90 via-stone-950/35 to-transparent" />

            <div className="relative z-10 p-8 sm:p-10 space-y-2 text-white">
              <h2 className="font-serif-display text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
                Better Shades. <br />
                Brighter You.
              </h2>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-xs">
                Sign in and continue your personalized makeup discovery journey.
              </p>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="p-8 sm:p-10 lg:p-12 flex flex-col justify-center space-y-5">
            <div className="space-y-1">
              <h1 className="font-serif-display text-2xl sm:text-3xl font-bold text-stone-950 tracking-tight">
                Welcome Back
              </h1>
              <p className="text-xs sm:text-sm text-stone-500">
                Log in to your account
              </p>
            </div>

                {error && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
                    {error}
                  </div>
                )}

                {/* Continue with Google */}
                <GoogleAuthButton
                  mode="login"
                  label="Continue with Google"
                  onSuccess={async (authData) => {
                    setError(null);
                    await onAuthComplete(authData);
                  }}
                  onError={(msg) => setError(msg)}
                />

                <div className="relative flex items-center">
                  <div className="flex-grow border-t border-[#FFE5D9]" />
                  <span className="shrink mx-3 text-[11px] uppercase tracking-wider text-stone-400 font-medium">
                    or continue with email
                  </span>
                  <div className="flex-grow border-t border-[#FFE5D9]" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {/* Email Address */}
                  <div className="space-y-1">
                    <div className="relative">
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email address"
                        className="w-full text-xs sm:text-sm bg-white border border-[#FFE5D9] rounded-xl pl-10 pr-4 py-3 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                      />
                      <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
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
                        className="w-full text-xs sm:text-sm bg-white border border-[#FFE5D9] rounded-xl pl-10 pr-4 py-3 text-stone-900 placeholder-stone-400 focus:outline-none focus:ring-1 focus:ring-[#E5989B] focus:border-[#E5989B]"
                      />
                      <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                    </div>
                  </div>

                  {/* Remember me */}
                  <div className="flex items-center text-xs text-stone-600 pt-0.5">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="rounded accent-[#E5989B]"
                      />
                      <span>Remember me</span>
                    </label>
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
                        <span>Signing In...</span>
                      </>
                    ) : (
                      <span>Login</span>
                    )}
                  </button>
                </form>

                {/* Bottom Sign Up Redirect */}
                <div className="text-center text-xs text-stone-600">
                  <span>Don't have an account? </span>
                  <button
                    type="button"
                    onClick={onNavigateToSignUp}
                    className="font-semibold text-[#A8585D] hover:underline cursor-pointer ml-1"
                  >
                    Sign up
                  </button>
                </div>

                <div className="text-center font-serif italic text-xs text-[#A8585D] pt-1">
                  Your skin. Your shades. Your match.
                </div>
          </div>
        </div>
      </main>
    </div>
  );
};
