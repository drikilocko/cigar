import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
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

export type LiveCameraHandle = { capture: () => Promise<{ uri: string; base64: string } | null> };

/** Web live preview (getUserMedia, back camera); capture() grabs the frame as a ≤1280 px JPEG. */
export const LiveCamera = forwardRef<LiveCameraHandle>(function LiveCamera(_, ref) {
  const host = useRef<HTMLElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [insecure] = useState(() => typeof window !== 'undefined' && (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia));
  const [denied, setDenied] = useState<false | 'denied' | 'busy' | 'none'>(false);
  const [attempt, setAttempt] = useState(0);

  useImperativeHandle(ref, () => ({
    capture: async () => {
      const v = videoRef.current;
      if (!v || !v.videoWidth) return null;
      const scale = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(v.videoWidth * scale);
      c.height = Math.round(v.videoHeight * scale);
      c.getContext('2d')?.drawImage(v, 0, 0, c.width, c.height);
      const uri = c.toDataURL('image/jpeg', 0.8);
      return { uri, base64: uri.split(',')[1] ?? '' };
    },
  }));

  useEffect(() => {
    if (typeof window === 'undefined' || insecure) return;
    const el = host.current;
    if (!el) return;
    const video = document.createElement('video');
    video.setAttribute('playsinline', 'true');
    video.muted = true;
    video.autoplay = true;
    Object.assign(video.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', objectFit: 'cover' });
    el.appendChild(video);
    videoRef.current = video;
    let stream: MediaStream | undefined;
    let alive = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (!alive) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        video.srcObject = s;
        void video.play().catch(() => {});
      })
      .catch((e) => alive && setDenied(camError(e)));
    return () => {
      alive = false;
      stream?.getTracks().forEach((t) => t.stop());
      video.remove();
      videoRef.current = null;
    };
  }, [attempt, insecure]);

  return (
    <View ref={host as never} style={StyleSheet.absoluteFill}>
      {(insecure || denied) && (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <T variant="bodyMuted" style={{ textAlign: 'center' }}>
            {insecure
              ? 'La caméra en direct demande une connexion sécurisée (https). Importez une photo à la place.'
              : CAM_MSG[denied || 'denied']}
          </T>
          {denied && !insecure && (
            <Button
              label="Réessayer"
              icon="refresh"
              onPress={() => {
                setDenied(false);
                setAttempt((n) => n + 1);
              }}
            />
          )}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl, backgroundColor: '#000' },
});
