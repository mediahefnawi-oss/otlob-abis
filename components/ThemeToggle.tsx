import React, { useEffect, useState } from 'react';
import { Pressable, Text, View, Platform } from 'react-native';
import { C, applyTheme, getThemeId, subscribeTheme, shadow, isThemePreview } from '../lib/theme';

/**
 * The «🎨 الثيم» button from his theme pack: it only appears on a preview build (a *.vercel.app address or the
 * preview deployment's env flag), never on otlobabis.com, so the real site keeps the original look until he says otherwise.
 */
export { isThemePreview };

export function useThemeTick() {
  const [v, setV] = useState(0);
  useEffect(() => subscribeTheme(() => setV((x) => x + 1)), []);
  return v;
}

export function ThemeToggle() {
  useThemeTick();
  if (!isThemePreview()) return null;
  const maro = getThemeId() === 'maro';
  const flip = () => {
    const next = maro ? 'default' : 'maro';
    try { (globalThis as any).localStorage?.setItem('ab_theme_choice', next); } catch {}
    applyTheme(next);
  };
  // a wide bar in the middle, just above the tab bar: easy to hit on any phone, and it never hides behind the tabs
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 104, alignItems: 'center', zIndex: 99999 }}>
      <Pressable onPress={flip} hitSlop={12} style={{
        flexDirection: 'row', alignItems: 'center', gap: 8,
        backgroundColor: maro ? '#FFC400' : C.dark,
        borderWidth: 2, borderColor: maro ? C.dark : '#FFC400', borderRadius: 999,
        paddingHorizontal: 22, paddingVertical: 12, ...shadow,
      }}>
        <Text style={{ fontSize: 15, fontWeight: '900', color: maro ? C.dark : '#fff' }}>
          🎨 الثيم: {maro ? 'مارو' : 'الأصلي'}
        </Text>
      </Pressable>
    </View>
  );
}

/** The same switch, sized for the header card: it never floats over the content. */
export function ThemeChip() {
  useThemeTick();
  if (!isThemePreview()) return null;
  const maro = getThemeId() === 'maro';
  return (
    <Pressable
      onPress={() => {
        const next = maro ? 'default' : 'maro';
        try { (globalThis as any).localStorage?.setItem('ab_theme_choice', next); } catch {}
        applyTheme(next);
      }}
      hitSlop={10}
      style={{
        height: 34, flexDirection: 'row-reverse', alignItems: 'center', gap: 5,
        paddingHorizontal: 11, borderRadius: 17,
        backgroundColor: maro ? C.gold : 'rgba(255,255,255,0.16)',
        borderWidth: 1.5, borderColor: maro ? C.dark : 'rgba(255,255,255,0.5)',
      }}
    >
      <Text style={{ fontSize: 12 }}>🎨</Text>
      <Text style={{ fontSize: 11, fontWeight: '800', color: maro ? C.dark : '#fff' }}>{maro ? 'مارو' : 'الأصلي'}</Text>
    </Pressable>
  );
}
