import React, { useState } from 'react';
import { View, Text, Pressable, Linking, Platform } from 'react-native';

/**
 * Test build only: the courier-bell call screen has no server behind it yet, so this bar fires it locally.
 * Remove this file and its one line in App.tsx before the real build.
 */
const open = (query: string) => {
  if (Platform.OS !== 'android') return;
  Linking.openURL('otlobabiscall://bellcall?' + query).catch(() => {});
};

export function BellTestBar() {
  const [hidden, setHidden] = useState(false);
  if (Platform.OS !== 'android' || hidden) return null;
  return (
    <View
      style={{
        position: 'absolute',
        left: 8,
        right: 8,
        bottom: 78,
        zIndex: 9999,
        elevation: 20,
        backgroundColor: '#00211A',
        borderRadius: 14,
        borderWidth: 1,
        borderColor: '#F2B51D',
        padding: 10,
        gap: 8,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, color: '#F2B51D', fontWeight: '800', fontSize: 13 }}>تجربة الجرس (نسخة تجربة)</Text>
        <Pressable onPress={() => setHidden(true)} hitSlop={10}>
          <Text style={{ color: '#9BB3AC', fontSize: 16, fontWeight: '800' }}>×</Text>
        </Pressable>
      </View>
      <Text style={{ color: '#CFE0DA', fontSize: 11.5 }}>
        دوس «جرّب مكالمة»، اقفل الشاشة، واستنى ١٠ ثواني.
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          onPress={() => open('mode=test')}
          style={{ flex: 1, backgroundColor: '#F2B51D', borderRadius: 10, paddingVertical: 11, alignItems: 'center' }}
        >
          <Text style={{ color: '#00211A', fontWeight: '900', fontSize: 13 }}>جرّب مكالمة</Text>
        </Pressable>
        <Pressable
          onPress={() => open('mode=silent')}
          style={{ flex: 1, backgroundColor: '#123A32', borderRadius: 10, paddingVertical: 11, alignItems: 'center' }}
        >
          <Text style={{ color: '#CFE0DA', fontWeight: '800', fontSize: 13 }}>من غير صوت</Text>
        </Pressable>
        <Pressable
          onPress={() => open('mode=settings')}
          style={{ flex: 1, backgroundColor: '#123A32', borderRadius: 10, paddingVertical: 11, alignItems: 'center' }}
        >
          <Text style={{ color: '#CFE0DA', fontWeight: '800', fontSize: 12 }}>إذن الشاشة</Text>
        </Pressable>
      </View>
    </View>
  );
}
