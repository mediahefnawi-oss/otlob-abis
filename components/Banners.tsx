import React, { useState } from 'react';
import { View, Pressable, TextInput, Platform } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { C, shadow } from '../lib/theme';
import { T, Card, Icon, Btn, toast } from './ui';
import { useStore, saveBanners, uploadBannerImage } from '../lib/store';
import { bannerImageUrl, OwnerBanner } from '../lib/api';
import { pickImage, canPickImage } from '../lib/pickImage';

/**
 * The owner's own banners: he writes the words, uploads the picture, switches each one on or off and picks the screens
 * it shows on. Nothing here is written in the code: an empty list means no banner anywhere.
 */
const SCREENS: { k: string; label: string }[] = [
  { k: 'home', label: 'الرئيسية' },
  { k: 'menu', label: 'المنيو' },
  { k: 'cart', label: 'السلة' },
  { k: 'orders', label: 'الطلبات' },
  { k: 'profile', label: 'حسابي' },
];
const SLOTS: { k: 'hero' | 'makers'; label: string }[] = [
  { k: 'hero', label: 'بانر كبير' },
  { k: 'makers', label: 'بانر صغير (صنّاع أبيس)' },
];

export function useBanners(): OwnerBanner[] {
  const { db } = useStore();
  return (((db.settings as any).banners || []) as OwnerBanner[]);
}

