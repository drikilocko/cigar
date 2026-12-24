import { CameraView, useCameraPermissions } from 'expo-camera';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { prepareImage } from '@/lib/scan';
import { spacing } from '@/theme';

export type LiveCameraHandle = { capture: () => Promise<{ uri: string; base64: string } | null> };

/** Native live preview for the AI photo scan; capture() returns a JPEG (base64). */
export const LiveCamera = forwardRef<LiveCameraHandle>(function LiveCamera(_, ref) {
  const [perm, request] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  useImperativeHandle(ref, () => ({
    capture: async () => {
      const p = await cam.current?.takePictureAsync({ quality: 0.8, skipProcessing: true });
      if (!p?.uri) return null;
      const small = await prepareImage(p.uri); // ≤768 px JPEG: fast upload
      return { uri: p.uri, base64: small.base64 };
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
