import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, AlertCircle, Copy, Check } from 'lucide-react';
import { exchangeGoogleSession, fetchGoogleAuthUrl } from '../services/api';

interface GoogleAuthButtonProps {
  mode: 'login' | 'signup';
  label?: string;
  onSuccess: (authResult: { user: any; token: string; isNewUser?: boolean }) => Promise<void> | void;
  onError: (message: string) => void;
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({
  mode,
  label,
  onSuccess,
  onError,
}) => {
  const [isConnecting, setIsConnecting] = useState(false);
  const [setupInfo, setSetupInfo] = useState<{
    devCallbackUrl?: string;
    sharedCallbackUrl?: string;
  } | null>(null);
  const [showRedirectHelper, setShowRedirectHelper] = useState(false);
  const [activeRedirectUri, setActiveRedirectUri] = useState<string>(() =>
    typeof window !== 'undefined' ? `${window.location.origin}/auth/google/callback` : ''
  );
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    const handleMessage = async (event: MessageEvent) => {
      const origin = event.origin || '';
      const isTrusted =
        origin === window.location.origin ||
        origin.endsWith('.run.app') ||
        origin.endsWith('.web.app') ||
        origin.endsWith('.firebaseapp.com') ||
        origin.endsWith('.usercontent.goog') ||
        origin.includes('localhost');

      if (!isTrusted || !event.data || typeof event.data !== 'object') return;

      if (event.data.type === 'GOOGLE_AUTH_ERROR') {
        setIsConnecting(false);
        setShowRedirectHelper(true);
        onErrorRef.current(event.data.error || 'Google sign-in was cancelled or failed.');
        return;
      }

      if (event.data.type === 'GOOGLE_AUTH_SUCCESS' && event.data.exchangeCode) {
        try {
          const authData = await exchangeGoogleSession(event.data.exchangeCode);
          await onSuccessRef.current(authData);
        } catch (err: any) {
          onErrorRef.current(err?.message || 'Failed to complete Google sign-in.');
        } finally {
          setIsConnecting(false);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  const handleClick = async () => {
    setSetupInfo(null);
    setIsConnecting(true);

    try {
      const { url, redirectUri } = await fetchGoogleAuthUrl(mode);
      if (redirectUri) {
        setActiveRedirectUri(redirectUri);
      }
      const width = 520;
      const height = 640;
      const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
      const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);

      const popup = window.open(
        url,
        'makeupmatch_google_oauth',
        `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
      );

      if (!popup) {
        setIsConnecting(false);
        onErrorRef.current('Popup was blocked by your browser. Please allow popups for this site and try again.');
        return;
      }

      const pollTimer = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(pollTimer);
          setIsConnecting(false);
        }
      }, 600);
    } catch (err: any) {
      setIsConnecting(false);
      if (err?.configured === false) {
        setSetupInfo({
          devCallbackUrl: err.devCallbackUrl,
          sharedCallbackUrl: err.sharedCallbackUrl,
        });
      } else {
        setShowRedirectHelper(true);
        onErrorRef.current(err?.message || 'Could not start Google sign-in.');
      }
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedUrl(text);
      setTimeout(() => setCopiedUrl(null), 1800);
    } catch {}
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleClick}
        disabled={isConnecting}
        className="w-full py-2.5 px-4 bg-white hover:bg-[#FDF9F7] border border-[#FFE5D9] hover:border-[#E5989B] text-stone-900 text-xs sm:text-sm font-semibold rounded-xl transition-all shadow-2xs cursor-pointer flex items-center justify-center gap-2.5 disabled:opacity-60 active:scale-[0.99]"
      >
        {isConnecting ? (
          <>
            <RefreshCw className="w-4 h-4 animate-spin text-[#A8585D]" />
            <span>Connecting with Google...</span>
          </>
        ) : (
          <>
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{label || (mode === 'signup' ? 'Sign up with Google' : 'Continue with Google')}</span>
          </>
        )}
      </button>

      <div className="text-right">
        <button
          type="button"
          onClick={() => setShowRedirectHelper((prev) => !prev)}
          className="text-[10px] text-stone-400 hover:text-[#A8585D] transition-colors cursor-pointer"
        >
          {showRedirectHelper ? 'Hide OAuth Redirect URI' : 'Google redirect URI issue?'}
        </button>
      </div>

      {showRedirectHelper && activeRedirectUri && !setupInfo && (
        <div className="p-3 bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl text-[11px] text-stone-700 space-y-1.5">
          <div className="font-semibold text-stone-900">
            Authorized Redirect URI for this window:
          </div>
          <div className="flex items-center justify-between gap-2 bg-white border border-[#FFE5D9] rounded-lg px-2.5 py-1.5">
            <code className="text-[10px] text-stone-800 truncate font-mono">{activeRedirectUri}</code>
            <button
              type="button"
              onClick={() => handleCopy(activeRedirectUri)}
              className="text-[#A8585D] hover:text-stone-900 shrink-0 cursor-pointer"
              title="Copy exact redirect URI"
            >
              {copiedUrl === activeRedirectUri ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="text-[10px] text-stone-500 leading-snug">
            Make sure this exact URI is listed under Authorized redirect URIs in Google Cloud Console → Credentials.
          </div>
        </div>
      )}

      {setupInfo && (
        <div className="p-3.5 bg-amber-50/90 border border-amber-200 rounded-xl text-[11px] text-amber-950 space-y-2">
          <div className="flex items-start gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>Google OAuth credentials are not configured yet. Add <code className="font-mono bg-white/80 px-1 rounded">GOOGLE_CLIENT_ID</code> and <code className="font-mono bg-white/80 px-1 rounded">GOOGLE_CLIENT_SECRET</code> in AI Studio Secrets with these Authorized Redirect URIs:</span>
          </div>
          {[setupInfo.devCallbackUrl, setupInfo.sharedCallbackUrl].filter(Boolean).map((cbUrl) => (
            <div key={cbUrl} className="flex items-center justify-between gap-2 bg-white border border-amber-200/80 rounded-lg px-2.5 py-1.5">
              <code className="text-[10px] text-stone-700 truncate font-mono">{cbUrl}</code>
              <button
                type="button"
                onClick={() => handleCopy(cbUrl!)}
                className="text-amber-800 hover:text-amber-950 shrink-0 cursor-pointer"
                title="Copy callback URL"
              >
                {copiedUrl === cbUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
