import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { Glass, T } from '@/components/ui';
import { MotionModal } from '@/components/ui/motion-modal';
import { Stagger } from '@/components/ui/stagger';
import { spacing } from '@/theme';

/**
 * Tap a value → this pop-up opens with the fields to change, then Annuler / Valider.
 * No "edit mode" to enter first. `children` gets `close` for its own buttons.
 */
export function EditPopup({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: (close: () => void) => ReactNode }) {
  const { height } = useWindowDimensions();
  return (
    <MotionModal visible={visible} onClose={onClose} centered>
      {(close) => (
        <View style={styles.center} pointerEvents="box-none">
          <View style={styles.card}>
            <Glass strong radius={28} cheap />
            <ScrollView style={{ maxHeight: height * 0.82 }} contentContainerStyle={styles.layer} keyboardShouldPersistTaps="handled">
              <Stagger style={{ gap: spacing.lg }}>
                <T variant="h3">{title}</T>
                {children(close)}
              </Stagger>
            </ScrollView>
          </View>
        </View>
      )}
    </MotionModal>
  );
}

const styles = StyleSheet.create({
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  card: { width: '100%', maxWidth: 440, borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden' },
  layer: { position: 'relative', zIndex: 1, padding: spacing.xl },
});
