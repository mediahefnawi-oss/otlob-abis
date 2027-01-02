import React, { useState } from 'react';
import { View, Pressable } from 'react-native';
import { C } from '../lib/theme';
import { T, Card, Icon, Btn, toast } from './ui';
import { useStore, savePanels } from '../lib/store';

/**
 * شكل شاشة الطلبات للمندوب والمحل: «مختصر» (سطر لكل طلب، ٨ طلبات في الشاشة) أو «كروت كاملة» (الشكل القديم)، وللمندوب كمان «خريطة + سطور».
 * الاختيار بيتخزن على السيرفر وبيظهر للكل في الويب والأبلكيشن على طول.
 */
export function PanelShapeEditor() {
  const { db } = useStore();
  const saved: any = (db.settings as any).panels || {};
  const [courier, setCourier] = useState<string>(saved.courier || 'compact');
  const [provider, setProvider] = useState<string>(saved.provider || 'compact');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const r = await savePanels({ courier, provider });
    setBusy(false);
    toast(r.ok ? 'تم حفظ شكل شاشة الطلبات' : 'مش قادر أحفظ، جرّب تاني', r.ok ? 'ok' : 'err');
  };

  const Row = ({ title, value, onChange, map }: { title: string; value: string; onChange: (v: string) => void; map?: boolean }) => (
    <View style={{ gap: 6 }}>
      <T size={11.5} w="bold" color={C.text}>{title}</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable onPress={() => onChange('compact')} style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: value === 'compact' ? C.green : '#fff', borderWidth: 1, borderColor: value === 'compact' ? C.green : C.line }}>
          <T size={11.5} w="bold" color={value === 'compact' ? '#fff' : C.text}>مختصر (٨ في الشاشة)</T>
        </Pressable>
        <Pressable onPress={() => onChange('classic')} style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: value === 'classic' ? C.green : '#fff', borderWidth: 1, borderColor: value === 'classic' ? C.green : C.line }}>
          <T size={11.5} w="bold" color={value === 'classic' ? '#fff' : C.text}>كروت كاملة</T>
        </Pressable>
        {map && (
          <Pressable onPress={() => onChange('map')} style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center', backgroundColor: value === 'map' ? C.green : '#fff', borderWidth: 1, borderColor: value === 'map' ? C.green : C.line }}>
            <T size={11.5} w="bold" color={value === 'map' ? '#fff' : C.text}>خريطة + سطور</T>
          </Pressable>
        )}
      </View>
    </View>
  );

  return (
    <Card style={{ gap: 12, padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="list" size={18} color={C.goldDeep} />
        <T w="black" size={14}>شكل شاشة الطلبات</T>
      </View>
      <Row title="شاشة المندوب" value={courier} onChange={setCourier} map />
      <Row title="شاشة المحل" value={provider} onChange={setProvider} />
      <Btn variant="green" icon="save" title={busy ? 'بيحفظ…' : 'حفظ الشكل'} disabled={busy} onPress={save} />
    </Card>
  );
}
