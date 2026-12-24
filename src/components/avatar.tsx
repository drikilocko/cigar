import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { useStore } from '@/store';
import { colors, fonts } from '@/theme';

/** Round profile photo (or the first letter of the name, or a person glyph), brass rim. */
export function Avatar({ size = 46 }: { size?: number }) {
  const uri = useStore((s) => s.settings.avatarUri);
  const name = useStore((s) => s.settings.userName);
  const r = size / 2;
  return (
    <View style={[styles.ring, { width: size, height: size, borderRadius: r }]}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size - 4, height: size - 4, borderRadius: r - 2 }} contentFit="cover" />
      ) : name ? (
        <Text style={[styles.letter, { fontSize: size * 0.42 }]}>{name.slice(0, 1).toUpperCase()}</Text>
      ) : (
        <Icon name="user" size={size * 0.46} color={colors.gold} fillOpacity={0.2} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
    borderCurve: 'continuous',
    backgroundColor: colors.surfaceHigh,
    borderWidth: 1.5,
    borderColor: 'rgba(230,186,108,0.45)',
    overflow: 'hidden',
  },
  letter: { fontFamily: fonts.display, color: colors.gold },
});
