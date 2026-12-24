import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/**
 * Pick one or several photos from the library. Each is downscaled to ≤1080 px and kept as a
 * JPEG data URI: it survives reloads (web `blob:` URIs don't) and stays ~100 kB.
 */
export async function pickPhotos(max = 10): Promise<string[]> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return [];
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: true,
    selectionLimit: max,
    quality: 0.85,
  });
  if (res.canceled || !res.assets?.length) return [];
  const out: string[] = [];
  for (const a of res.assets.slice(0, max)) {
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
