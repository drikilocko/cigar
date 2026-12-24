import { Image } from 'expo-image';
import { memo } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { DEFAULT_CIGAR_IMAGE } from '@/data/default-cigar-image';
import type { WrapperShade } from '@/types';
import { CigarArt } from './cigar-art-svg';

export { CigarArt };

/** A personal photo when available, otherwise the shared default product photo. */
export const CigarThumb = memo(function CigarThumb({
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
      <Image
        source={photoUri ? { uri: photoUri } : DEFAULT_CIGAR_IMAGE}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={150}
      />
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
});
