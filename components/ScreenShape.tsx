import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { C } from '../lib/theme';
import { T, Card, Icon, Btn, toast } from './ui';
import { useStore, saveScreens } from '../lib/store';
import { CARD_STYLES, HEADER_STYLES, SHAPE_SCREENS, headerPalette } from '../lib/screenShape';

/**
 * شكل الشاشات: لون الهيدر وشكل أيقوناته. الاختيار بيتخزن على السيرفر وبيظهر في الويب والأبلكيشن على طول.
 * المرحلة الأولى: الهيدر والأيقونات. المرحلة الجاية: التحكم لكل شاشة لوحدها.
 */
export function ScreenShapeEditor() {
  const { db } = useStore();
  const saved: any = (db.settings as any).screens || {};
  const [header, setHeader] = useState<string>(saved.header || 'dark');
  const [icons, setIcons] = useState<string>(saved.icons || 'square');
  const [per, setPer] = useState<Record<string, string>>(saved.per && typeof saved.per === 'object' ? { ...saved.per } : {});
  const [cards, setCards] = useState<string>(saved.cards || 'soft');
  const [cardsPer, setCardsPer] = useState<Record<string, string>>(saved.cardsPer && typeof saved.cardsPer === 'object' ? { ...saved.cardsPer } : {});
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const r = await saveScreens({ header, icons, per, cards, cardsPer } as any);
    setBusy(false);
    toast(r.ok ? 'تم حفظ شكل الشاشات' : 'مش قادر أحفظ، جرّب تاني', r.ok ? 'ok' : 'err');
  };

  return (
    <Card style={{ gap: 12, padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="color-palette" size={18} color={C.goldDeep} />
        <T w="black" size={14}>شكل الشاشات</T>
      </View>

      <View style={{ gap: 6 }}>
        <T size={11.5} w="bold" color={C.text}>لون الهيدر</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {HEADER_STYLES.map((h) => {
            const pal = headerPalette(h.id);
            const on = header === h.id;
            return (
              <Pressable key={h.id} onPress={() => setHeader(h.id)} style={{ width: '47%', borderRadius: 12, overflow: 'hidden', borderWidth: 2, borderColor: on ? C.green : C.line }}>
                <View style={{ backgroundColor: pal.bg, paddingVertical: 10, paddingHorizontal: 10 }}>
                  <T size={12.5} w="black" color={pal.title}>الطلبات</T>
                  <T size={9.5} color={pal.sub}>شكل الهيدر</T>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 6, backgroundColor: '#fff' }}>
                  <T size={11} w={on ? 'black' : 'semi'} color={on ? C.green : C.text}>{h.name}</T>
                  {on && <Icon name="checkmark-circle" size={15} color={C.green} />}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <T size={11.5} w="bold" color={C.text}>شكل الأيقونات</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[{ id: 'square', name: 'مربع بحواف' }, { id: 'round', name: 'دائري' }].map((o) => (
            <Pressable key={o.id} onPress={() => setIcons(o.id)} style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: icons === o.id ? C.green : '#fff', borderWidth: 1, borderColor: icons === o.id ? C.green : C.line }}>
              <T size={11.5} w="bold" color={icons === o.id ? '#fff' : C.text}>{o.name}</T>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <T size={11.5} w="bold" color={C.text}>شكل كل شاشة لوحدها (اختياري)</T>
        <T size={10} color={C.sub}>«تلقائي» يعني الشاشة تاخد لون الهيدر العام اللي فوق.</T>
        {SHAPE_SCREENS.map((sc) => (
          <View key={sc.key} style={{ gap: 5 }}>
            <T size={11} w="semi" color={C.text}>{sc.name}</T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[{ id: '', name: 'تلقائي' }, ...HEADER_STYLES.map((h) => ({ id: h.id, name: h.name }))].map((o) => {
                const on = (per[sc.key] || '') === o.id;
                const pal = o.id ? headerPalette(o.id as any) : null;
                return (
                  <Pressable key={o.id || 'auto'} onPress={() => setPer((x) => { const n = { ...x }; if (o.id) n[sc.key] = o.id; else delete n[sc.key]; return n; })} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
                    <View style={{ width: '100%', height: 26, borderRadius: 8, backgroundColor: pal ? pal.bg : '#EEF1EC', borderWidth: 2, borderColor: on ? C.green : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                      {!!pal && <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: pal.title }} />}
                      {!pal && <T size={8.5} color={C.sub}>تلقائي</T>}
                    </View>
                    <T size={8.5} color={on ? C.green : C.sub} numberOfLines={1}>{pal ? o.name : ''}</T>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: 6 }}>
        <T size={11.5} w="bold" color={C.text}>شكل الكروت</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {CARD_STYLES.map((o) => (
            <Pressable key={o.id} onPress={() => setCards(o.id)} style={{ flex: 1, paddingVertical: 9, borderRadius: 12, alignItems: 'center', backgroundColor: cards === o.id ? C.green : '#fff', borderWidth: 1, borderColor: cards === o.id ? C.green : C.line }}>
              <T size={11} w="bold" color={cards === o.id ? '#fff' : C.text}>{o.name}</T>
              <T size={8.5} color={cards === o.id ? 'rgba(255,255,255,.8)' : C.sub}>{o.hint}</T>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <T size={11.5} w="bold" color={C.text}>شكل الكروت لكل شاشة (اختياري)</T>
        {SHAPE_SCREENS.map((sc) => (
          <View key={sc.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <T size={10.5} w="semi" color={C.text} style={{ width: 74 }}>{sc.name}</T>
            <View style={{ flexDirection: 'row', gap: 5, flex: 1 }}>
              {[{ id: '', name: 'تلقائي' }, ...CARD_STYLES.map((c) => ({ id: c.id, name: c.name }))].map((o) => {
                const on = (cardsPer[sc.key] || '') === o.id;
                return (
                  <Pressable key={o.id || 'auto'} onPress={() => setCardsPer((x) => { const n = { ...x }; if (o.id) n[sc.key] = o.id; else delete n[sc.key]; return n; })} style={{ flex: 1, paddingVertical: 7, borderRadius: 9, alignItems: 'center', backgroundColor: on ? C.green : '#fff', borderWidth: 1, borderColor: on ? C.green : C.line }}>
                    <T size={8.5} w="bold" color={on ? '#fff' : C.sub} numberOfLines={1}>{o.name}</T>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      <Btn variant="green" icon="save" title={busy ? 'بيحفظ…' : 'حفظ شكل الشاشات'} disabled={busy} onPress={save} />
    </Card>
  );
}
