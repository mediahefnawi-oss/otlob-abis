import React, { useEffect, useMemo, useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useStore, useMe } from '../lib/store';
import { C, shadow } from '../lib/theme';
import { T, Icon, Header, Empty } from '../components/ui';
import { ORDER_STATUS, fmtDateTime } from '../lib/format';
import { apiBroadcastsUnread, apiBroadcastSeen, Broadcast } from '../lib/api';

/** الإشعارات: رسائل أبيس للعميل + آخر تحديثات طلباته. كلها من بيانات حقيقية، مفيش أرقام مزوّقة. */
export function NotificationsScreen({ navigation }: any) {
  const { db } = useStore();
  const me = useMe();
  const [msgs, setMsgs] = useState<Broadcast[]>([]);

  useEffect(() => {
    let live = true;
    if (me?.id && me.role !== 'admin') {
      apiBroadcastsUnread().then((r) => { if (live) setMsgs(r.broadcasts || []); }).catch(() => {});
    }
    return () => { live = false; };
  }, [me?.id, me?.role]);

  const orders = useMemo(() => {
    if (!me?.id) return [];
    return db.orders
      .filter((o) => o.customerId === me.id)
      .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt))
      .slice(0, 30);
  }, [db.orders, me?.id]);

  const openMsg = (m: Broadcast) => {
    setMsgs((l) => l.filter((x) => x.id !== m.id));
    apiBroadcastSeen(m.id).catch(() => {});
  };

  const empty = !msgs.length && !orders.length;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="الإشعارات" onBack={() => navigation.goBack()} subtitle={empty ? 'مفيش جديد' : `${msgs.length + orders.length} إشعار`} />
      <ScrollView contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
        {!!msgs.length && <T size={12.5} w="black" color={C.text} style={{ marginTop: 2 }}>رسائل أبيس</T>}
        {msgs.map((m) => (
          <Pressable key={'m' + m.id} onPress={() => openMsg(m)} style={{ backgroundColor: '#fff', borderRadius: 16, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start', ...shadow }}>
            <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="megaphone" size={19} color={C.goldDeep} />
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <T size={13} w="bold" color={C.text}>{m.title}</T>
              {!!m.body && <T size={11.5} color={C.sub}>{m.body}</T>}
              <T size={9.5} color={C.sub}>{fmtDateTime(m.createdAt)}</T>
            </View>
          </Pressable>
        ))}

        {!!orders.length && <T size={12.5} w="black" color={C.text} style={{ marginTop: 8 }}>طلباتك</T>}
        {orders.map((o) => {
          const st = ORDER_STATUS[o.status] || ORDER_STATUS.pending;
          return (
            <Pressable key={'o' + o.id} onPress={() => navigation.navigate('OrderDetail', { id: o.id })} style={{ backgroundColor: '#fff', borderRadius: 16, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'center', ...shadow }}>
              <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: st.soft, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={st.icon} size={19} color={st.color} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <T size={12.5} w="bold" color={C.text} numberOfLines={1}>طلب #{o.number} • {o.providerName}</T>
                <T size={11} w="semi" color={st.color}>{st.label}</T>
                <T size={9.5} color={C.sub}>{fmtDateTime(o.updatedAt || o.createdAt)}</T>
              </View>
              <Icon name="chevron-back" size={16} color={C.sub} />
            </Pressable>
          );
        })}

        {empty && <Empty icon="notifications-outline" title="مفيش إشعارات دلوقتي" text="أي رسالة من أبيس أو تحديث على طلبك هيظهر هنا" />}
      </ScrollView>
    </View>
  );
}
