/**
 * 'react-native' as seen by the app's own code (Metro redirects `import … from 'react-native'`
 * inside src/ here — see metro.config.js). Everything is the real react-native, except
 * `Pressable`, which carries the platform-wide press animation (src/lib/press-fx.tsx).
 */
export * from 'react-native';
export { Pressable } from './press-fx';
