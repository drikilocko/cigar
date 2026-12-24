/**
 * « Modifier les photos » — glass action sheet for a detail page gallery (CRUD).
 * Opened from the hero's photo button or a long-press on the photo.
 *
 *   thumbnails (tap = select, ＋ = add) · Agrandir · Définir comme principale ·
 *   Remplacer [Appareil | Galerie] · Supprimer (user photo) / Masquer (licensed photo) ·
 *   Ajouter [Prendre une photo | Choisir dans la galerie] · Afficher les photos masquées.
 * Every action is at most 2 taps from the hero. Pickers are the platform's own
 * (lib/photos): they are opened right inside the tap (browsers need the user gesture).
 */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState, type ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tap } from '@/components/ui';
import { Glass } from '@/components/ui/glass';
import { MotionModal } from '@/components/ui/motion-modal';
import { Stagger } from '@/components/ui/stagger';
import { useT } from '@/i18n';
import { useIsDesktop } from '@/lib/layout';
import { MAX_USER_PHOTOS, type PhotoGallery } from '@/lib/photo-gallery';
import { getPhotos, type PhotoSource } from '@/lib/photos';
import { colors, fonts, radius, spacing } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

export function PhotoSheet({
  gallery,
  visible,
  index,
  onClose,
  onSelect,
  onEnlarge,
  onRemoved,
}: {
  gallery: PhotoGallery;
  visible: boolean;
  /** Photo selected when the sheet opens (the one shown in the hero). */
  index: number;
  onClose: () => void;
  /** Selection changed (the hero pages to it). */
  onSelect: (i: number) => void;
  onEnlarge: (i: number) => void;
  /** A photo was deleted / hidden: show the « Annuler » toast. */
  onRemoved: (label: string, undo: () => void) => void;
}) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const desktop = useIsDesktop();
  const { width: winW } = useWindowDimensions();
  const { images } = gallery;
  const remaining = Math.max(0, MAX_USER_PHOTOS - gallery.userPhotoCount);
  const [sel, setSel] = useState(index);
  useEffect(() => {
    if (visible) setSel(index);
  }, [visible, index]);
  const i = Math.min(sel, Math.max(0, images.length - 1));
  const cur = images[i];
  const select = (n: number) => {
    setSel(n);
    onSelect(n);
  };

  const add = (src: PhotoSource, close: () => void) => {
    if (remaining === 0) return;
    tap();
    const p = getPhotos(src, remaining);
    close();
    void p.then((uris) => gallery.add(uris.slice(0, remaining)));
  };
  const replace = (src: PhotoSource, close: () => void) => {
    if (!cur) return;
    tap();
    const key = cur.key;
    const p = getPhotos(src, 1);
    close();
    void p.then(([uri]) => uri && gallery.replace(key, uri));
  };

  return (
    <MotionModal visible={visible} onClose={onClose} centered={desktop}>
      {(close) => (
        <View
          style={[
            styles.sheet,
            desktop ? styles.dialog : { paddingBottom: insets.bottom + spacing.lg },
            desktop && { maxWidth: Math.min(460, winW - 48) },
          ]}
          accessibilityViewIsModal>
          <Glass radius={radius.xl} strong />
          <View style={styles.inner}>
            <Stagger>
              {!desktop && <View key="grab" style={styles.grab} />}
              <View key="head" style={styles.head}>
                <Text style={styles.title}>{t('Photos')}</Text>
                <Text style={styles.count}>{images.length ? `${i + 1} / ${images.length}` : ''}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={t('Fermer')} onPress={close} hitSlop={10} style={styles.x}>
                  <Ionicons name="close" size={20} color={colors.textMuted} />
                </Pressable>
              </View>

              {images.length > 0 && (
                <ScrollView key="strip" horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
                  {images.map((im, n) => (
                    <Pressable
                      key={im.key}
                      accessibilityRole="button"
                      accessibilityLabel={n === 0 ? t('Photo principale') : t('Photo {n} sur {total}', { n: n + 1, total: images.length })}
                      accessibilityState={{ selected: n === i }}
                      onPress={() => select(n)}
                      onLongPress={() => {
                        close();
                        onEnlarge(n);
                      }}
                      style={[styles.thumb, n === i && styles.thumbOn]}>
                      <Image source={im.src} style={StyleSheet.absoluteFill} contentFit="cover" />
                      {n === 0 && (
                        <View style={styles.mainTag}>
                          <Ionicons name="star" size={9} color={colors.onGold} />
                        </View>
                      )}
                    </Pressable>
                  ))}
                </ScrollView>
              )}

              {cur && (
                <Text key="what" style={styles.note} numberOfLines={3}>
                  {cur.licensed
                    ? t('Photo sous licence ({author}) : elle ne se modifie pas, vous pouvez la masquer ou la remplacer par la vôtre.', { author: cur.credit?.author ?? '' })
                    : i === 0
                      ? t('Votre photo principale')
                      : t('Votre photo')}
                </Text>
              )}

              {cur && (
                <View key="actions" style={styles.group}>
                  <Action
                    icon="expand-outline"
                    label={t('Agrandir')}
                    onPress={() => {
                      close();
                      onEnlarge(i);
                    }}
                  />
                  {i > 0 && (
                    <Action
                      icon="star-outline"
                      label={t('Définir comme principale')}
                      onPress={() => {
                        tap();
                        gallery.makeMain(cur.key);
                        select(0);
                      }}
                    />
                  )}
                  {(cur.mine || remaining > 0) && <View style={styles.row}>
                    <Ionicons name="swap-horizontal" size={19} color={colors.gold} />
                    <Text style={styles.rowLabel} numberOfLines={1}>
                      {cur.licensed ? t('Remplacer par la mienne') : t('Remplacer')}
                    </Text>
                    <MiniBtn icon="camera-outline" label={t('Prendre une photo')} onPress={() => replace('camera', close)} />
                    <MiniBtn icon="images-outline" label={t('Choisir dans la galerie')} onPress={() => replace('library', close)} />
                  </View>}
                  <Action
                    icon={cur.licensed ? 'eye-off-outline' : 'trash-outline'}
                    label={cur.licensed ? t('Masquer cette photo') : t('Supprimer cette photo')}
                    danger={!cur.licensed}
                    last
                    onPress={() => {
                      tap();
                      const undo = gallery.remove(cur.key);
                      onRemoved(cur.licensed ? t('Photo masquée') : t('Photo supprimée'), undo);
                      close();
                    }}
                  />
                </View>
              )}

              {remaining > 0 ? (
                <View key="add" style={styles.addRow}>
                  <AddBtn icon="camera-outline" label={t('Prendre une photo')} onPress={() => add('camera', close)} />
                  <AddBtn icon="images-outline" label={t('Choisir dans la galerie')} onPress={() => add('library', close)} />
                </View>
              ) : (
                <Text key="limit" style={styles.note}>{t('Maximum de {n} photos personnelles', { n: MAX_USER_PHOTOS })}</Text>
              )}

              {gallery.hiddenCount > 0 && (
                <Pressable
                  key="unhide"
                  accessibilityRole="button"
                  onPress={() => {
                    tap();
                    gallery.showHidden();
                  }}
                  style={({ pressed }) => [styles.unhide, pressed && { opacity: 0.7 }]}>
                  <Ionicons name="eye-outline" size={16} color={colors.gold} />
                  <Text style={styles.unhideText}>{t('Afficher les photos masquées ({n})', { n: gallery.hiddenCount })}</Text>
                </Pressable>
              )}
            </Stagger>
          </View>
        </View>
      )}
    </MotionModal>
  );
}

