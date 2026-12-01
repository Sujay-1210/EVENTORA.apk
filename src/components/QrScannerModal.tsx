import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, CheckCircle2, QrCode, ShieldCheck, X, AlertCircle } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  onVerifyCode: (rawCode: string) => Promise<{ ok: boolean; message: string }>;
}

export const QrScannerModal: React.FC<QrScannerModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  onVerifyCode,
}) => {
  const isOnline = useOnlineStatus();
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const regionId = 'eventora-qr-reader-region';

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      void stopCamera();
      setResult(null);
      setCameraError(null);
      setManualCode('');
    }
    return () => {
      void stopCamera();
    };
  }, [open]);

  const handleVerify = async (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;
    if (!isOnline) {
      setResult({
        ok: false,
        message: 'Live connection required. Offline check-in verification is disabled to prevent unverified arrivals.',
      });
      return;
    }
    setVerifying(true);
    setResult(null);
    try {
      const outcome = await onVerifyCode(trimmed);
      setResult(outcome);
      if (outcome.ok) {
        await stopCamera();
      }
    } finally {
      setVerifying(false);
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    setResult(null);
    try {
      const html5Qr = new Html5Qrcode(regionId);
      scannerRef.current = html5Qr;
      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          setManualCode(decodedText);
          void handleVerify(decodedText);
        },
        () => {
          // Ignore frame decode misses
        }
      );
      setCameraActive(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Enter booking reference or QR token manually below.`
          : 'Camera permission declined or unavailable. Enter code manually below.'
      );
      setCameraActive(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#142033] border border-[#14243A]/15 dark:border-white/15 overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#14243A]/10 dark:border-white/10">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#182333] dark:text-[#F4F3EE]">
              {title}
            </h3>
            <p className="text-xs text-[#78818D] dark:text-[#9CA7B8]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#78818D] hover:text-[#182333] dark:hover:text-white cursor-pointer"
            aria-label="Close QR scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="rounded-xl border border-[#14243A]/15 dark:border-white/15 bg-[#F8F7F3] dark:bg-[#0B131E] p-4">
            <div id={regionId} className={cameraActive ? 'w-full rounded-lg overflow-hidden' : 'hidden'} />
            {!cameraActive && (
              <div className="flex flex-col items-center justify-center py-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-[#14243A] text-[#C9A96E] flex items-center justify-center">
                  <QrCode className="w-6 h-6" />
                </div>
                <p className="text-xs text-[#78818D] dark:text-[#9CA7B8] max-w-xs">
                  Use your device camera to scan a Guestora QR Pass, Event Ticket, or Digital Guest ID.
                </p>
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#C9A96E] text-white dark:text-[#14243A] text-xs font-medium hover:opacity-90 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Enable Camera Scanner
                </button>
              </div>
            )}
            {cameraActive && (
              <button
                type="button"
                onClick={() => void stopCamera()}
                className="mt-3 w-full py-2 rounded-lg border border-[#14243A]/20 dark:border-white/20 text-xs font-medium text-[#182333] dark:text-[#F4F3EE] cursor-pointer"
              >
                Stop Camera
              </button>
            )}
            {cameraError && (
              <p className="mt-3 text-xs text-[#E4A13A]">{cameraError}</p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleVerify(manualCode);
            }}
            className="space-y-3"
          >
            <label className="block text-xs font-medium text-[#78818D] dark:text-[#9CA7B8]">
              Manual Booking Reference or QR Token
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="EVT-XXXXXX or EVENTORA-TKT:..."
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#14243A]/15 dark:border-white/15 bg-white dark:bg-[#0B131E] text-sm font-mono-tabular text-[#182333] dark:text-[#F4F3EE] focus:outline-none focus:border-[#C9A96E]"
              />
              <button
                type="submit"
                disabled={verifying || !manualCode.trim()}
                className="px-4 py-2.5 rounded-lg bg-[#C9A96E] text-[#14243A] text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                {verifying ? 'Verifying...' : 'Verify'}
              </button>
            </div>
          </form>

          {result && (
            <div
              className={`flex items-start gap-3 p-4 rounded-xl border ${
                result.ok
                  ? 'bg-[#23865B]/10 border-[#23865B]/30 text-[#23865B]'
                  : 'bg-[#D94B4B]/10 border-[#D94B4B]/30 text-[#D94B4B]'
              }`}
            >
              {result.ok ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div className="text-xs leading-relaxed">
                <p className="font-semibold">{result.ok ? 'Verified' : 'Verification Failed'}</p>
                <p className="mt-0.5 opacity-90">{result.message}</p>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-[#78818D] dark:text-[#9CA7B8]">
            <ShieldCheck className="w-4 h-4 text-[#C9A96E] shrink-0" />
            <span>All check-ins are validated live against Firestore reservations before confirmation.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
