import React, { useState } from 'react';
import { View, Pressable, TextInput, Platform } from 'react-native';
import { C } from '../lib/theme';
import { T, Card, Icon, Btn, toast } from './ui';
import { useStore, saveHomeTexts } from '../lib/store';
import { TYPES, typeKeys } from '../lib/format';

/**
 * Every word the customer reads on the home: the filter chips (each one can be renamed, switched off and reordered),
 * the small line under each service, and the badges on a shop card. Nothing here is written in the code: the defaults
 * below are exactly what the app shows today, and the owner can change any of them from the control panel.
 */
export type Chip = { id: string; label: string; on: boolean; sort: number };
export type HomeTexts = { chips?: Chip[]; svc?: Record<string, string>; badges?: Record<string, string> };

export const DEFAULT_CHIPS: Chip[] = [
  { id: 'all', label: 'الكل', on: true, sort: 0 },
  { id: 'offers', label: 'عروض اليوم', on: true, sort: 1 },
  { id: 'fast', label: 'توصيل سريع', on: true, sort: 2 },
  { id: 'top', label: 'الأكثر طلبا', on: true, sort: 3 },
  { id: 'free', label: 'توصيل مجاني', on: true, sort: 4 },
  { id: 'best', label: 'الأعلى تقييماً', on: true, sort: 5 },
];
export const DEFAULT_BADGES: Record<string, string> = { free: 'توصيل مجاني', featured: 'الأكثر طلبًا', closed: 'مقفول' };

/** what the home should say: the owner's words where he wrote them, the app's own defaults everywhere else */
export function useHomeTexts() {
  const { db } = useStore();
  const t = ((db.settings as any).homeTexts || {}) as HomeTexts;
  const chips = (t.chips && t.chips.length ? t.chips : DEFAULT_CHIPS).filter((c) => c.on !== false).sort((a, b) => a.sort - b.sort);
  const svc = t.svc || {};
  const badges = { ...DEFAULT_BADGES, ...(t.badges || {}) };
  return { chips, svc, badges, raw: t };
}

export function HomeTextsEditor() {
  const { db } = useStore();
  const saved = ((db.settings as any).homeTexts || {}) as HomeTexts;
  const [chips, setChips] = useState<Chip[]>(saved.chips && saved.chips.length ? saved.chips : DEFAULT_CHIPS);
  const [svc, setSvc] = useState<Record<string, string>>(saved.svc || {});
  const [badges, setBadges] = useState<Record<string, string>>({ ...DEFAULT_BADGES, ...(saved.badges || {}) });
  const [busy, setBusy] = useState(false);
  const setChip = (id: string, patch: Partial<Chip>) => setChips((l) => l.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  const move = (id: string, dir: -1 | 1) => setChips((l) => {
    const arr = [...l].sort((a, b) => a.sort - b.sort);
    const i = arr.findIndex((c) => c.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return l;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    return arr.map((c, k) => ({ ...c, sort: k }));
  });
  const save = async () => {
    setBusy(true);
    const r = await saveHomeTexts({ chips: chips.map((c, i) => ({ ...c, sort: i })), svc, badges });
    setBusy(false);
    toast(r.ok ? 'اتحفظت نصوص الرئيسية' : r.error, r.ok ? 'ok' : 'err');
  };
  const cats = typeKeys().slice(0, 8);
  return (
    <Card style={{ gap: 12 }}>
      <View>
        <T w="black" size={15}>نصوص الرئيسية</T>
        <T size={12} color={C.sub}>كل كلمة بيقراها العميل في الرئيسية من هنا: شرايط الفلترة (نصها وتشغيلها وترتيبها)، والسطر اللي تحت كل خدمة، وشارة التوصيل المجاني. سيب أي خانة فاضية وهياخد النص الافتراضي.</T>
      </View>

      <T size={12} w="bold">شرايط الفلترة</T>
      {[...chips].sort((a, b) => a.sort - b.sort).map((c, i) => (
        <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Pressable onPress={() => setChip(c.id, { on: !c.on })} style={{ width: 40, height: 22, borderRadius: 11, backgroundColor: c.on ? C.green : '#CBD2CC', justifyContent: 'center', padding: 2 }}>
            <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', alignSelf: c.on ? 'flex-end' : 'flex-start' }} />
          </Pressable>
          <TextInput value={c.label} onChangeText={(v) => setChip(c.id, { label: v })} placeholder="نص الشريط" placeholderTextColor="#9AA6A0" style={[inp, { flex: 1 }]} />
          <Pressable onPress={() => move(c.id, -1)} style={arrow}><Icon name="chevron-up" size={14} color={C.sub} /></Pressable>
          <Pressable onPress={() => move(c.id, 1)} style={arrow}><Icon name="chevron-down" size={14} color={C.sub} /></Pressable>
        </View>
      ))}

      <T size={12} w="bold" style={{ marginTop: 4 }}>السطر تحت كل خدمة</T>
      {cats.map((k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T size={11} w="semi" color={C.sub} style={{ width: 92 }} numberOfLines={1}>{TYPES[k].label}</T>
          <TextInput value={svc[k] ?? ''} onChangeText={(v) => setSvc((s) => ({ ...s, [k]: v }))} placeholder={TYPES[k].single} placeholderTextColor="#9AA6A0" style={[inp, { flex: 1 }]} />
        </View>
      ))}

      <T size={12} w="bold" style={{ marginTop: 4 }}>الشارات</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T size={11} w="semi" color={C.sub} style={{ width: 92 }}>توصيل مجاني</T>
        <TextInput value={badges.free ?? ''} onChangeText={(v) => setBadges((b) => ({ ...b, free: v }))} style={[inp, { flex: 1 }]} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <T size={11} w="semi" color={C.sub} style={{ width: 92 }}>الأكثر طلبًا</T>
        <TextInput value={badges.featured ?? ''} onChangeText={(v) => setBadges((b) => ({ ...b, featured: v }))} style={[inp, { flex: 1 }]} />
      </View>
      <T size={9.5} color={C.sub}>الشارة بتظهر بس لما الكلام يبقى صح في البيانات: «توصيل مجاني» مش هتظهر إلا لو رسوم التوصيل صفر.</T>

      <Btn title="حفظ النصوص" onPress={save} loading={busy} />
    </Card>
  );
}

const arrow = { width: 28, height: 28, borderRadius: 9, borderWidth: 1, borderColor: C.line, alignItems: 'center' as const, justifyContent: 'center' as const };
const inp = {
  borderWidth: 1, borderColor: '#E4E8E2', borderRadius: 12, paddingHorizontal: 10, paddingVertical: Platform.OS === 'web' ? 8 : 7,
  fontSize: 12.5, textAlign: 'right' as const, color: '#0B1F1A', backgroundColor: '#fff', fontFamily: 'Cairo_600SemiBold',
};
