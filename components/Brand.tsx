import React, { useState } from 'react';
import { View, Image, Pressable, Text, Modal, useWindowDimensions } from 'react-native';
import { C } from '../lib/theme';
import { Provider, Product } from '../lib/types';
import { TYPES } from '../lib/format';
import { providerLogoUrl, productImageUrl, productThumbUrl } from '../lib/api';
import { pickImage, canPickImage } from '../lib/pickImage';
import { setProviderLogo } from '../lib/store';
import { T, Icon, EmojiBubble, Btn, toast } from './ui';

/** The provider's logo or, when there is none, its emoji: both fill the whole square, like product pictures. `zoomable` lets the customer tap to open it full size. */
export function ProviderLogo({ p, size = 44, zoomable = false, flat = false }: { p: Pick<Provider, 'id' | 'emoji' | 'type' | 'logoV'>; size?: number; zoomable?: boolean; flat?: boolean }) {
  const [bad, setBad] = useState(false);
  const [open, setOpen] = useState(false);
  const { width, height } = useWindowDimensions();
  const uri = providerLogoUrl(p);
  const radius = flat ? 0 : size * 0.28;
  if (!uri || bad) {
    return (
      <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: TYPES[p.type].soft, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontSize: size * 0.7 }}>{p.emoji || TYPES[p.type].emoji}</Text>
      </View>
    );
  }
  const img = <Image source={{ uri }} onError={() => setBad(true)} resizeMode="cover" style={{ width: size, height: size, borderRadius: radius, backgroundColor: TYPES[p.type].soft }} />;
  if (!zoomable) return img;
  const big = Math.min(width, height) - 32;
  return (
    <>
      <Pressable onPress={() => setOpen(true)}>{img}</Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', alignItems: 'center', justifyContent: 'center' }}>
          <Image source={{ uri }} resizeMode="contain" style={{ width: big, height: big, borderRadius: 16 }} />
          <View style={{ position: 'absolute', top: 40, right: 20, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="close" size={24} color="#fff" />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

/** A product picture, or its emoji when it has none. */
export function ProductThumb({ p, size = 52, bg, emoji }: { p: Pick<Product, 'id' | 'emoji' | 'imageV'>; size?: number; bg: string; emoji?: string }) {
  // the small WebP copy first (a fraction of the bytes), the original if it is missing, the emoji if there is no picture at all
  const [stage, setStage] = useState(0);
  const full = productImageUrl(p);
  const uri = stage === 0 ? productThumbUrl(p) : stage === 1 ? full : '';
  if (!full || !uri) return <EmojiBubble emoji={emoji || p.emoji} size={size} bg={bg} />;
  return <Image source={{ uri }} onError={() => setStage(stage + 1)} resizeMode="cover" style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: C.line }} />;
}

/**
 * Picture field inside the product form. value: undefined = unchanged, a data URL = new picture, null = remove it.
 * `existing` is the product being edited (to show its current picture).
 */
export function ProductPicture({ value, existing, onChange }: { value: string | null | undefined; existing?: Product | null; onChange: (v: string | null | undefined) => void }) {
  if (!canPickImage) return null;
  const shown = value === undefined ? (existing && existing.imageV ? productImageUrl(existing) : '') : value || '';
  const choose = async () => {
    const img = await pickImage(700);
    if (img) onChange(img);
    else toast('تعذّر قراءة الصورة، جرّب صورة أخرى');
  };
  return (
    <View style={{ gap: 6 }}>
      <T w="bold" size={13}>صورة المنتج</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={choose} style={{ width: 84, height: 84, borderRadius: 18, backgroundColor: C.line, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
          {shown ? <Image source={{ uri: shown }} style={{ width: 84, height: 84 }} resizeMode="cover" /> : <Icon name="image-outline" size={28} color={C.sub} />}
        </Pressable>
        <View style={{ flex: 1, gap: 6 }}>
          <Btn title={shown ? 'تغيير الصورة' : 'إضافة صورة'} variant="soft" icon="camera" onPress={choose} />
          {!!shown && <Btn title="حذف الصورة" variant="ghost" onPress={() => onChange(null)} />}
        </View>
      </View>
    </View>
  );
}

/** Logo field in the service form: uploads (or removes) the logo straight away. */
export function LogoPicker({ p }: { p: Provider }) {
  const [busy, setBusy] = useState(false);
  if (!canPickImage) return null;
  const run = async (img: string | null) => {
    setBusy(true);
    const r = await setProviderLogo(p.id, img);
    setBusy(false);
    toast(r.ok ? (img ? 'تم حفظ اللوجو ✅' : 'تم حذف اللوجو') : r.error || 'تعذّر الحفظ');
  };
  const choose = async () => {
    const img = await pickImage(400);
    if (img) run(img);
    else toast('تعذّر قراءة الصورة، جرّب صورة أخرى');
  };
  return (
    <View style={{ gap: 6 }}>
      <T w="bold" size={13}>لوجو الخدمة</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <ProviderLogo p={p} size={72} />
        <View style={{ flex: 1, gap: 6 }}>
          <Btn title={p.logoV ? 'تغيير اللوجو' : 'إضافة لوجو'} variant="soft" icon="camera" onPress={choose} loading={busy} />
          {!!p.logoV && <Btn title="حذف اللوجو" variant="ghost" onPress={() => run(null)} />}
        </View>
      </View>
    </View>
  );
}
