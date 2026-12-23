import type { PropsWithChildren } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { colors } from '@/theme';

/** Native root: gesture-handler root (needed for native gestures). */
export function RootView({ children }: PropsWithChildren) {
  return <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>{children}</GestureHandlerRootView>;
}
