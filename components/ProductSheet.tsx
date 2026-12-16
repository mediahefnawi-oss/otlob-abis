import React, { useEffect, useMemo, useState } from 'react';
import { View, Image, ScrollView, Pressable } from 'react-native';
import { C } from '../lib/theme';
import { T, Btn, Sheet, Icon } from './ui';
import { OfferBadge } from './Offers';
import { HeartButton } from './Favorites';
import { productImageUrl } from '../lib/api';
import { cartAdd, cartQty } from '../lib/store';
import { money } from '../lib/format';
import type { Product } from '../lib/types';

/** Full product view: big picture, the whole description, the shop's sizes and extra choices, a quantity and one "add to cart" button. */
export function ProductSheet({ p, inCart, canOrder, bg, onClose }: { p: Product | null; inCart: number; canOrder: boolean; bg: string; onClose: () => void }) {
  const [n, setN] = useState(1);
  const [size, setSize] = useState('');
  const [opts, setOpts] = useState<string[]>([]);
  const sizes = p?.sizes || [];
  const extras = p?.options || [];
  useEffect(() => { setN(1); setSize(''); setOpts([]); }, [p?.id]);
  const unit = useMemo(() => {
    if (!p) return 0;
    const row = sizes.find((z) => z.label === size);
    const base = row && row.price != null ? Number(row.price) : p.price;
    return base + opts.reduce((t, o) => t + (Number(extras.find((z) => z.label === o)?.price) || 0), 0);
  }, [p, size, opts, sizes, extras]);
  if (!p) return null;
  const uri = productImageUrl(p);
  const needSize = sizes.length > 0 && !size;
  const mine = cartQty(p.id, size, opts);
  const tick = (label: string) => setOpts((cur) => (cur.includes(label) ? cur.filter((x) => x !== label) : [...cur, label]));
  return (
    <Sheet visible={!!p} onClose={onClose} title={p.name}>
      <ScrollView style={{ maxHeight: 560 }} contentContainerStyle={{ gap: 12 }}>
        <View style={{ height: 220, borderRadius: 18, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {uri ? <Image source={{ uri }} style={{ width: '100%', height: 220 }} resizeMode="cover" /> : <T size={90}>{p.emoji}</T>}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T w="black" size={20} color={p.oldPrice ? C.red : C.goldDeep}>{money(unit)}</T>
          {!!p.oldPrice && <T size={13} color={C.sub} style={{ textDecorationLine: 'line-through' }}>{money(p.oldPrice)}</T>}
          <View style={{ flex: 1 }} /><HeartButton kind="product" id={p.id} />
        </View>
        <OfferBadge p={p} />
        {!!p.desc && <T size={14} color={C.dark3} style={{ lineHeight: 24 }}>{p.desc}</T>}
        {sizes.length > 0 && (
          <View style={{ gap: 8 }}>
            <T size={13} w="bold" color={C.dark3}>الحجم</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {sizes.map((z) => {
                const on = z.label === size;
                return (
                  <Pressable key={z.label} onPress={() => setSize(z.label)} style={{ paddingVertical: 9, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5, borderColor: on ? C.green : C.line, backgroundColor: on ? C.greenSoft : '#fff' }}>
                    <T size={13} w={on ? 'black' : 'bold'} color={on ? C.green : C.dark3}>{z.label}{z.price != null ? ` • ${money(z.price)}` : ''}</T>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        {extras.length > 0 && (
          <View style={{ gap: 8 }}>
            <T size={13} w="bold" color={C.dark3}>إضافات (اختياري)</T>
            {extras.map((o) => {
              const on = opts.includes(o.label);
              return (
                <Pressable key={o.label} onPress={() => tick(o.label)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1.5, borderColor: on ? C.green : C.line, backgroundColor: on ? C.greenSoft : '#fff' }}>
                  <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: on ? C.green : C.line, backgroundColor: on ? C.green : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                    {on && <Icon name="checkmark" size={14} color="#fff" />}
                  </View>
                  <T size={13} w={on ? 'black' : 'bold'} color={on ? C.green : C.dark3} style={{ flex: 1 }}>{o.label}</T>
                  {o.price > 0 && <T size={12} w="bold" color={C.goldDeep}>+ {money(o.price)}</T>}
                </Pressable>
              );
            })}
          </View>
        )}
        {mine > 0 && <T size={12} color={C.sub}>في سلتك الآن: {mine}</T>}
      </ScrollView>
      {canOrder && p.available ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.greenSoft, borderRadius: 16, padding: 4 }}>
            <Pressable onPress={() => setN((x) => Math.min(99, x + 1))} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}><Icon name="add" size={20} color="#fff" /></Pressable>
            <T w="black" size={17} style={{ minWidth: 24 }} align="center">{n}</T>
            <Pressable onPress={() => setN((x) => Math.max(1, x - 1))} style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}><Icon name="remove" size={20} color={C.green} /></Pressable>
          </View>
          <Btn style={{ flex: 1 }} icon="cart" title={needSize ? 'اختر الحجم أولاً' : `أضف للسلة • ${money(unit * n)}`} onPress={() => { if (needSize) return; cartAdd(p.id, n, { size, opts }); onClose(); }} />
        </View>
      ) : (
        <T size={13} color={C.red} w="bold" align="center" style={{ marginTop: 12 }}>{p.available ? 'الطلب غير متاح حالياً' : 'غير متوفر'}</T>
      )}
    </Sheet>
  );
}
