import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#C9A96E]/60 text-xs font-medium text-[#14243A] dark:text-[#F4F3EE] hover:bg-[#C9A96E]/15 transition whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-[#C9A96E]" />
        {compact ? 'Install' : 'Install App'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#14243A]/20 dark:border-white/20 text-xs font-medium text-[#14243A] dark:text-[#F4F3EE] hover:bg-[#14243A]/5 transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-3.5 h-3.5 text-[#C9A96E]" />
          Install iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#142033] border border-[#14243A]/15 dark:border-white/15 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-semibold text-[#182333] dark:text-[#F4F3EE]">
                  Install EVENTORA on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1.5 rounded-lg text-[#78818D] hover:text-[#182333] dark:hover:text-white cursor-pointer"
                  aria-label="Close installation guide"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2 text-sm text-[#78818D] dark:text-[#9CA7B8] list-decimal list-inside">
                <li>Tap the Safari Share button at the bottom of your screen.</li>
                <li>Scroll down and select Add to Home Screen.</li>
                <li>Confirm EVENTORA to launch in full-screen app mode.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2.5 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-sm font-medium cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC<{ pendingDraftCount?: number }> = ({ pendingDraftCount = 0 }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2.5 rounded-xl bg-[#E4A13A] px-4 py-2.5 text-xs font-medium text-[#14243A] shadow-lg"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>
        Offline Mode — Cached property &amp; pass data active. Payments &amp; check-ins require live connection
        {pendingDraftCount > 0 ? ` (${pendingDraftCount} queued)` : ''}.
      </span>
    </div>
  );
};
