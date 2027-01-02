import React from 'react';
import { View, Pressable } from 'react-native';
import { C, shadow } from '../lib/theme';
import { T } from './ui';
import { ORDER_STATUS, money } from '../lib/format';
import type { Order } from '../lib/types';

/**
 * سطر طلب واحد (شكل «مختصر» لشاشة طلبات المندوب والمحل): رقم، الطرف التاني، المبلغ، الحالة، وزرار تفاصيل.
 * الشكل ده بيخلي ٨ طلبات تبان في الشاشة بدل ٢، وبيتشغّل من لوحة المالك.
 */
export function OrderRow({ o, perspective, onPress, right }: { o: Order; perspective: 'courier' | 'provider'; onPress: () => void; right?: React.ReactNode }) {
  const st = (ORDER_STATUS as any)[o.status] || ORDER_STATUS.pending;
  const amount = Number(o.total) || 0;
  const who = perspective === 'courier' ? o.providerName : o.customerName;
  return (
    <Pressable onPress={onPress} style={{ backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 7, ...shadow }}>
      <T size={12} w="black" color={C.text}>#{o.number}</T>
      <T size={10.5} color={C.sub} numberOfLines={1} style={{ flex: 1 }}>{who}</T>
      <T size={11.5} w="bold" color={C.goldDeep}>{amount > 0 ? money(amount) : '—'}</T>
      <View style={{ backgroundColor: st.soft, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}>
        <T size={9.5} w="semi" color={st.color}>{st.label}</T>
      </View>
      {right}
    </Pressable>
  );
}
