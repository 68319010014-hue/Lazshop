import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';

export const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400&q=70';

/**
 * Optimize Unsplash image URLs to w=400&q=70 for faster mobile loading.
 * @param {string} url
 * @returns {string}
 */
function optimizeImageUrl(url) {
  const clean = (url || '').trim();
  if (!clean) return '';
  if (!clean.includes('images.unsplash.com')) return clean;

  const base = clean.split('?')[0];
  return `${base}?w=400&q=70&auto=format&fit=crop`;
}

/**
 * SafeImage displays an image with a loading spinner (max 3s timeout)
 * and automatic fallback if the URL is empty or fails to load.
 */
export default function SafeImage({
  source,
  style,
  resizeMode = 'cover',
  fallbackUri = FALLBACK_IMAGE,
}) {
  const rawUri = typeof source === 'string' ? source : source?.uri || '';
  const optimizedUri = optimizeImageUrl(rawUri);
  const optimizedFallback = optimizeImageUrl(fallbackUri) || FALLBACK_IMAGE;

  const [failedUri, setFailedUri] = useState(null);
  const [loadedUri, setLoadedUri] = useState(null);

  const activeUri =
    optimizedUri && failedUri !== optimizedUri
      ? optimizedUri
      : optimizedFallback;
  const isLoading = loadedUri !== activeUri;

  // Cap loading spinner at 3 seconds max
  useEffect(() => {
    if (!isLoading) return;
    const timer = setTimeout(() => {
      setLoadedUri(activeUri);
    }, 3000);

    return () => clearTimeout(timer);
  }, [activeUri, isLoading]);

  const handleError = () => {
    if (activeUri !== optimizedFallback) {
      setFailedUri(optimizedUri);
    } else {
      setLoadedUri(activeUri);
    }
  };

  return (
    <View style={[styles.container, style]}>
      <Image
        source={{ uri: activeUri }}
        style={[StyleSheet.absoluteFillObject, styles.image]}
        resizeMode={resizeMode}
        onLoadEnd={() => setLoadedUri(activeUri)}
        onError={handleError}
      />
      {isLoading ? (
        <View style={styles.loaderOverlay}>
          <ActivityIndicator size="small" color="#F57224" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#F3F4F6',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  loaderOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(243, 244, 246, 0.6)',
  },
});
