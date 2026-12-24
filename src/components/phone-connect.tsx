import QRCode from 'qrcode';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { Icon } from '@/components/icons';
import { Glass } from '@/components/ui/glass';
import { colors, fonts, radius, spacing } from '@/theme';

type Lan = { url: string; name: string };

/** Fetch the PC's network addresses from the local Vitola server (scripts/pc-server.mjs). */
function useLanUrls(open: boolean) {
  const [state, setState] = useState<{ urls: Lan[]; error?: boolean } | null>(null);
  useEffect(() => {
    if (!open) return;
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
function Qr({ text, size }: { text: string; size: number }) {
  const { d, n } = useMemo(() => {
    const q = QRCode.create(text, { errorCorrectionLevel: 'M' });
    const m = q.modules;
    let path = '';
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(x, y)) path += `M${x + 2} ${y + 2}h1v1h-1z`;
    return { d: path, n: m.size + 4 };
  }, [text]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}>
      <Rect width={n} height={n} fill="#FBF6EF" />
      <Path d={d} fill="#1A120B" />
    </Svg>
  );
}

/**
 * "Ouvrir sur mon téléphone" (desktop only): QR code of this PC's address on the local
 * network. The phone scans it with its camera and opens Vitola (same Wi-Fi needed).
 */
export function PhoneConnectSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const lan = useLanUrls(visible);
  const [pick, setPick] = useState(0);
  if (!visible) return null;
  const urls = lan?.urls ?? [];
  const cur = urls[Math.min(pick, urls.length - 1)];
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Fermer" />
      <View style={styles.center} pointerEvents="box-none">
        <View style={styles.card}>
          <Glass strong radius={28} />
          <View style={styles.layer}>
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
                {lan.error
                  ? 'Adresse introuvable : lancez l’app avec « npm run pc:serve » sur ce PC.'
                  : 'Aucun réseau détecté : connectez ce PC au Wi-Fi.'}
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
                  <Text style={styles.step}>1. Téléphone sur le même Wi-Fi que ce PC.</Text>
                  <Text style={styles.step}>2. Ouvrez l’appareil photo et visez le code.</Text>
                  <Text style={styles.step}>3. Touchez le lien : Vitola s’ouvre. « Sur l’écran d’accueil » pour l’installer.</Text>
                </View>
                {urls.length > 1 && <Text style={styles.hint}>Ça ne s’ouvre pas ? Essayez une autre adresse ci-dessus.</Text>}
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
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
