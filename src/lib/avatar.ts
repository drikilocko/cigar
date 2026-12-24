import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

/**
 * Pick a square profile photo and shrink it to a 256 px JPEG data URI, so it survives
 * reloads (web `blob:` URIs don't) and stays tiny in the persisted store (~15 kB).
 */
export async function pickAvatar(): Promise<string | undefined> {
  if (Platform.OS !== 'web') {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return undefined;
  }
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
  if (res.canceled || !res.assets?.length) return undefined;
  const a = res.assets[0];
  try {
    const ctx = ImageManipulator.manipulate(a.uri);
    const side = Math.min(a.width || 256, a.height || 256);
    if (a.width && a.height && a.width !== a.height)
      ctx.crop({ originX: (a.width - side) / 2, originY: (a.height - side) / 2, width: side, height: side });
    ctx.resize({ width: 256, height: 256 });
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ compress: 0.72, format: SaveFormat.JPEG, base64: true });
    return out.base64 ? `data:image/jpeg;base64,${out.base64}` : out.uri;
  } catch {
    return a.uri;
  }
}
