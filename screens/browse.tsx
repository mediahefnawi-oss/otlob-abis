import React, { useMemo, useState } from 'react';
import { View, FlatList, Pressable, ScrollView, RefreshControl } from 'react-native';
import { useStore, refresh } from '../lib/store';
import { C, shadow } from '../lib/theme';
import { T, Icon, Header, SearchBar, Empty } from '../components/ui';
import { ProviderCard } from '../components/Cards';
import { TYPES, typeKeys, serviceDefs } from '../lib/format';
import type { Provider } from '../lib/types';

/**
 * The two screens the home's «عرض الكل» / «كل الأقسام» / «كل الخدمات» links open.
 * They read the same live data as the home: the owner's service list, real places, real pictures.
 */

const useRC = () => {
  const [r, setR] = useState(false);
  return <RefreshControl refreshing={r} onRefresh={async () => { setR(true); try { await refresh(); } finally { setR(false); } }} tintColor={C.gold} colors={[C.gold]} />;
};

const ORDER_BY_KEY = ['restaurant', 'supermarket', 'pharmacy', 'clinic', 'store', 'maker', 'lab'];

/** the services that are actually open to customers right now (same rule the home uses) */
export function useLiveCats() {
  const { db } = useStore();
  return useMemo(() => {
    const live = typeKeys().filter((k) => {
      const d = serviceDefs().find((x) => x.key === k);
      return !d || (d.active && d.showHome);
    }) as string[];
    const keys = [...live];
    if (db.settings.features?.rides) keys.push('rides');
    return keys.sort((a, b) => {
      const ia = ORDER_BY_KEY.indexOf(a); const ib = ORDER_BY_KEY.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  }, [db]);
}

export function CategoriesScreen({ navigation }: any) {
  const { db } = useStore();
  const keys = useLiveCats();
  const counts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of db.providers) if (p.status === 'active') m[p.type] = (m[p.type] || 0) + 1;
    return m;
  }, [db.providers]);

  const open = (k: string) => {
    if (k === 'rides') navigation.navigate('RideHome');
    else navigation.navigate('Category', { type: k });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="كل الأقسام" onBack={() => navigation.goBack()} subtitle={`${keys.length} قسم في أبيس`} />
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 28, gap: 10 }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
          {keys.map((k) => {
            const t: any = TYPES[k as keyof typeof TYPES] || {};
            const tagline = serviceDefs().find((x) => x.key === k)?.tagline || 'اطلب دلوقتي';
            const n = counts[k] || 0;
            return (
              <Pressable key={k} onPress={() => open(k)} style={{ width: '48.5%', backgroundColor: '#fff', borderRadius: 18, padding: 12, gap: 8, ...shadow }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: (t.color || C.green) + '18', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name={t.icon || 'storefront'} size={23} color={t.color || C.green} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <T size={13} w="black" color={C.text} numberOfLines={1}>{t.label || k}</T>
                    <T size={9} w="semi" color={C.sub} numberOfLines={1}>{n ? `${n} متاح` : 'قريباً'}</T>
                  </View>
                </View>
                <T size={9.5} color={C.sub} numberOfLines={2}>{tagline}</T>
              </Pressable>
            );
          })}
        </View>
        {!keys.length && <Empty icon="grid" title="مفيش أقسام متاحة" text="جرّب تاني بعد شوية" />}
      </ScrollView>
    </View>
  );
}

export function AllProvidersScreen({ navigation }: any) {
  const rc = useRC();
  const { db } = useStore();
  const keys = useLiveCats();
  const [q, setQ] = useState('');
  const [type, setType] = useState('الكل');

  const list = useMemo(() => {
    let l = db.providers.filter((p) => p.status === 'active');
    if (type !== 'الكل') l = l.filter((p) => p.type === type);
    if (q.trim()) {
      const s = q.trim();
      l = l.filter((p) => p.name.includes(s) || (p.desc || '').includes(s) || (p.specialty || '').includes(s) || db.products.some((x) => x.providerId === p.id && x.name.includes(s)));
    }
    return l;
  }, [db, q, type]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="كل المتاجر" onBack={() => navigation.goBack()} subtitle={`${list.length} مكان متاح`}>
        <View style={{ marginTop: 12 }}><SearchBar value={q} onChange={setQ} placeholder="ابحث عن مكان أو أكلة أو منتج..." /></View>
      </Header>
      <View style={{ paddingTop: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 14, gap: 8 }}>
          {['الكل', ...keys].map((k) => {
            const on = type === k;
            const label = k === 'الكل' ? 'الكل' : (TYPES[k as keyof typeof TYPES] as any)?.label || k;
            return (
              <Pressable key={k} onPress={() => setType(k)} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, backgroundColor: on ? C.green : '#fff', borderWidth: 1, borderColor: on ? C.green : C.line }}>
                <T size={11.5} w="bold" color={on ? '#fff' : C.text}>{label}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        data={list as Provider[]}
        keyExtractor={(p) => p.id}
        refreshControl={rc}
        contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 28 }}
        renderItem={({ item }) => <ProviderCard p={item} onPress={() => navigation.navigate('Provider', { id: item.id })} />}
        ListEmptyComponent={<Empty icon="storefront" title="مفيش حاجة مطابقة" text="جرّب كلمة تانية أو قسم تاني" />}
      />
    </View>
  );
}
