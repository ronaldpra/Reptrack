import { Image } from 'expo-image';
import { Dumbbell } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { resolveAppImage } from '@/services/images';
import { colors, radius } from '@/theme';

/** Exercise image, or a neutral placeholder: built-ins ship without images. */
export function ExerciseThumb({ imageUri, size = 48 }: { imageUri: string | null; size?: number }) {
  const box = { width: size, height: size };
  if (imageUri) {
    return (
      <Image
        source={{ uri: resolveAppImage(imageUri) }}
        style={[styles.base, box]}
        contentFit="cover"
        transition={150}
        accessibilityIgnoresInvertColors
      />
    );
  }
  return (
    <View style={[styles.base, styles.placeholder, box]}>
      <Dumbbell size={Math.round(size * 0.42)} color={colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.md, backgroundColor: colors.surface3 },
  placeholder: { alignItems: 'center', justifyContent: 'center' },
});
