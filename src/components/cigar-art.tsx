import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { WrapperShade } from '@/types';

import { CigarArt } from './cigar-art-svg';

export { CigarArt };

/** Photo if available, otherwise a gradient tile with the cigar art. */
export const CigarThumb = memo(function CigarThumb({
  shade,
  photoUri,
  height = 120,
  style,
}: {
  shade: WrapperShade;
  photoUri?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.thumb, { height }, style]}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <View style={styles.center}>
          <CigarArt shade={shade} width={Math.min(200, height * 1.5)} />
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  thumb: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#241E19',
    borderRadius: 14, borderCurve: 'continuous',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-12deg' }] },
});
