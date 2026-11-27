import React, {useState} from 'react';
import {Download, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({variant = 'compact'}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'card') {
      return (
        <div className="rounded-xl border border-[#2A3038] bg-[#1B1F24] p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#F3F5F7]">Installed on this device</p>
              <p className="text-xs text-[#9AA3AE]">
                FINANCE OS is running in standalone app mode with offline support.
              </p>
            </div>
          </div>
        </div>
      );
    }
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (variant === 'compact') {
    // Only show header/sidebar compact button if directly installable or on iOS
    if (!isInstallable && !isIOS) return null;

    return (
      <>
        <button
          type="button"
          onClick={handleAction}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#2A3038] bg-[#22272E] px-3 py-2 text-xs font-medium text-[#F3F5F7] transition-colors hover:border-[#FF7417]/60 hover:text-white whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[#FF7417]" />
          <span>{isIOS ? 'Install on iPhone' : 'Install App'}</span>
        </button>
        {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  return (
    <>
      <div className="rounded-xl border border-[#2A3038] bg-[#1B1F24] p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FF7417]/15 text-[#FF7417]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#F3F5F7]">Install on your phone</h3>
              <p className="mt-0.5 text-xs text-[#9AA3AE]">
                Add FINANCE OS to your home screen for one-tap access and offline tracking.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleAction}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#FF7417] px-4 py-2 text-sm font-semibold text-[#111316] transition-colors hover:bg-[#FF8838] whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>{isInstallable ? 'Install App' : 'How to Install'}</span>
          </button>
        </div>
      </div>

      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </>
  );
};

const InstallGuideModal: React.FC<{isIOS: boolean; onClose: () => void}> = ({isIOS, onClose}) => (
  <div
    className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
    role="dialog"
    aria-modal="true"
    aria-labelledby="install-guide-title"
  >
    <div className="w-full max-w-sm rounded-2xl border border-[#2A3038] bg-[#1B1F24] p-5 shadow-2xl">
      <div className="flex items-center justify-between">
        <h3 id="install-guide-title" className="text-base font-semibold text-[#F3F5F7]">
          {isIOS ? 'Install on iPhone / iPad' : 'Add to Phone Home Screen'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close install instructions"
          className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9AA3AE] hover:bg-[#22272E] hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-4 space-y-3 text-sm text-[#D1D7DF]">
        {isIOS ? (
          <>
            <p className="flex items-start gap-2.5">
              <span className="num font-semibold text-[#FF7417]">1.</span>
              <span>
                Tap the <Share className="mx-0.5 inline h-4 w-4 text-[#F3F5F7]" />{' '}
                <strong className="text-white">Share</strong> button at the bottom of Safari.
              </span>
            </p>
            <p className="flex items-start gap-2.5">
              <span className="num font-semibold text-[#FF7417]">2.</span>
              <span>
                Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
              </span>
            </p>
            <p className="flex items-start gap-2.5">
              <span className="num font-semibold text-[#FF7417]">3.</span>
              <span>
                Tap <strong className="text-white">Add</strong> — FINANCE OS opens full-screen and
                works offline.
              </span>
            </p>
          </>
        ) : (
          <>
            <p className="flex items-start gap-2.5">
              <span className="num font-semibold text-[#FF7417]">1.</span>
              <span>
                <strong className="text-white">Android (Chrome):</strong> Tap the{' '}
                <strong className="text-white">⋮ menu</strong> and select{' '}
                <strong className="text-white">Add to Home screen</strong> or{' '}
                <strong className="text-white">Install app</strong>.
              </span>
            </p>
            <p className="flex items-start gap-2.5">
              <span className="num font-semibold text-[#FF7417]">2.</span>
              <span>
                <strong className="text-white">iPhone (Safari):</strong> Tap{' '}
                <strong className="text-white">Share</strong> then{' '}
                <strong className="text-white">Add to Home Screen</strong>.
              </span>
            </p>
            <p className="text-xs text-[#9AA3AE]">
              All your ledger records stay private on your device and work even without internet.
            </p>
          </>
        )}
      </div>

      <button
        type="button"
        onClick={onClose}
        className="mt-5 min-h-[44px] w-full rounded-lg bg-[#22272E] px-4 py-2.5 text-sm font-medium text-[#F3F5F7] transition-colors hover:bg-[#2C333C]"
      >
        Got it
      </button>
    </div>
  </div>
);
