/**
 * 'react-native' as seen by the app's own code (Metro redirects `import … from 'react-native'`
 * inside src/ here — see metro.config.js). Everything is the real react-native, except:
 * - `Pressable`, which carries the platform-wide press animation (src/lib/press-fx.tsx);
 * - `Text`, `TextInput`, `Alert` (and Pressable's accessibility label), which translate French UI
 *   text when the language is English (src/i18n/auto-text.tsx).
 */
import { withTranslatedLabel } from '../i18n/auto-text';
import { Pressable as FxPressable } from './press-fx';

export * from 'react-native';
export { Alert, Text, TextInput } from '../i18n/auto-text';
export const Pressable = withTranslatedLabel(FxPressable);