/** The banner the owner made for this slot and these screens. Nothing = nothing drawn. */
export function BannerSlot({ slot, screen = 'home', big = false, onPress }: { slot: 'hero' | 'makers'; screen?: string; big?: boolean; onPress?: () => void }) {
  const list = useBanners();
  const b = list.find((x) => x.active && x.slot === slot && (x.screens || []).includes(screen) && (x.title || x.v));
  if (!b) return null;
  const h = big ? 138 : 86;
  const img = b.v ? bannerImageUrl(b.id, b.v) : '';
  return (
    <Pressable onPress={onPress} style={{ marginHorizontal: 14, marginTop: 14, height: h, borderRadius: 18, overflow: 'hidden', backgroundColor: '#0B4A2E', ...shadow }}>
      {!!img && <Image source={{ uri: img }} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} contentFit="cover" transition={200} />}
      <LinearGradient colors={['rgba(4,26,19,.94)', 'rgba(4,26,19,.62)', 'rgba(4,26,19,.10)']} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={{ flex: 1, padding: 13, justifyContent: 'center', alignItems: 'flex-end' }}>
        {!!b.title && <T size={big ? 17 : 13.5} w="black" color="#fff" align="right" numberOfLines={2}>{b.title}</T>}
        {!!b.sub && <T size={big ? 10.5 : 9.5} w="semi" color="#D8F0E2" align="right" numberOfLines={2} style={{ marginTop: 3 }}>{b.sub}</T>}
        {!!b.btn && (
          <View style={{ marginTop: 8, backgroundColor: '#F2B51D', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <T size={10} w="black" color="#06231A">{b.btn}</T>
            <Icon name="arrow-back" size={12} color="#06231A" />
          </View>
        )}
      </LinearGradient>
    </Pressable>
  );
}

const empty = (id: string, slot: 'hero' | 'makers' = 'hero'): OwnerBanner => ({ id, slot, title: '', sub: '', btn: '', active: false, screens: ['home'], v: 0 });

/** Owner only: write, picture, on/off, screens. */
export function BannersEditor() {
  const { db } = useStore();
  const saved = (((db.settings as any).banners || []) as OwnerBanner[]);
  const [list, setList] = useState<OwnerBanner[]>(saved.length ? saved : [empty('b1')]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(list[0]?.id || null);
  const set = (id: string, patch: Partial<OwnerBanner>) => setList((l) => l.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const toggleScreen = (b: OwnerBanner, k: string) => {
    const on = (b.screens || []).includes(k);
    set(b.id, { screens: on ? b.screens.filter((x) => x !== k) : [...(b.screens || []), k] });
  };
  const pickPic = async (b: OwnerBanner) => {
    if (!canPickImage) { toast('رفع الصور متاح من المتصفح دلوقتي', 'err'); return; }
    const data = await pickImage(false);
    if (!data) return;
    setBusy(true);
    const r = await uploadBannerImage(b.id, data);
    setBusy(false);
    if (!r.ok) { toast(r.error || 'مقدرتش أرفع الصورة', 'err'); return; }
    set(b.id, { v: r.v || 1 });
    toast('اترفعت الصورة — اضغط حفظ', 'ok');
  };
  const save = async () => {
    setBusy(true);
    const r = await saveBanners(list.filter((b) => b.title || b.sub || b.v));
    setBusy(false);
    toast(r.ok ? 'اتحفظت البانرات' : r.error, r.ok ? 'ok' : 'err');
  };
  return (
    <Card style={{ gap: 12 }}>
      <View>
        <T w="black" size={15}>بانرات الرئيسية</T>
        <T size={12} color={C.sub}>انت اللي بتكتب نص البانر وترفع صورته وتختار يظهر في أنهي شاشة. من غير ما تكتب حاجة، مفيش بانر بيظهر.</T>
      </View>
      {list.map((b) => {
        const isOpen = open === b.id;
        return (
          <View key={b.id} style={{ borderWidth: 1, borderColor: C.line, borderRadius: 14, overflow: 'hidden' }}>
            <Pressable onPress={() => setOpen(isOpen ? null : b.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, backgroundColor: '#FAFBF8' }}>
              <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={16} color={C.sub} />
              <T size={12.5} w="bold" style={{ flex: 1 }} numberOfLines={1}>{b.title || 'بانر جديد'}</T>
              <T size={10} w="semi" color={b.active ? C.green : C.sub}>{b.active ? 'ظاهر' : 'مقفول'}</T>
              <Pressable onPress={() => set(b.id, { active: !b.active })} style={{ width: 42, height: 24, borderRadius: 12, backgroundColor: b.active ? C.green : '#CBD2CC', justifyContent: 'center', padding: 2 }}>
                <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff', alignSelf: b.active ? 'flex-end' : 'flex-start' }} />
              </Pressable>
            </Pressable>
            {isOpen && (
              <View style={{ padding: 10, gap: 9 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {SLOTS.map((s) => {
                    const on = b.slot === s.k;
                    return (
                      <Pressable key={s.k} onPress={() => set(b.id, { slot: s.k })} style={{ flex: 1, borderRadius: 10, borderWidth: 1.5, borderColor: on ? C.green : C.line, paddingVertical: 7, alignItems: 'center', backgroundColor: on ? C.greenSoft : '#fff' }}>
                        <T size={11} w="bold" color={on ? C.green : C.sub}>{s.label}</T>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput value={b.title} onChangeText={(v) => set(b.id, { title: v })} placeholder="العنوان (مثال: عرض النهاردة)" placeholderTextColor="#9AA6A0" style={inp} />
                <TextInput value={b.sub} onChangeText={(v) => set(b.id, { sub: v })} placeholder="سطر تحت العنوان" placeholderTextColor="#9AA6A0" style={inp} />
                <TextInput value={b.btn || ''} onChangeText={(v) => set(b.id, { btn: v })} placeholder="نص الزرار (اختياري)" placeholderTextColor="#9AA6A0" style={inp} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {SCREENS.map((s) => {
                    const on = (b.screens || []).includes(s.k);
                    return (
                      <Pressable key={s.k} onPress={() => toggleScreen(b, s.k)} style={{ borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: on ? C.dark : '#fff', borderWidth: 1, borderColor: on ? C.dark : C.line }}>
                        <T size={10.5} w="bold" color={on ? C.gold : C.sub}>{s.label}</T>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Pressable onPress={() => pickPic(b)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 10, paddingVertical: 8 }}>
                    <Icon name="image-outline" size={15} color={C.green} />
                    <T size={11} w="bold" color={C.green}>{b.v ? 'تغيير الصورة' : 'ارفع صورة'}</T>
                  </Pressable>
                  {!!b.v && <Image source={{ uri: bannerImageUrl(b.id, b.v) }} style={{ width: 64, height: 40, borderRadius: 8 }} contentFit="cover" />}
                  {!!b.v && <Pressable onPress={() => set(b.id, { v: 0 })}><T size={10.5} w="bold" color={C.red}>شيل الصورة</T></Pressable>}
                </View>
              </View>
            )}
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn title="حفظ البانرات" onPress={save} loading={busy} style={{ flex: 1 }} />
        {list.length < 4 && <Btn title="بانر تاني" kind="soft" onPress={() => setList((l) => [...l, empty('b' + (l.length + 1))])} style={{ flex: 1 }} />}
      </View>
    </Card>
  );
}

const inp = {
  borderWidth: 1, borderColor: '#E4E8E2', borderRadius: 12, paddingHorizontal: 10, paddingVertical: Platform.OS === 'web' ? 9 : 8,
  fontSize: 12.5, textAlign: 'right' as const, color: '#0B1F1A', backgroundColor: '#fff', fontFamily: 'Cairo_600SemiBold',
};