function Action({ icon, label, onPress, danger, last }: { icon: IconName; label: string; onPress: () => void; danger?: boolean; last?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, last && { borderBottomWidth: 0 }, pressed && styles.pressed]}>
      <Ionicons name={icon} size={19} color={danger ? colors.danger : colors.gold} />
      <Text style={[styles.rowLabel, danger && { color: colors.danger }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function MiniBtn({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [styles.mini, pressed && styles.pressed]}>
      <Ionicons name={icon} size={18} color={colors.text} />
    </Pressable>
  );
}

function AddBtn({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}>
      <Ionicons name={icon} size={20} color={colors.onGold} />
      <Text style={styles.addText} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  dialog: { top: '50%', bottom: undefined, left: 0, right: 0, marginHorizontal: 'auto', transform: [{ translateY: '-50%' }], borderRadius: radius.xl, width: '100%', paddingBottom: spacing.lg },
  inner: { position: 'relative', zIndex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(246,236,223,0.25)', marginBottom: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xs },
  title: { flex: 1, fontFamily: fonts.display, fontSize: 20, color: colors.text, letterSpacing: -0.4 },
  count: { fontFamily: fonts.semibold, fontSize: 12, color: colors.textMuted, letterSpacing: 1 },
  x: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(246,236,223,0.08)' },
  strip: { gap: 8, paddingVertical: 2 },
  thumb: { width: 64, height: 64, borderRadius: 12, borderCurve: 'continuous', overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', opacity: 0.6 },
  thumbOn: { borderColor: colors.gold, opacity: 1 },
  mainTag: { position: 'absolute', top: 4, left: 4, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  note: { fontFamily: fonts.body, fontSize: 11.5, lineHeight: 16, color: colors.textMuted },
  group: { borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: 'rgba(246,236,223,0.05)', paddingHorizontal: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 50,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(246,236,223,0.1)',
  },
  rowLabel: { flex: 1, minWidth: 0, fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  pressed: { opacity: 0.65 },
  mini: { width: 40, height: 36, borderRadius: 12, borderCurve: 'continuous', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(246,236,223,0.09)' },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  addBtn: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    backgroundColor: colors.gold,
  },
  addText: { flexShrink: 1, fontFamily: fonts.semibold, fontSize: 12.5, color: colors.onGold, textAlign: 'center' },
  unhide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: spacing.sm },
  unhideText: { fontFamily: fonts.semibold, fontSize: 12.5, color: colors.gold },
});
