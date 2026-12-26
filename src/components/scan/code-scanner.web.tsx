import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { toScanJpeg } from '@/lib/scan';
import { spacing } from '@/theme';

/** Why the camera did not start, in words the user can act on. */
function camError(e: unknown): 'denied' | 'busy' | 'none' {
  const n = (e as { name?: string })?.name;
  if (n === 'NotFoundError' || n === 'OverconstrainedError' || n === 'DevicesNotFoundError') return 'none';
  if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') return 'busy';
  return 'denied';
}
const CAM_MSG = {
  denied: 'Accès à la caméra bloqué. Cliquez sur l’icône caméra ou cadenas dans la barre d’adresse, autorisez la caméra, puis réessayez.',
  busy: 'La caméra est déjà utilisée par une autre application (Teams, Zoom, autre onglet…). Fermez-la puis réessayez.',
  none: 'Aucune caméra détectée sur cet appareil. Saisissez le code ou utilisez votre téléphone.',
};

export type CodeScannerHandle = {
  snapshot: () => Promise<string | null>;
  capture: () => Promise<{ uri: string; base64: string } | null>;
};
export type CodeScannerProps = { onCode: (value: string) => void; paused?: boolean; onBlocked?: (blocked: boolean) => void };

/**
 * Web live scanner. ZXing (EAN/UPC/QR/Code128) works in every browser, Safari included;
 * it is loaded only when the scanner opens. Needs https or localhost for the camera.
 */
export const CodeScanner = forwardRef<CodeScannerHandle, CodeScannerProps>(function CodeScanner({ onCode, paused, onBlocked }, ref) {
  const host = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  useImperativeHandle(ref, () => ({
    snapshot: async () => {
      const v = videoRef.current;
      return v && v.videoWidth ? toScanJpeg(v, v.videoWidth, v.videoHeight).base64 : null;
    },
    capture: async () => {
      const v = videoRef.current;
      return v && v.videoWidth ? toScanJpeg(v, v.videoWidth, v.videoHeight) : null;
    },
  }));
  const cb = useRef(onCode);
  const pausedRef = useRef(paused);
  useEffect(() => {
    cb.current = onCode;
    pausedRef.current = paused;
  });
  const [insecure] = useState(() => typeof window !== 'undefined' && (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia));
  const [denied, setDenied] = useState<false | 'denied' | 'busy' | 'none'>(false);
  const [attempt, setAttempt] = useState(0);
  const error = insecure ? 'insecure' : denied || null;
  useEffect(() => onBlocked?.(!!error), [error, onBlocked]);

  useEffect(() => {
    if (typeof window === 'undefined' || insecure) return;
    const el = host.current;
    if (!el) return;
    const video = document.createElement('video');
    video.setAttribute('playsinline', 'true');
    video.muted = true;
    Object.assign(video.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' });
    el.appendChild(video);
    videoRef.current = video;
    let stop: (() => void) | undefined;
    let alive = true;
    let last = { v: '', t: 0 };
    (async () => {
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (!alive) return;
        const reader = new BrowserMultiFormatReader(undefined, { delayBetweenScanAttempts: 120 });
        const controls = await reader.decodeFromConstraints(
          { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false },
          video,
          (res) => {
            if (!res || pausedRef.current) return;
            const v = res.getText();
            const now = Date.now();
            if (v === last.v && now - last.t < 2500) return;
            last = { v, t: now };
            navigator.vibrate?.(30);
            cb.current(v);
          },
        );
        if (!alive) controls.stop();
        else stop = () => controls.stop();
      } catch (e) {
        if (alive) setDenied(camError(e));
      }
    })();
    return () => {
      alive = false;
      stop?.();
      video.remove();
      videoRef.current = null;
    };
  }, [attempt, insecure]);

  return (
    <View ref={host as never} style={StyleSheet.absoluteFill}>
      {error && (
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl, backgroundColor: '#000' }]}>
          <T variant="bodyMuted" style={{ textAlign: 'center' }}>
            {error === 'insecure'
              ? 'La caméra du navigateur demande une connexion sécurisée (https). Utilisez l’app installée ou saisissez le code.'
              : CAM_MSG[denied || 'denied']}
          </T>
          {error && error !== 'insecure' && <Button label="Réessayer" icon="refresh" onPress={() => {
            setDenied(false);
            setAttempt((n) => n + 1);
          }} />}
        </View>
      )}
    </View>
  );
});
