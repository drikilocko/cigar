import { CameraView, useCameraPermissions } from 'expo-camera';
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { prepareImage } from '@/lib/scan';
import { spacing } from '@/theme';

export type CodeScannerHandle = {
  snapshot: () => Promise<string | null>;
  /** Full photo for the band scan: original uri (sharp, for on-device text reading) + small JPEG for the AI. */
  capture: () => Promise<{ uri: string; base64: string } | null>;
};
export type CodeScannerProps = { onCode: (value: string) => void; paused?: boolean; onBlocked?: (blocked: boolean) => void };

/** Native live scanner: EAN/UPC barcodes and QR codes through the phone camera. */
export const CodeScanner = forwardRef<CodeScannerHandle, CodeScannerProps>(function CodeScanner({ onCode, paused }, ref) {
  const [perm, request] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  useImperativeHandle(ref, () => ({
    snapshot: async () => {
      const p = await cam.current?.takePictureAsync({ quality: 0.8, skipProcessing: true }).catch(() => null);
      return p?.uri ? (await prepareImage(p.uri)).base64 : null;
    },
    capture: async () => {
      const p = await cam.current?.takePictureAsync({ quality: 0.8, skipProcessing: true }).catch(() => null);
      if (!p?.uri) return null;
      return { uri: p.uri, base64: (await prepareImage(p.uri)).base64 };
    },
  }));
  const last = useRef({ v: '', t: 0 });
  if (!perm) return <View style={StyleSheet.absoluteFill} />;
  if (!perm.granted)
    return (
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl }]}>
        <T variant="bodyMuted" style={{ textAlign: 'center' }}>Autorisez l’appareil photo pour scanner un code.</T>
        <Button label="Autoriser la caméra" icon="camera" onPress={request} />
      </View>
    );
  return (
    <CameraView
      ref={cam}
      style={StyleSheet.absoluteFill}
      facing="back"
      barcodeScannerSettings={{ barcodeTypes: ['qr', 'ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39'] }}
      onBarcodeScanned={
        paused
          ? undefined
          : ({ data }) => {
              const now = Date.now();
              if (data === last.current.v && now - last.current.t < 2500) return;
              last.current = { v: data, t: now };
              onCode(data);
            }
      }
    />
  );
});
