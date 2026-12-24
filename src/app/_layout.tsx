import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/i18n'; // mirrors settings.language into the UI translation layer
import { useSwipeBack } from '@/lib/swipe-back';
import { usePageTransitions } from '@/lib/page-transition';
import { MoveUndoToast } from '@/components/cellar/consume-sheet';
import { StockInHost } from '@/components/cellar/stock-in-sheet';
import { StockToast } from '@/components/stock-toast';
import { RootView } from '@/components/ui/root-view';
import { registerServiceWorker } from '@/lib/pwa';
import { useStore } from '@/store';
import { colors } from '@/theme';
import { useAppFonts } from '@/theme/use-app-fonts';

SplashScreen.preventAutoHideAsync().catch(() => {});

const navTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, primary: colors.gold, text: colors.text, border: colors.border },
};

const isWeb = Platform.OS === 'web';
// Web: no stack transitions — screens swap instantly (feels native-fast in a browser/PWA).
// Native: keep the platform slide / sheet animations.
const push = isWeb ? 'none' : 'slide_from_right';
const sheet = isWeb ? 'none' : 'slide_from_bottom';
const fade = isWeb ? 'none' : 'fade';

export default function RootLayout() {
  const fontsLoaded = useAppFonts(); // always true on web (font-display: swap)
  const hydrated = useStore((s) => s.hydrated);
  const ready = fontsLoaded && hydrated;

  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync().catch(() => {});
    // Web: fade the HTML preloader out once the first real frame is painted.
    if (typeof document !== 'undefined') {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const boot = document.getElementById('boot');
          if (!boot) return;
          boot.classList.add('gone');
          setTimeout(() => boot.remove(), 600);
        }),
      );
    }
    // After first paint (web only, no-op on native). All screens ship in the main bundle
    // (app.json: expo-router asyncRoutes=false) so no tap ever waits on a chunk download.
    registerServiceWorker();
  }, [ready]);

  useSwipeBack(); // web / PWA: swipe right → back
  usePageTransitions(); // web: directional push slide on every navigation (View Transitions)

  if (!ready) return null;

  return (
    <RootView>
      <SafeAreaProvider>
        <ThemeProvider value={navTheme}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              animation: push,
              // Swipe right to go back, from anywhere on the page (iOS); Android uses its system back gesture.
              gestureEnabled: true,
              fullScreenGestureEnabled: true,
            }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ animation: fade, gestureEnabled: false }} />
            <Stack.Screen name="add" options={{ presentation: 'transparentModal', animation: fade }} />
            <Stack.Screen name="item/new" options={{ presentation: 'modal', animation: sheet }} />
            <Stack.Screen name="humidor/new" options={{ presentation: 'modal', animation: sheet }} />
            <Stack.Screen name="log/new" options={{ presentation: 'modal', animation: sheet }} />
          </Stack>
          {/* Global stock-alert toast (crossing into low / sold out). */}
          <StockToast />
          {/* 5 s "Annuler" after a stock exit (− → sheet → Confirmer). */}
          <MoveUndoToast />
          {/* « + » on any card: stock-in sheet (quantity → reason → details → recap). */}
          <StockInHost />
        </ThemeProvider>
      </SafeAreaProvider>
    </RootView>
  );
}
