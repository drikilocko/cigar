import { useRef } from 'react';
import { Animated, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Icon } from '@/components/icons';
import { tap } from '@/components/ui/primitives';
import { useStore } from '@/store';
import { colors } from '@/theme';

/**
 * Heart toggle for a catalog cigar. Default: pinned TOP-LEFT of a card
 * (top-right is reserved for the stock badge). Pass corner={false} inline.
 * Stops propagation so tapping it never opens the card underneath.
 */
export function FavButton({
  catalogId,
  corner = true,
  size = 34,
  style,
}: {
  catalogId?: string;
  corner?: boolean;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const fav = useStore((s) => !!catalogId && s.lists.favorites.includes(catalogId));
  const toggle = useStore((s) => s.toggleList);
  const scale = useRef(new Animated.Value(1)).current;
  if (!catalogId) return null;

  const onPress = (e: { stopPropagation?: () => void; preventDefault?: () => void }) => {
    e?.stopPropagation?.();
    e?.preventDefault?.();
    tap();
    toggle('favorites', catalogId);
    scale.setValue(0.7);
    Animated.spring(scale, { toValue: 1, friction: 3, tension: 180, useNativeDriver: true }).start();
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: fav }}
      accessibilityLabel={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        { width: size, height: size, borderRadius: size / 2 },
        corner && styles.corner,
        fav && styles.on,
        pressed && { opacity: 0.8 },
        style,
      ]}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <Icon name="heart" size={Math.round(size * 0.5)} color={fav ? colors.ember : colors.text} active={fav} fillOpacity={fav ? 1 : 0} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
    backgroundColor: 'rgba(15,11,8,0.42)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(246,236,223,0.10)',
  },
  corner: { position: 'absolute', top: 8, left: 8, zIndex: 3 },
  on: { backgroundColor: 'rgba(233,120,74,0.18)', borderColor: 'rgba(233,120,74,0.55)' },
});
