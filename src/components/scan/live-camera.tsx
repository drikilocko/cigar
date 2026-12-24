import { CameraView, useCameraPermissions } from 'expo-camera';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { spacing } from '@/theme';

export type LiveCameraHandle = { capture: () => Promise<{ uri: string; base64: string } | null> };

/** Native live preview for the AI photo scan; capture() returns a JPEG (base64). */
export const LiveCamera = forwardRef<LiveCameraHandle>(function LiveCamera(_, ref) {
  const [perm, request] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  useImperativeHandle(ref, () => ({
    capture: async () => {
      const p = await cam.current?.takePictureAsync({ base64: true, quality: 0.7, skipProcessing: true });
      return p?.base64 ? { uri: p.uri, base64: p.base64 } : null;
    },
  }));
  if (!perm) return <View style={StyleSheet.absoluteFill} />;
  if (!perm.granted)
    return (
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <T variant="bodyMuted" style={{ textAlign: 'center' }}>Autorisez l’appareil photo pour scanner.</T>
        <Button label="Autoriser la caméra" icon="camera" onPress={request} />
      </View>
    );
  return <CameraView ref={cam} style={StyleSheet.absoluteFill} facing="back" />;
});

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
});
