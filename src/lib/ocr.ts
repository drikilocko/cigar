/**
 * On-device text reading (free, offline): Google ML Kit on Android, Apple Vision on iOS.
 * Needs a development build: in Expo Go the native module is missing and this returns [].
 */
export async function readText(uri: string): Promise<string[]> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('expo-text-extractor') as typeof import('expo-text-extractor');
    if (!mod.isSupported) return [];
    return await mod.extractTextFromImage(uri);
  } catch {
    return [];
  }
}
