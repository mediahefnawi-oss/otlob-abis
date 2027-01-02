import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { C } from '../lib/theme';
import { T, Card, Icon, toast } from './ui';
import { useStore, saveHomeTheme } from '../lib/store';
import { HOME_THEMES, HomeThemeId } from './HomeThemes';

/** Owner only: pick the design of the customer home. Everyone sees it on their next sync; the default stays the home as it is now. */
const SKIN: Record<string, { head: string; body: string; dot: string; shape: 'square' | 'circle' | 'card' }> = {
  current: { head: '#0E7A4F', body: '#F3F4EE', dot: '#F2B51D', shape: 'circle' },
  green: { head: '#12A05E', body: '#F3F4EE', dot: '#EE8A2B', shape: 'square' },
  green_rating: { head: '#12A05E', body: '#F3F4EE', dot: '#EE8A2B', shape: 'square' },
  green_cream: { head: '#0E7A4F', body: '#FBF6E8', dot: '#EE8A2B', shape: 'square' },
  gold: { head: '#F8EDD3', body: '#FBF6E8', dot: '#C98F0A', shape: 'card' },
  dark: { head: '#06231A', body: '#FBF6E8', dot: '#F2B51D', shape: 'circle' },
};

function Mini({ id }: { id: string }) {
  const s = SKIN[id] || SKIN.current;
  const cells = [0, 1, 2, 3];
  return (
    <View style={{ borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: C.line }}>
      <View style={{ height: 30, backgroundColor: s.head, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 7 }}>
        <View style={{ width: 20, height: 6, borderRadius: 3, backgroundColor: s.dot }} />
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: 'rgba(255,255,255,.5)' }} />
      </View>
      <View style={{ backgroundColor: s.body, padding: 7, gap: 5 }}>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          {cells.map((i) => (
            <View
              key={i}
              style={{
                flex: 1, height: s.shape === 'card' ? 14 : 16,
                borderRadius: s.shape === 'square' ? 5 : s.shape === 'circle' ? 8 : 4,
                backgroundColor: i === 0 ? s.dot : 'rgba(0,0,0,.10)',
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 5 }}>
          <View style={{ flex: 1, height: 22, borderRadius: 5, backgroundColor: 'rgba(0,0,0,.06)' }} />
          <View style={{ flex: 1, height: 22, borderRadius: 5, backgroundColor: 'rgba(0,0,0,.06)' }} />
        </View>
      </View>
    </View>
  );
}

export function HomeThemePicker() {
  const { db } = useStore();
  const cur = (db.settings as any).homeTheme || '';
  const [busy, setBusy] = useState(false);
  const pick = async (id: string) => {
    if (busy) return;
    setBusy(true);
    const r = await saveHomeTheme(id === 'current' ? '' : (id as HomeThemeId));
    setBusy(false);
    toast(r.ok ? (id === 'current' ? 'رجعت الرئيسية زي ما هي' : 'اتغيّر شكل الرئيسية لكل المستخدمين ✅') : r.error, r.ok ? 'ok' : 'err');
  };
  const list = [{ id: 'current', name: 'الشكل الحالي', desc: 'زي ما هو دلوقتي — الافتراضي' }, ...HOME_THEMES];
  return (
    <Card style={{ gap: 12 }}>
      <View>
        <T w="black" size={15}>شكل الرئيسية</T>
        <T size={12} color={C.sub}>اختر شكل رئيسية العملاء. الاختيار بيتحفظ على السيرفر ويظهر في الويب والأبلكيشن لكل المستخدمين.</T>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {list.map((t) => {
          const on = (t.id === 'current' && !cur) || t.id === cur;
          return (
            <Pressable
              key={t.id}
              onPress={() => pick(t.id)}
              style={{ width: '47%', borderRadius: 16, borderWidth: 2, borderColor: on ? C.green : C.line, padding: 8, gap: 7, backgroundColor: '#fff' }}
            >
              <Mini id={t.id} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <T size={12} w={on ? 'black' : 'semi'} style={{ flex: 1 }}>{t.name}</T>
                {on && <Icon name="checkmark-circle" size={18} color={C.green} />}
              </View>
              <T size={9.5} color={C.sub} numberOfLines={2}>{t.desc}</T>
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
