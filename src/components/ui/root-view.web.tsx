import { useState, type PropsWithChildren } from 'react';
import { View } from 'react-native';

import { colors } from '@/theme';

import { PcShell, shouldUsePcShell } from './pc-shell.web';

/**
 * Web root: a plain View. Importing react-native-gesture-handler here pulled
 * ~870 KB (gesture-handler + reanimated) into the first-load bundle for nothing.
 *
 * On a desktop browser the app is shown inside an iPhone frame ("mode PC"): the
 * outer page renders only the device, and the real app runs in its iframe.
 */
export function RootView({ children }: PropsWithChildren) {
  const [pc] = useState(shouldUsePcShell);
  if (pc) return <PcShell />;
  return <View style={{ flex: 1, backgroundColor: colors.bg }}>{children}</View>;
}
