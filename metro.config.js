// Learn more: https://docs.expo.dev/guides/customizing-metro
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Perf: app code imports `{ Ionicons } from '@expo/vector-icons'`, whose index pulls
// the glyph maps of every icon family (~600 KB). Redirect it to a shim that only
// exports Ionicons. Only applies to imports from our own src/ folder.
const srcDir = path.join(__dirname, 'src') + path.sep;
const iconsShim = path.join(__dirname, 'src', 'lib', 'vector-icons.ts');
// Platform-wide press animation: app code's `Pressable` from 'react-native' becomes the
// animated one (src/lib/press-fx.tsx). The two shim files themselves get the real module.
const rnShim = path.join(__dirname, 'src', 'lib', 'rn.ts');
const pressFx = path.join(__dirname, 'src', 'lib', 'press-fx.tsx');
// i18n: `Text` / `TextInput` / `Alert` translate French UI text (src/i18n/auto-text.tsx).
const autoText = path.join(__dirname, 'src', 'i18n', 'auto-text.tsx');
const upstream = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@expo/vector-icons' && context.originModulePath.startsWith(srcDir)) {
    return { type: 'sourceFile', filePath: iconsShim };
  }
  // i18n on web: babel-preset-expo rewrites `import { Text } from 'react-native'` into
  // `react-native-web/dist/exports/Text`, which never reaches the rn.ts redirect below
  // (Pressable included: press animation + translated aria-label; press-fx gets the real one).
  const rnw = /^react-native-web\/dist\/exports\/(Text|TextInput|Alert|Pressable)$/.exec(moduleName);
  if (rnw && context.originModulePath.startsWith(srcDir) && context.originModulePath !== autoText && context.originModulePath !== pressFx) {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'src', 'i18n', 'web', `${rnw[1]}.ts`) };
  }
  if (
    moduleName === 'react-native' &&
    context.originModulePath.startsWith(srcDir) &&
    context.originModulePath !== rnShim &&
    context.originModulePath !== pressFx &&
    context.originModulePath !== autoText
  ) {
    return { type: 'sourceFile', filePath: rnShim };
  }
  return upstream ? upstream(context, moduleName, platform) : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
