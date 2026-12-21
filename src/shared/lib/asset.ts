import type { ImageSourcePropType } from 'react-native';

/**
 * Metro returns a URL string for static assets on web and a numeric asset id
 * on native. React Native's `Image` only accepts the source object form for
 * URLs, so normalise both shapes here.
 */
export function imageSource(asset: string | number): ImageSourcePropType {
  return typeof asset === 'string' ? { uri: asset } : asset;
}
