import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, T } from '@/components/ui';
import { spacing } from '@/theme';

export type CodeScannerProps = { onCode: (value: string) => void; paused?: boolean; onBlocked?: (blocked: boolean) => void };

/** Native live scanner: EAN/UPC barcodes and QR codes through the phone camera. */
export function CodeScanner({ onCode, paused }: CodeScannerProps) {
  const [perm, request] = useCameraPermissions();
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
}
