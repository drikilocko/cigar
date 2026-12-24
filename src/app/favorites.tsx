import { router, useLocalSearchParams } from 'expo-router';
import { ScanShortcut } from '@/components/scan/scan-shortcut';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CatalogGrid } from '@/components/discover/browser';
import { Icon } from '@/components/icons';
import { Screen, T, TopBar, tap } from '@/components/ui';
import { CATALOG } from '@/data/catalog';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { ListKind } from '@/types';

const TABS: { key: ListKind; label: string; empty: string }[] = [
  { key: 'favorites', label: 'Favoris', empty: 'Touchez ♥ sur un cigare.' },
  { key: 'wishlist', label: 'Envies', empty: 'Ajoutez-en depuis une fiche cigare.' },
];

/** Favorites + wishlist in one place, one tap from the sidebar / home / discover. */
export default function FavoritesScreen() {
  const lists = useStore((s) => s.lists);
  const currency = useStore((s) => s.settings.currency);
  const toggleList = useStore((s) => s.toggleList);
  // The tab lives in the URL: links (?tab=wishlist), reload and Back all land on the right list.
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab: ListKind = params.tab === 'wishlist' ? 'wishlist' : 'favorites';
  const setTab = (t: ListKind) => router.setParams({ tab: t });

  const cigars = useMemo(() => {
    const ids = lists[tab];
    // Most recently added first.
    return [...ids].reverse().map((id) => CATALOG.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c);
  }, [lists, tab]);

  const current = TABS.find((t) => t.key === tab)!;

  return (
    <Screen header={<TopBar title="Mes favoris" right={<ScanShortcut size={22} />} onBack={() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/cigares', params: { view: 'explore' } }))} />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.seg}>
        {TABS.map((t) => {
          const on = t.key === tab;
          return (
            <Pressable
              key={t.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              onPress={() => {
                tap();
                setTab(t.key);
              }}
              style={[styles.segBtn, on && styles.segOn]}>
              <Icon name={t.key === 'favorites' ? 'heart' : 'gift'} size={16} color={on ? colors.onGold : colors.textMuted} active={on} />
              <Text style={[styles.segTxt, on && { color: colors.onGold }]} numberOfLines={1}>
                {t.label} · {lists[t.key].length}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {cigars.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Icon name="heart" size={30} color={colors.ember} />
          </View>
          <T variant="h3" style={{ textAlign: 'center' }}>
            Rien pour l’instant
          </T>
          <T variant="small" style={{ color: colors.textMuted, textAlign: 'center' }}>
            {current.empty}
          </T>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate({ pathname: '/cigares', params: { view: 'explore' } })}
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}>
            <Icon name="compass" size={18} color={colors.onGold} />
            <Text style={styles.ctaTxt}>Parcourir le catalogue</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ marginTop: spacing.xl }}>
          <CatalogGrid
            cigars={cigars}
            currency={currency}
            action={
              tab === 'wishlist'
                ? (c) => (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Retirer ${c.brand} ${c.line} de la liste d’envies`}
                      hitSlop={6}
                      onPress={(e) => {
                        e.stopPropagation?.();
                        e.preventDefault?.();
                        tap();
                        toggleList('wishlist', c.id);
                      }}
                      style={({ pressed }) => [styles.rm, pressed && { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
                      <Icon name="trash" size={16} color={colors.text} />
                    </Pressable>
                  )
                : undefined
            }
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  seg: { gap: spacing.sm, paddingVertical: 2, marginTop: spacing.sm },
  segBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  segOn: { backgroundColor: colors.gold, borderColor: colors.gold },
  segTxt: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textMuted },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.emberSoft, marginBottom: spacing.sm },
  cta: {
    marginTop: spacing.md,
    height: 48,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill, borderCurve: 'continuous',
    backgroundColor: colors.gold,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ctaTxt: { fontFamily: fonts.bold, fontSize: 14, color: colors.onGold },
  rm: { width: 36, height: 36, borderRadius: 18, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center' },
});
