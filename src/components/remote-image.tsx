import { Image } from 'expo-image';
import type { StyleProp, ImageStyle } from 'react-native';
import { View } from 'react-native';

import { useSignedUrl, type Bucket } from '@/lib/media';
import { radius, useTheme } from '@/theme';

import { Skeleton } from './ui';

/** Image privée : URL signée temporaire, cache disque indexé par le chemin (stable). */
export function RemoteImage({
  bucket,
  path,
  style,
  aspectRatio,
  blur,
}: {
  bucket: Bucket;
  path: string;
  style?: StyleProp<ImageStyle>;
  aspectRatio?: number;
  blur?: boolean;
}) {
  const { c } = useTheme();
  const { data: uri, isError } = useSignedUrl(bucket, path);
  if (!uri) {
    return (
      <View style={[{ aspectRatio, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.surfaceMuted }, style]}>
        {isError ? null : <Skeleton height={1000} style={{ borderRadius: 0 }} />}
      </View>
    );
  }
  return (
    <Image
      source={{ uri, cacheKey: path }}
      cachePolicy="disk"
      transition={250}
      contentFit="cover"
      blurRadius={blur ? 40 : 0}
      style={[{ aspectRatio, borderRadius: radius.lg, backgroundColor: c.surfaceMuted }, style]}
      accessibilityIgnoresInvertColors
    />
  );
}
