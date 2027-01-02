import React, { useState } from 'react';
import { View, Pressable, TextInput } from 'react-native';
import { C } from '../lib/theme';
import { T, Card, Icon, Btn, toast } from './ui';
import { useStore, saveOccasion } from '../lib/store';
import { OCCASION_LOOKS, OccasionId } from './HomeThemes';

/**
 * المناسبات: المالك يشغّل شكل موسمي فوق أي ثيم (رأس السنة / رمضان / العيد / عيد أطلب أبيس)،
 * بمفتاح تشغيل أو بتواريخ بداية ونهاية، ويقدر يغيّر كلام الترحيب وسطر العرض.
 */
const IDS: OccasionId[] = ['newyear', 'ramadan', 'eid', 'abis'];
const EMPTY = { id: '' as string, on: false, from: '', to: '', greeting: '', promo: '' };

export function OccasionEditor() {
  const { db } = useStore();
  const saved: any = (db.settings as any).occasion || EMPTY;
  const [id, setId] = useState<string>(saved.id || '');
  const [on, setOn] = useState<boolean>(!!saved.on);
  const [from, setFrom] = useState<string>(saved.from || '');
  const [to, setTo] = useState<string>(saved.to || '');
  const [greeting, setGreeting] = useState<string>(saved.greeting || '');
  const [promo, setPromo] = useState<string>(saved.promo || '');
  const [busy, setBusy] = useState(false);
  const look = id ? OCCASION_LOOKS[id as OccasionId] : null;

  const save = async () => {
    setBusy(true);
    const r = await saveOccasion({ id, on, from, to, greeting, promo });
    setBusy(false);
    toast(r.ok ? 'تم حفظ ثيم المناسبة' : 'مش قادر أحفظ، جرّب تاني', r.ok ? 'ok' : 'err');
  };

  return (
    <Card style={{ gap: 12, padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="sparkles" size={18} color={C.goldDeep} />
        <T w="black" size={14}>ثيم المناسبة</T>
      </View>
      <T size={11} color={C.sub}>شكل موسمي فوق الثيم الحالي: ألوان الهيدر، بادج المناسبة، وكلام الترحيب وسطر العرض. يشتغل بمفتاح أو بين تاريخين.</T>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {IDS.map((k) => {
          const sel = id === k;
          return (
            <Pressable key={k} onPress={() => setId(sel ? '' : k)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: sel ? C.green : '#fff', borderWidth: 1, borderColor: sel ? C.green : C.line }}>
              <T size={11.5} w="bold" color={sel ? '#fff' : C.text}>{OCCASION_LOOKS[k].name}</T>
            </Pressable>
          );
        })}
      </View>

      {!!look && (
        <>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => setOn(!on)} style={{ flex: 1, paddingVertical: 10, borderRadius: 12, backgroundColor: on ? C.greenSoft : '#F1F3EE', alignItems: 'center' }}>
              <T size={11.5} w="bold" color={on ? C.green : C.sub}>{on ? 'مفتوح للعملاء دلوقتي' : 'متوقف'}</T>
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, gap: 4 }}>
              <T size={10.5} color={C.sub}>من تاريخ (اختياري)</T>
              <TextInput value={from} onChangeText={setFrom} placeholder="2027-03-01" placeholderTextColor="#9AA6A0" style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12, textAlign: 'right', color: C.text }} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T size={10.5} color={C.sub}>إلى تاريخ (اختياري)</T>
              <TextInput value={to} onChangeText={setTo} placeholder="2027-03-30" placeholderTextColor="#9AA6A0" style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12, textAlign: 'right', color: C.text }} />
            </View>
          </View>
          <View style={{ gap: 4 }}>
            <T size={10.5} color={C.sub}>كلام الترحيب (افتراضي: {look.greeting})</T>
            <TextInput value={greeting} onChangeText={setGreeting} placeholder={look.greeting} placeholderTextColor="#9AA6A0" style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12, textAlign: 'right', color: C.text }} />
          </View>
          <View style={{ gap: 4 }}>
            <T size={10.5} color={C.sub}>سطر العرض (افتراضي: {look.promo})</T>
            <TextInput value={promo} onChangeText={setPromo} placeholder={look.promo} placeholderTextColor="#9AA6A0" style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12, textAlign: 'right', color: C.text }} />
          </View>
        </>
      )}

      <Btn variant="green" icon="save" title={busy ? 'بيحفظ…' : 'حفظ ثيم المناسبة'} disabled={busy} onPress={save} />
    </Card>
  );
}
