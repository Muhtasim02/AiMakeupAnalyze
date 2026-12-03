import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  CheckCircle2,
  X,
  Copy,
  Check,
  WifiOff,
  FileCode2,
  Share,
  MoreVertical,
  Sparkles,
} from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

interface DownloadAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DownloadAppModal: React.FC<DownloadAppModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [installState, setInstallState] = useState<'idle' | 'installing' | 'installed'>('idle');
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [configDownloaded, setConfigDownloaded] = useState(false);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://aimakeupmatch.app';
  const host = typeof window !== 'undefined' ? window.location.host : 'aimakeupmatch.app';

  const handleInstallNow = async () => {
    setInstallState('installing');
    const accepted = await install();
    setInstallState(accepted ? 'installed' : 'idle');
  };

  const buildAndroidTwaManifest = () => ({
    packageId: 'com.aimakeupmatch.app',
    host,
    name: 'AI MakeupMatch',
    launcherName: 'MakeupMatch',
    display: 'standalone',
    themeColor: '#C97A7E',
    navigationColor: '#FDF9F7',
    backgroundColor: '#FDF9F7',
    enableNotifications: true,
    startUrl: '/',
    iconUrl: `${origin}/pwa-512x512.png`,
    maskableIconUrl: `${origin}/pwa-maskable-512x512.png`,
    webManifestUrl: `${origin}/manifest.webmanifest`,
    fallbackType: 'customtabs',
    enableSiteSettingsShortcut: true,
    isChromeOSOnly: false,
    orientation: 'portrait',
    features: {
      locationDelegation: { enabled: false },
      playBilling: { enabled: false },
    },
    generatorApp: 'bubblewrap-cli',
    buildNotes: [
      'Requires Android SDK & JDK 17+ to compile into a signed release .apk',
      'Includes standalone camera permissions for Live Face Scanner & Skin Analysis',
    ],
  });

  const handleDownloadApkConfig = () => {
    const manifestObj = buildAndroidTwaManifest();
    const blob = new Blob([JSON.stringify(manifestObj, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aimakeupmatch-android-twa-manifest.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setConfigDownloaded(true);
    setTimeout(() => setConfigDownloaded(false), 3500);
  };

  const bubblewrapCmd = `npx @bubblewrap/cli init --manifest "${origin}/manifest.webmanifest" && npx @bubblewrap/cli build`;

  const handleCopyCommand = async () => {
    try {
      await navigator.clipboard.writeText(bubblewrapCmd);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2500);
    } catch {
      setCopiedCmd(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#FDF9F7] border border-[#FFE5D9] rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-[#241B1D] to-[#3A282C] text-white px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#E5989B] to-[#C97A7E] flex items-center justify-center shadow-md">
              <Smartphone className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-serif-display text-lg font-bold tracking-tight">
                Get AI MakeupMatch on Mobile
              </h2>
              <p className="text-[11px] text-[#FFE5D9]/80">
                Full-screen mobile app & Android APK build package
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-[#FFE5D9]/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Close download dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Option 1: Instant Mobile App Install (Android & iOS) */}
          <div className="bg-white rounded-2xl border border-[#FFE5D9] p-4 space-y-3 shadow-2xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#A8585D] bg-[#FAD2E1]/40 px-2.5 py-0.5 rounded-full mb-1.5">
                  <Sparkles className="w-3 h-3" /> Instant Mobile Install
                </div>
                <h3 className="text-sm font-bold text-stone-900">
                  Install Directly on Android &amp; iOS
                </h3>
                <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
                  Installs as a standalone mobile app on your home screen with full camera scanning, offline product catalog access, and voice AI assistant.
                </p>
              </div>
            </div>

            {isInstalled || installState === 'installed' ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>AI MakeupMatch is installed on this device!</span>
              </div>
            ) : isInstallable ? (
              <button
                onClick={handleInstallNow}
                disabled={installState === 'installing'}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#E5989B] via-[#C97A7E] to-[#FFB4A2] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm hover:opacity-95 transition-all cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{installState === 'installing' ? 'Installing...' : 'Install Mobile App Now'}</span>
              </button>
            ) : isIOS ? (
              <div className="bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl p-3 text-xs text-stone-700 space-y-1.5">
                <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5 text-[#A8585D]" />
                  <span>iPhone / iPad Safari Install Steps:</span>
                </div>
                <p className="text-[11px] text-stone-600">
                  Tap the <strong>Share</strong> icon in Safari&apos;s toolbar, then tap{' '}
                  <strong>Add to Home Screen</strong>.
                </p>
              </div>
            ) : (
              <div className="bg-[#FDF9F7] border border-[#FFE5D9] rounded-xl p-3 text-xs text-stone-700 space-y-1.5">
                <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                  <MoreVertical className="w-3.5 h-3.5 text-[#A8585D]" />
                  <span>{isAndroid ? 'Android Chrome Install Steps:' : 'Mobile Browser Install Steps:'}</span>
                </div>
                <p className="text-[11px] text-stone-600">
                  Open this link on your Android phone in <strong>Chrome</strong>, tap the{' '}
                  <strong>⋮ menu</strong> at top-right, and choose <strong>Install app</strong> (or{' '}
                  <strong>Add to Home screen</strong>) to run it like a native app.
                </p>
              </div>
            )}
          </div>

          {/* Option 2: Android APK Builder Export */}
          <div className="bg-white rounded-2xl border border-[#FFE5D9] p-4 space-y-3 shadow-2xs">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-700 bg-stone-100 px-2.5 py-0.5 rounded-full mb-1.5">
                <FileCode2 className="w-3 h-3 text-[#A8585D]" /> Android APK Build Package
              </div>
              <h3 className="text-sm font-bold text-stone-900">
                Export Signed Android APK Builder Config (TWA)
              </h3>
              <p className="text-xs text-stone-600 mt-0.5 leading-relaxed">
                Download the Android Trusted Web Activity manifest configured for this deployment to compile a signed <code className="text-[11px] bg-stone-100 px-1 rounded">.apk</code> binary using Android Studio / Bubblewrap CLI.
              </p>
            </div>

            <div className="bg-stone-900 text-stone-100 rounded-xl p-3 text-[11px] font-mono overflow-x-auto flex items-center justify-between gap-2">
              <span className="truncate">{bubblewrapCmd}</span>
              <button
                onClick={handleCopyCommand}
                className="shrink-0 px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 text-[10px] cursor-pointer"
                title="Copy Bubblewrap APK build command"
              >
                {copiedCmd ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <button
              onClick={handleDownloadApkConfig}
              className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E5989B] text-[#A8585D] hover:bg-[#FFE5D9]/30 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {configDownloaded ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">Downloaded aimakeupmatch-android-twa-manifest.json</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download Android APK Config (.json)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="bg-amber-950 text-amber-50 text-xs font-medium px-4 py-2 flex items-center justify-center gap-2 border-b border-amber-800">
      <WifiOff className="w-3.5 h-3.5 text-amber-300" />
      <span>You are currently offline. Cached pages and saved catalog items remain available.</span>
    </div>
  );
};
