import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CatalogRow } from '@/components/discover';
import { FavButton } from '@/components/fav-button';
import { Icon } from '@/components/icons';
import { Screen, T, TopBar, tap } from '@/components/ui';
import { CATALOG } from '@/data/catalog';
import { money } from '@/lib/format';
import { useStore } from '@/store';
import { colors, fonts, radius, spacing } from '@/theme';
import type { ListKind } from '@/types';

const TABS: { key: ListKind; label: string; empty: string }[] = [
  { key: 'favorites', label: 'Favoris', empty: 'Touchez le cœur sur n’importe quel cigare pour le retrouver ici.' },
  { key: 'wishlist', label: 'Envies', empty: 'Ajoutez les cigares à essayer depuis leur fiche (« Liste d’envies »).' },
];

/** Favorites + wishlist in one place, one tap from the sidebar / home / discover. */
export default function FavoritesScreen() {
  const lists = useStore((s) => s.lists);
  const currency = useStore((s) => s.settings.currency);
  const toggleList = useStore((s) => s.toggleList);
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<ListKind>(params.tab === 'wishlist' ? 'wishlist' : 'favorites');

  const cigars = useMemo(() => {
    const ids = lists[tab];
    // Most recently added first.
    return [...ids].reverse().map((id) => CATALOG.find((c) => c.id === id)).filter((c): c is NonNullable<typeof c> => !!c);
  }, [lists, tab]);

  const current = TABS.find((t) => t.key === tab)!;

  return (
    <Screen header={<TopBar title="Mes favoris" onBack={() => (router.canGoBack() ? router.back() : router.replace('/discover'))} />}>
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
              <Icon name={t.key === 'favorites' ? 'heart' : 'star'} size={16} color={on ? colors.onGold : colors.textMuted} active={on} />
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
            onPress={() => router.navigate('/discover')}
            style={({ pressed }) => [styles.cta, pressed && { opacity: 0.85 }]}>
            <Icon name="compass" size={18} color={colors.onGold} />
            <Text style={styles.ctaTxt}>Parcourir le catalogue</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
          {cigars.map((c) => (
            <CatalogRow
              key={c.id}
              cigar={c}
              currency={currency}
              right={
                <View style={{ alignItems: 'flex-end', gap: 6, flexShrink: 0 }}>
                  {tab === 'favorites' ? (
                    <FavButton catalogId={c.id} corner={false} size={36} />
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Retirer de la liste d’envies"
                      hitSlop={8}
                      onPress={() => {
                        tap();
                        toggleList('wishlist', c.id);
                      }}
                      style={styles.rm}>
                      <Icon name="trash" size={16} color={colors.textMuted} />
                    </Pressable>
                  )}
                  <Text style={styles.price}>{money(c.priceSingle, currency)}</Text>
                </View>
              }
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  seg: { gap: spacing.sm, paddingVertical: 2 },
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
  segTxt: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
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
  ctaTxt: { fontFamily: fonts.bold, fontSize: 15, color: colors.onGold },
  rm: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceHigh },
  price: { fontFamily: fonts.bold, fontSize: 14, color: colors.gold },
});
