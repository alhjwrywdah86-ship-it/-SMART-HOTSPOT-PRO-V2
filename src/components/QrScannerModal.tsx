import jsQR from 'jsqr';
import {Camera, ImagePlus, Link2, QrCode, Square, X} from 'lucide-react';
import {type ChangeEvent, useCallback, useEffect, useRef, useState} from 'react';
import {getT} from '../js/i18n';
import type {Language} from '../types/hotspot';

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  onDetectedCode: (codeDigits: string) => void;
}

function extractCardCode(raw: string): string {
  const trimmed = raw.trim();
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const url = new URL(trimmed);
      const q =
        url.searchParams.get('card') ||
        url.searchParams.get('code') ||
        url.searchParams.get('username') ||
        '';
      const digitsFromUrl = q.replace(/\D/g, '');
      if (/^[0-9]{8,9}$/.test(digitsFromUrl)) return digitsFromUrl;
    }
  } catch {
    // ignore URL parse error
  }
  const match = trimmed.match(/[0-9]{8,9}/);
  if (match) return match[0];
  return trimmed.replace(/\D/g, '');
}

export function QrScannerModal({open, onClose, lang, onDetectedCode}: QrScannerModalProps) {
  const t = getT(lang);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const [scanning, setScanning] = useState(false);
  const [activeCam, setActiveCam] = useState<1 | 2 | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScanning(false);
    setActiveCam(null);
  }, []);

  useEffect(() => {
    if (!open) {
      stopCamera();
      setErrorMsg('');
    }
    return () => stopCamera();
  }, [open, stopCamera]);

  const scanFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || !streamRef.current) return;

    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const qr = jsQR(imageData.data, imageData.width, imageData.height, {
          inversionAttempts: 'dontInvert',
        });
        if (qr && qr.data) {
          const code = extractCardCode(qr.data);
          if (code) {
            stopCamera();
            onDetectedCode(code);
            onClose();
            return;
          }
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanFrame);
  }, [onClose, onDetectedCode, stopCamera]);

  const startCamera = async (camIndex: 1 | 2) => {
    stopCamera();
    setErrorMsg('');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMsg(t.qrCameraError);
      return;
    }

    try {
      let constraints: MediaStreamConstraints = {
        video: {facingMode: camIndex === 1 ? {ideal: 'environment'} : {ideal: 'user'}},
      };

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        if (camIndex === 2 && videoInputs.length > 1) {
          constraints = {video: {deviceId: {exact: videoInputs[1].deviceId}}};
        }
      } catch {
        // fallback to facingMode constraint
      }

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setActiveCam(camIndex);
      setScanning(true);
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setErrorMsg(t.qrCameraError);
    }
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const qr = jsQR(imageData.data, imageData.width, imageData.height);
        URL.revokeObjectURL(objectUrl);
        if (qr && qr.data) {
          const code = extractCardCode(qr.data);
          if (code) {
            stopCamera();
            onDetectedCode(code);
            onClose();
            return;
          }
        }
      } else {
        URL.revokeObjectURL(objectUrl);
      }
      setErrorMsg(t.qrNotFoundInImage);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setErrorMsg(t.qrNotFoundInImage);
    };
    img.src = objectUrl;
    e.target.value = '';
  };

  const applyManual = () => {
    const code = extractCardCode(manualInput);
    if (!code) {
      setErrorMsg(t.errInvalidFormat);
      return;
    }
    stopCamera();
    onDetectedCode(code);
    onClose();
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="luxury-surface-elevated flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#D4AF37]/20 px-5 py-4">
          <div className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#D4AF37]" />
            <h3 className="text-base font-bold text-[#F5F3EE]">{t.qrModalTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-[#D4AF37]/20 text-[#C8C2B4] hover:border-[#D4AF37]/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Camera Viewport */}
          <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#070709] aspect-[4/3]">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${scanning ? 'block' : 'hidden'}`}
            />
            <canvas ref={canvasRef} className="hidden" />
            {!scanning && (
              <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                <QrCode className="mb-3 h-12 w-12 text-[#D4AF37]/70" />
                <p className="text-xs leading-relaxed text-[#C8C2B4]">{t.qrScanningHint}</p>
              </div>
            )}
          </div>

          {/* Camera 1, Camera 2 & Upload Controls */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => startCamera(1)}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                activeCam === 1
                  ? 'gold-gradient-bg'
                  : 'border border-[#D4AF37]/30 bg-[#15151C] text-[#F0CF6B] hover:border-[#D4AF37]'
              }`}
            >
              <Camera className="h-4 w-4" />
              <span>{t.qrStartCam1}</span>
            </button>

            <button
              type="button"
              onClick={() => startCamera(2)}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                activeCam === 2
                  ? 'gold-gradient-bg'
                  : 'border border-[#D4AF37]/30 bg-[#15151C] text-[#F0CF6B] hover:border-[#D4AF37]'
              }`}
            >
              <Camera className="h-4 w-4" />
              <span>{t.qrStartCam2}</span>
            </button>

            <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/30 bg-[#15151C] px-3 py-2 text-xs font-bold text-[#F5F3EE] hover:border-[#D4AF37]">
              <ImagePlus className="h-4 w-4 text-[#D4AF37]" />
              <span>{t.qrUploadImage}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="sr-only"
              />
            </label>
          </div>

          {scanning && (
            <button
              type="button"
              onClick={stopCamera}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-red-500/40 bg-red-950/30 text-xs font-semibold text-red-200 hover:bg-red-900/40"
            >
              <Square className="h-3.5 w-3.5" />
              <span>{t.qrStopCam}</span>
            </button>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-4 py-2.5 text-xs text-red-200">
              {errorMsg}
            </div>
          )}

          {/* Quick link / code input */}
          <div className="border-t border-[#D4AF37]/15 pt-4">
            <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#C8C2B4]">
              <Link2 className="h-3.5 w-3.5 text-[#D4AF37]" />
              <span>{t.qrManualInputLabel}</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder={t.qrManualInputPlaceholder}
                className="min-h-[44px] flex-1 rounded-xl border border-[#D4AF37]/25 bg-[#0B0B0F] px-3.5 text-xs text-[#F5F3EE] outline-none focus:border-[#D4AF37]"
              />
              <button
                type="button"
                onClick={applyManual}
                className="min-h-[44px] rounded-xl gold-gradient-bg px-4 text-xs font-bold whitespace-nowrap"
              >
                {t.qrApplyCode}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
