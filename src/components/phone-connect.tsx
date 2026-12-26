import { Stagger } from '@/components/ui/stagger';
import { MotionModal } from '@/components/ui/motion-modal';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Icon } from '@/components/icons';
import { Glass } from '@/components/ui/glass';
import { colors, fonts, radius, spacing } from '@/theme';

type Lan = { url: string; name: string };

/** Served from the internet (Vercel), not from this PC: share the site's own https link. */
const isHosted = () => {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return window.location.protocol === 'https:' && h !== 'localhost' && !/^(\d+\.){3}\d+$/.test(h);
};

/** Online: the site link. On the PC: its network addresses from the local Sea Cave server. */
function useLanUrls(open: boolean) {
  const [state, setState] = useState<{ urls: Lan[]; error?: boolean; hosted?: boolean } | null>(() =>
    isHosted() ? { urls: [{ url: window.location.origin, name: 'web' }], hosted: true } : null,
  );
  useEffect(() => {
    if (!open || isHosted()) return;
    let alive = true;
    fetch('/api/lan')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d: { urls: Lan[] }) => alive && setState({ urls: d.urls ?? [] }))
      .catch(() => alive && setState({ urls: [], error: true }));
    return () => {
      alive = false;
    };
  }, [open]);
  return state;
}

/** Crisp vector QR code (one path, quiet zone included). */
export function Qr({ text, size }: { text: string; size: number }) {
  // Perf: `qrcode` (~25 KB) is only fetched when this desktop-only sheet shows a code.
  const [qr, setQr] = useState<{ d: string; n: number } | null>(null);
  useEffect(() => {
    let alive = true;
    import('qrcode').then(({ default: QRCode }) => {
      if (!alive) return;
      const m = QRCode.create(text, { errorCorrectionLevel: 'M' }).modules;
      let path = '';
      for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(x, y)) path += `M${x + 2} ${y + 2}h1v1h-1z`;
      setQr({ d: path, n: m.size + 4 });
    });
    return () => {
      alive = false;
    };
  }, [text]);
  if (!qr) return <View style={{ width: size, height: size, borderRadius: 12, backgroundColor: 'rgba(251,246,239,0.08)' }} />;
  const { d, n } = qr;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}>
      <Rect width={n} height={n} fill="#FBF6EF" />
      <Path d={d} fill="#1A120B" />
    </Svg>
  );
}

/**
 * "Ouvrir sur mon téléphone" (desktop only): QR code of this PC's address on the local
 * network. The phone scans it with its camera and opens Sea Cave (same Wi-Fi needed).
 */
export function PhoneConnectSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const lan = useLanUrls(visible);
  const [pick, setPick] = useState(0);
  const urls = lan?.urls ?? [];
  const cur = urls[Math.min(pick, urls.length - 1)];
  return (
    <MotionModal visible={visible} onClose={onClose} centered>
      <View style={styles.center} pointerEvents="box-none">
        <View style={styles.card}>
          <Glass strong radius={28} cheap />
          <Stagger style={styles.layer}>
            <View style={styles.head}>
              <View style={styles.headIcon}>
                <Icon name="phone" size={20} color={colors.gold} fillOpacity={0.3} />
              </View>
              <Text style={styles.title}>Sur mon téléphone</Text>
              <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Fermer">
                <Text style={styles.x}>×</Text>
              </Pressable>
            </View>

            {!lan ? (
              <Text style={styles.muted}>Recherche de l’adresse du PC…</Text>
            ) : !cur ? (
              <Text style={styles.muted}>
                {lan.error ? 'Adresse du PC introuvable.' : 'Aucun réseau détecté : connectez ce PC au Wi-Fi.'}
              </Text>
            ) : (
              <>
                <View style={styles.qrWrap}>
                  <Qr text={cur.url} size={232} />
                </View>
                <Text style={styles.url} selectable>{cur.url}</Text>
                {urls.length > 1 && (
                  <View style={styles.chips}>
                    {urls.map((u, i) => (
                      <Pressable key={u.url} onPress={() => setPick(i)} style={[styles.chip, i === pick && styles.chipOn]}>
                        <Text style={[styles.chipText, i === pick && { color: colors.onGold }]} numberOfLines={1}>
                          {u.url.replace(/^http:\/\//, '')}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                <View style={styles.steps}>
                  {!lan.hosted && <Text style={styles.step}>Téléphone sur le même Wi-Fi que ce PC.</Text>}
                  <Text style={styles.step}>Ouvrez l’appareil photo et visez le code.</Text>
                  <Text style={styles.step}>Touchez le lien : Sea Cave s’ouvre. « Sur l’écran d’accueil » pour l’installer.</Text>
                </View>
                {urls.length > 1 && <Text style={styles.hint}>Ça ne s’ouvre pas ? Essayez une autre adresse ci-dessus.</Text>}
              </>
            )}
          </Stagger>
        </View>
      </View>
    </MotionModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { width: '100%', maxWidth: 400, borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden' },
  layer: { position: 'relative', zIndex: 1, padding: spacing.xl, gap: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.goldSoft },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 21, color: colors.text },
  x: { fontSize: 28, lineHeight: 30, color: colors.textMuted },
  muted: { fontFamily: fonts.body, fontSize: 13.5, lineHeight: 20, color: colors.textMuted },
  qrWrap: { alignSelf: 'center', padding: 10, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: '#FBF6EF' },
  url: { alignSelf: 'center', fontFamily: fonts.bold, fontSize: 15, color: colors.gold },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  chip: { paddingHorizontal: 10, height: 30, borderRadius: 15, justifyContent: 'center', backgroundColor: colors.surfaceHigh },
  chipOn: { backgroundColor: colors.gold },
  chipText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted },
  steps: { gap: 6 },
  step: { fontFamily: fonts.body, fontSize: 12.5, lineHeight: 18, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: 11.5, color: colors.textFaint },
});
