import React, { useEffect, useState } from 'react';
import { Pressable, Text, View, Platform } from 'react-native';
import { C, applyTheme, getThemeId, subscribeTheme, shadow } from '../lib/theme';

/**
 * The «🎨 الثيم» button from his theme pack: it only appears on a preview deployment (a *.vercel.app address),
 * never on otlobabis.com, so the real site keeps the original look until he says otherwise.
 */
export const isThemePreview = () =>
  Platform.OS === 'web' && typeof window !== 'undefined' && typeof (window as any).location !== 'undefined' && /\.vercel\.app$/.test((window as any).location.hostname);

export function useThemeTick() {
  const [v, setV] = useState(0);
  useEffect(() => subscribeTheme(() => setV((x) => x + 1)), []);
  return v;
}

export function ThemeToggle() {
  useThemeTick();
  if (!isThemePreview()) return null;
  const maro = getThemeId() === 'maro';
  return (
    <Pressable
      onPress={() => applyTheme(maro ? 'default' : 'maro')}
      style={{
        position: 'absolute', left: 14, bottom: 96, zIndex: 9999,
        flexDirection: 'row', alignItems: 'center', gap: 6,
        backgroundColor: maro ? C.dark : '#fff',
        borderWidth: 2, borderColor: C.gold, borderRadius: 999,
        paddingHorizontal: 14, paddingVertical: 9, ...shadow,
      }}
    >
      <Text style={{ fontSize: 13, fontWeight: '800', color: maro ? '#fff' : C.dark }}>
        🎨 الثيم: {maro ? 'مارو' : 'الأصلي'}
      </Text>
    </Pressable>
  );
}
