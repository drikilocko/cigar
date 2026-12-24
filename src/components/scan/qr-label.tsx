import { Platform, StyleSheet, View } from 'react-native';

import { Qr } from '@/components/phone-connect';
import { Button, Glass, T } from '@/components/ui';
import { MotionModal } from '@/components/ui/motion-modal';
import { Stagger } from '@/components/ui/stagger';
import { itemQr } from '@/lib/codes';
import { radius, spacing } from '@/theme';

/** Printable label: stick it on the box, scan it from « Scanner » → straight to Fumer / Restocker. */
async function printLabel(id: string, name: string) {
  const { default: QRCode } = await import('qrcode');
  const svg = await QRCode.toString(itemQr(id), { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
  const w = window.open('', '_blank', 'width=420,height=520');
  if (!w) return;
  const safe = name.replace(/[<>&]/g, '');
  w.document.write(`<!doctype html><title>${safe}</title><style>body{font:600 14px system-ui;text-align:center;margin:24px}svg{width:60mm;height:60mm}p{margin:8px 0 0}</style>${svg}<p>${safe}</p><p style="font-weight:400;color:#666">Sea Cave</p><script>onload=()=>{print()}</script>`);
  w.document.close();
}

export function QrLabelSheet({ visible, onClose, id, name }: { visible: boolean; onClose: () => void; id: string; name: string }) {
  return (
    <MotionModal visible={visible} onClose={onClose} centered>
      <View style={styles.center} pointerEvents="box-none">
        <View style={styles.card}>
          <Glass strong radius={28} cheap />
          <Stagger style={styles.layer}>
            <T variant="h3" style={{ textAlign: 'center' }}>{name}</T>
            <View style={styles.qr}>
              <Qr text={itemQr(id)} size={220} />
            </View>
            <T variant="bodyMuted" style={{ textAlign: 'center' }}>
              Collez ce QR sur la boîte : un scan ouvre directement Fumer / Restocker.
            </T>
            {Platform.OS === 'web' && <Button label="Imprimer l’étiquette" icon="print-outline" onPress={() => printLabel(id, name)} />}
            <Button label="Fermer" variant="ghost" onPress={onClose} />
          </Stagger>
        </View>
      </View>
    </MotionModal>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { width: '100%', maxWidth: 360, borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden' },
  layer: { position: 'relative', zIndex: 1, padding: spacing.xl, gap: spacing.md },
  qr: { alignSelf: 'center', borderRadius: radius.md, overflow: 'hidden' },
});
