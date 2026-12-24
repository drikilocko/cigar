import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert, Linking, Platform } from 'react-native';

import { translate } from '@/i18n';
import { useStore } from '@/store';

/**
 * Photos, with the platform's own pickers only (nothing custom):
 *  - native: expo-image-picker → system camera / system photo library (permission asked first,
 *    a friendly message with « Réglages » when it was refused);
 *  - web: the browser's own file input (expo-image-picker web): `accept="image/*"`, `multiple`
 *    for the gallery, `capture="environment"` for the camera so phones open the back camera.
 * Each photo is downscaled to ≤1080 px and kept as a JPEG data URI: it survives reloads (web
 * `blob:` URIs don't) and stays ~100 kB.
 */

const t = (fr: string) => translate(useStore.getState().settings.language ?? 'fr', fr);

function denied(kind: 'camera' | 'library') {
  const title = kind === 'camera' ? t('Appareil photo non autorisé') : t('Photos non autorisées');
  const body =
    kind === 'camera'
      ? t('Autorisez l’appareil photo pour Sea Cave dans les réglages du téléphone, puis réessayez.')
      : t('Autorisez l’accès aux photos pour Sea Cave dans les réglages du téléphone, puis réessayez.');
  Alert.alert(title, body, [
    { text: t('Plus tard'), style: 'cancel' },
    { text: t('Réglages'), onPress: () => Linking.openSettings().catch(() => {}) },
  ]);
}

async function shrink(assets: ImagePicker.ImagePickerAsset[]): Promise<string[]> {
  const out: string[] = [];
  for (const a of assets) {
    try {
      const ctx = ImageManipulator.manipulate(a.uri);
      if ((a.width || 0) > 1080) ctx.resize({ width: 1080 });
      const img = await ctx.renderAsync();
      const saved = await img.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
      out.push(saved.base64 ? `data:image/jpeg;base64,${saved.base64}` : saved.uri);
    } catch {
      out.push(a.uri);
    }
  }
  return out;
}

/** Pick one or several photos from the library (system picker / browser file input). */
export async function pickPhotos(max = 10): Promise<string[]> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      denied('library');
      return [];
    }
  }
  try {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: max > 1,
      selectionLimit: max,
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.length) return [];
    return shrink(res.assets.slice(0, max));
  } catch {
    return [];
  }
}

/** Take one photo with the camera (system camera app / browser camera capture). */
export async function takePhoto(): Promise<string[]> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      denied('camera');
      return [];
    }
  }
  try {
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.85,
      cameraType: ImagePicker.CameraType.back,
    });
    if (res.canceled || !res.assets?.length) return [];
    return shrink(res.assets.slice(0, 1));
  } catch {
    return [];
  }
}

export type PhotoSource = 'camera' | 'library';

/** One entry point for « Prendre une photo » / « Choisir dans la galerie ». */
export const getPhotos = (source: PhotoSource, max = 10) => (source === 'camera' ? takePhoto() : pickPhotos(max));
