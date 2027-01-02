import React, { useMemo, useState } from 'react';
import { View, Pressable, ScrollView, TextInput, useWindowDimensions, Platform } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore, useMe } from '../lib/store';
import { useMascotCfg } from './MascotHome';
import { C, shadow } from '../lib/theme';
import { T, Icon } from '../components/ui';
import { TYPES, money, typeKeys, serviceDefs, isoDay } from '../lib/format';
import { providerCoverUrl, providerLogoUrl } from '../lib/api';
import type { Provider } from '../lib/types';
import { BannerSlot } from './Banners';
import { useHomeTexts } from './HomeTexts';

/**
 * Home themes the owner picks from the control panel (settings.homeTheme).
 * Each one is a fixed design: the order, colours, icon shapes, banners, chips and cards are exactly the design he approved.
 * Only the data is live: real places, real pictures, real fees, real ratings (a place with no rating shows no stars).
 */

export type HomeThemeId = 'green' | 'green_rating' | 'green_cream' | 'gold' | 'dark';
export const HOME_THEMES: { id: HomeThemeId; name: string; desc: string }[] = [
  { id: 'green', name: 'أخضر فاتح', desc: 'هيدر جرافيك أخضر، أيقونات مربعة ملوّنة، بانر مسابقة، وكروت متاجر' },
  { id: 'green_rating', name: 'أخضر فاتح + تقييم ورسوم', desc: 'نفس الشكل، ومعاه تقييم بالنجوم ورسوم التوصيل على الكارت' },
  { id: 'green_cream', name: 'أخضر فاتح بخلفية كريمي', desc: 'نفس الشكل بخلفية كريمي وأيقونات أغمق' },
  { id: 'gold', name: 'ذهبي كريمي', desc: 'لوجو ذهبي، كروت أقسام ٢×٢، وبانر صنّاع أبيس ذهبي' },
  { id: 'dark', name: 'أخضر غامق وجسم كريمي', desc: 'هيدر غامق، بانر بصورة، ٥ أيقونات دائرية، وبانر مسابقة' },
];

/** المناسبات: الشكل الموسمي اللي المالك بيشغّله بنفسه أو بتواريخ، وبيتطبق فوق أي ثيم من الخمسة. */
export type OccasionId = 'newyear' | 'ramadan' | 'eid' | 'abis';
export const OCCASION_LOOKS: Record<OccasionId, { name: string; badge: string; greeting: string; sub: string; promo: string; top: string; top2: string; body: string; accent: string; accentInk: string }> = {
  newyear: { name: 'رأس السنة', badge: 'رأس السنة', greeting: 'كل سنة وأنت طيب', sub: 'أول طلب في السنة الجديدة يوصلك ببلاش', promo: 'خصم ٢٥٪ على أول طلب في رأس السنة', top: '#0B1B3A', top2: '#16305C', body: '#F4F6FB', accent: '#F2C14E', accentInk: '#1A1A1A' },
  ramadan: { name: 'شهر رمضان', badge: 'شهر رمضان', greeting: 'رمضان كريم', sub: 'سحور وإفطار يوصلك لحد بابك', promo: 'خصم ٢٥٪ على أول طلب في رمضان', top: '#1B0F3B', top2: '#33206B', body: '#F7F3EA', accent: '#F2C14E', accentInk: '#1A1A1A' },
  eid: { name: 'العيد', badge: 'العيد', greeting: 'عيد سعيد', sub: 'كل حاجة العيد توصلك قبل ما تنزل', promo: 'خصم ٢٥٪ على أول طلب في العيد', top: '#0E5A3A', top2: '#12805A', body: '#F5F7F2', accent: '#F2C14E', accentInk: '#1A1A1A' },
  abis: { name: 'عيد أطلب أبيس', badge: 'عيد أطلب أبيس', greeting: 'سنة معاك وبنكبر معاك', sub: 'عروض وخصومات في كل أقسام أبيس على مدار اليوم', promo: 'خصم ٢٥٪ على أول طلب في عيد أطلب أبيس', top: '#00211A', top2: '#04302A', body: '#F3F4EE', accent: '#F2B51D', accentInk: '#1A1A1A' },
};

/** الشكل الموسمي الشغال دلوقتي: مفتاح المالك، أو بين تاريخين، أو ?occ= في المعاينة. مفيش = الثيم العادي زي ما هو */
export function useOccasion() {
  const { db } = useStore();
  const o: any = (db.settings as any).occasion || null;
  let forced = '';
  try { forced = (Platform.OS === 'web' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('occ')) || ''; } catch { forced = ''; }
  const id = (forced || (o && o.id) || '') as OccasionId;
  if (!id || !OCCASION_LOOKS[id]) return null;
  if (!forced) {
    if (!o || !o.on) return null;
    const today = isoDay(new Date());
    if (o.from && today < o.from) return null;
    if (o.to && today > o.to) return null;
  }
  const look = OCCASION_LOOKS[id];
  return { id, ...look, greeting: (o && o.greeting) || look.greeting, promo: (o && o.promo) || look.promo };
}

const OccBadge = ({ occ }: { occ: any }) => (occ ? (
  <View style={{ alignSelf: 'flex-end', backgroundColor: occ.accent, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 4, marginBottom: 6 }}>
    <T size={10.5} w="bold" color={occ.accentInk}>{occ.badge}</T>
  </View>
) : null);

const OccPromo = ({ occ }: { occ: any }) => (occ && occ.promo ? (
  <View style={{ marginHorizontal: 14, marginTop: 12, backgroundColor: occ.accent, borderRadius: 18, padding: 14 }}>
    <T size={13} w="black" color={occ.accentInk}>{occ.promo}</T>
    <T size={10} color="rgba(0,0,0,.6)" style={{ marginTop: 3 }}>العرض ساري طول المناسبة</T>
  </View>
) : null);

const MASCOT = require('../assets/mascot/pose_2.webp');

/**
 * الماسكوت على الثيمات الخمسة: نفس إعدادات المالك (ظهور/إخفاء، المقاس، الإطار) اللي بيظبطها من اللوحة.
 * لو الإعداد «مخفي» أو المكان «شريط سفلي» مش بتترسم هنا (الشريط السفلي ليه مكانه في MascotDock).
 */
function ThemeMascot({ base = 84 }: { base?: number }) {
  const { enabled, size, frame, placement } = useMascotCfg();
  if (!enabled || placement === 'dock') return null;
  // the theme's own size is the design size at the default 72; the owner's slider scales it
  const h = Math.max(44, Math.round(base * (size / 72)));
  const w = Math.round(h * 0.78);
  return (
    <View style={{ width: w, height: h, borderRadius: frame === 'disc' ? 999 : frame === 'ring' ? 18 : 0, overflow: 'hidden', backgroundColor: frame === 'disc' ? '#fff' : 'transparent', borderWidth: frame === 'ring' ? 2 : 0, borderColor: GOLD, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Image source={MASCOT} style={{ width: '100%', height: '100%' }} contentFit="contain" />
    </View>
  );
}
const LOGO = require('../assets/images/home/logo-design.png');

const ICON_BY_KEY: Record<string, string> = {
  restaurant: 'restaurant', supermarket: 'cart', pharmacy: 'medkit', clinic: 'pulse',
  store: 'storefront', maker: 'color-palette', lab: 'flask', rides: 'car', errand: 'bicycle-sport',
};
const COLOR_BY_KEY: Record<string, string> = {
  restaurant: '#EE7A2B', supermarket: '#12A594', pharmacy: '#E8457E', maker: '#7A3FC0',
  rides: '#E7A007', lab: '#1FA3C7', clinic: '#E23B3B', store: '#2F6FD1',
};
const ORDER_BY_KEY = ['restaurant', 'supermarket', 'pharmacy', 'maker', 'rides', 'lab', 'clinic', 'store'];

const GREEN = '#0E7A4F';
const GREEN_DEEP = '#0A5C3C';
const GOLD = '#F2B51D';
const GOLD_DEEP = '#C98F0A';
const GOLD_INK = '#8A5A00'; // darker gold for text/icons on light surfaces (contrast >= 5:1)
const CREAM = '#FBF6E8';
const INK = '#0B2B20';

type Cat = { key: string; label: string; icon: string; color: string };

function useHome() {
  const { db, cart } = useStore();
  const me = useMe()!;
  const provs = db.providers.filter((p) => p.status === 'active');
  const cats: Cat[] = useMemo(() => {
    const live = typeKeys().filter((k) => {
      const d = serviceDefs().find((x) => x.key === k);
      return !d || (d.active && d.showHome);
    }) as string[];
    const keys = [...live];
    if (db.settings.features?.rides) keys.push('rides');
    const sorted = [...keys].sort((a, b) => {
      const ia = ORDER_BY_KEY.indexOf(a); const ib = ORDER_BY_KEY.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    return sorted.slice(0, 8).map((k) => ({
      key: k,
      label: k === 'rides' ? 'مشاوير' : TYPES[k].label,
      icon: ICON_BY_KEY[k] || TYPES[k].icon || 'pricetag',
      color: COLOR_BY_KEY[k] || TYPES[k].color || GREEN,
    }));
  }, [db.settings.features]);
  const cartCount = cart.reduce((s, l) => s + l.qty, 0);
  const nearby = me.regionId ? provs.filter((p) => p.regionId === me.regionId) : provs;
  return { db, me, provs, cats, cartCount, nearby: nearby.length ? nearby : provs };
}

function typeLabel(p: Provider) {
  return p.specialty || TYPES[p.type]?.single || TYPES[p.type]?.label || 'متجر';
}
function feeLine(p: Provider) {
  return Number(p.deliveryFee) > 0 ? `${money(p.deliveryFee)} ج.م توصيل` : 'توصيل مجاني';
}
function hasRating(p: Provider) {
  return Number(p.ratingCount || 0) > 0 && Number(p.rating) > 0;
}
function photo(p: Provider) {
  return providerCoverUrl(p) || providerLogoUrl(p) || '';
}

/* ---------- shared bits ---------- */

function Stars({ n }: { n: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <Icon name="star" size={10} color={GOLD_INK} />
      <T size={10} w="bold" color={GOLD_INK}>{n.toFixed(1)}</T>
    </View>
  );
}

function StoreCard({ p, onPress, variant, badges }: { p: Provider; onPress: () => void; variant: 'green' | 'rating' | 'gold'; badges?: Record<string, string> }) {
  const BADGE_FREE = (badges && badges.free) || 'توصيل مجاني';
  const BADGE_FEATURED = (badges && badges.featured) || 'الأكثر طلبًا';
  const uri = photo(p);
  const free = Number(p.deliveryFee) <= 0;
  const badge = free ? BADGE_FREE : p.featured ? BADGE_FEATURED : '';
  const badgeBg = free ? GREEN : GOLD_DEEP;
  return (
    <Pressable onPress={onPress} style={{ width: '48.5%', marginBottom: 12 }}>
      <View style={{ backgroundColor: '#fff', borderRadius: 16, overflow: 'hidden', ...shadow }}>
        <View style={{ height: 92, backgroundColor: C.greenSoft }}>
          {!!uri && <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={200} priority="low" />}
          {!uri && <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name={ICON_BY_KEY[p.type] || 'storefront'} size={30} color={C.green} /></View>}
          {!!badge && (
            <View style={{ position: 'absolute', top: 7, right: 7, backgroundColor: badgeBg, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 3 }}>
              <T size={8.5} w="bold" color="#fff">{badge}</T>
            </View>
          )}
          {variant === 'gold' && (
            <View style={{ position: 'absolute', top: 7, left: 7, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,.92)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="heart-outline" size={13} color={GOLD_INK} />
            </View>
          )}
          {variant !== 'green' && hasRating(p) && (
            <View style={{ position: 'absolute', bottom: 7, left: 7, backgroundColor: 'rgba(255,255,255,.95)', borderRadius: 9, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Stars n={Number(p.rating)} />
            </View>
          )}
        </View>
        <View style={{ padding: 9 }}>
          <T size={13.5} w="bold" color={INK} numberOfLines={1}>{p.name}</T>
          <T size={9.5} w="semi" color={C.sub} numberOfLines={1} style={{ marginTop: 1 }}>{typeLabel(p)}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 5 }}>
            <Icon name="time-outline" size={11} color={C.sub} />
            <T size={9.5} w="semi" color={C.sub}>{p.eta || '٢٥-٤٠ دقيقة'}</T>
            <T size={9.5} w="bold" color={p.open ? GREEN : C.red}>{p.open ? '· مفتوح' : '· مقفول'}</T>
          </View>
          {variant !== 'green' && (
            <T size={9.5} w="bold" color={free ? GREEN : GOLD_INK} style={{ marginTop: 4 }}>{feeLine(p)}</T>
          )}
        </View>
      </View>
    </Pressable>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 20, paddingHorizontal: 6, paddingVertical: 8, backgroundColor: on ? GREEN : '#fff', borderWidth: 1, borderColor: on ? GREEN : '#E4E8E2' }}>
      <View style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: on ? GOLD : '#D6DBD6' }} />
      <T size={11.5} w="bold" color={on ? '#fff' : '#3C4A43'}>{label}</T>
    </Pressable>
  );
}

function SectionRow({ title, link, onLink }: { title: string; link: string; onLink: () => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginTop: 18, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        <View style={{ width: 4, height: 17, borderRadius: 2, backgroundColor: GOLD }} />
        <T size={16} w="black" color={INK}>{title}</T>
      </View>
      <Pressable onPress={onLink} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
        <T size={11} w="bold" color={C.sub}>{link}</T>
        <Icon name="chevron-back" size={13} color={C.sub} />
      </Pressable>
    </View>
  );
}

/* ---------- theme 1/3/4 : green header, coloured square services ---------- */

function GreenHome({ theme, navigation }: { theme: HomeThemeId; navigation: any }) {
  const { db, me, cats, nearby } = useHome();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cream = theme === 'green_cream';
  const rating = theme !== 'green';
  const bg = cream ? CREAM : '#F3F4EE';
  const [chip, setChip] = useState(0);
  const [q, setQ] = useState('');
  const texts = useHomeTexts();
  const chips = texts.chips.filter((c) => ['offers', 'fast', 'top', 'free'].includes(c.id)).slice(0, 4);
  const occ = useOccasion();
  const chipId = chips[chip]?.id || 'all';
  const list = useMemo(() => {
    let xs = [...nearby];
    if (chipId === 'free') xs = xs.filter((p) => Number(p.deliveryFee) <= 0);
    if (chipId === 'top') xs = xs.sort((a, b) => Number(b.featured) - Number(a.featured));
    if (chipId === 'fast') xs = xs.filter((p) => p.open);
    if (chipId === 'best') xs = xs.sort((a, b) => Number(b.rating) - Number(a.rating));
    const s = q.trim();
    if (s) xs = xs.filter((p) => p.name.includes(s) || typeLabel(p).includes(s));
    return xs.slice(0, 8);
  }, [nearby, chipId, q]);
  const area = me.regionName || 'أبيس التمنيات';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: bg }} contentContainerStyle={{ paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
      <View style={{ backgroundColor: GREEN_DEEP }}>
        <LinearGradient colors={occ ? [occ.top, occ.top2] : cream ? ['#0E7A4F', '#0A5C3C', '#0B6B45'] : ['#12A05E', '#0E7A4F', '#0A5C3C']} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ paddingTop: insets.top + 8, paddingBottom: 46, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' }}>
          <View pointerEvents="none" style={{ position: 'absolute', top: -40, right: -30, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,.06)' }} />
          <View pointerEvents="none" style={{ position: 'absolute', bottom: -30, left: -40, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(255,255,255,.05)' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
            <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,.16)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, maxWidth: width * 0.52 }}>
              <Icon name="location" size={14} color={GOLD} />
              <View style={{ flex: 1 }}>
                <T size={8.5} w="semi" color="#D8F0E2">التوصيل إلى</T>
                <T size={11} w="bold" color="#fff" numberOfLines={1}>{area}</T>
              </View>
              <Icon name="chevron-down" size={13} color="#fff" />
            </Pressable>
            <Image source={LOGO} style={{ width: 120, height: 61 }} contentFit="contain" />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 16, marginTop: 4 }}>
            <View style={{ flex: 1, paddingRight: 4 }}>
              <OccBadge occ={occ} />
              <T size={21} w="black" color={GOLD} align="right">{occ ? occ.greeting : 'أهلاً بيك في أبيس'}</T>
              <T size={11} w="semi" color="#D8F0E2" align="right" style={{ marginTop: 3 }}>{occ ? occ.sub : 'كل احتياجاتك من أبيس، توصلها لحد بابك'}</T>
            </View>
            <ThemeMascot base={92} />
          </View>
        </LinearGradient>
        <View style={{ height: 6, backgroundColor: GOLD }} />
      </View>

      <View style={{ marginTop: -30, marginHorizontal: 14, backgroundColor: '#fff', borderRadius: 26, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 5, ...shadow }}>
        <View style={{ paddingHorizontal: 8 }}><Icon name="search" size={20} color={GREEN} /></View>
        <TextInput value={q} onChangeText={setQ} placeholder="دور على مطعم، صيدلية، أو أي حاجة..." placeholderTextColor="#9AA6A0" style={{ flex: 1, textAlign: 'right', paddingHorizontal: 4, fontSize: 12.5, color: INK, fontFamily: 'Cairo_600SemiBold' }} />
        <Pressable onPress={() => navigation.navigate('Category', { type: cats[0]?.key })} style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: '#EE8A2B', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="options" size={19} color="#fff" />
        </Pressable>
      </View>

      <SectionRow title="خدماتنا" link="كل الخدمات" onLink={() => navigation.navigate('Categories')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 14, justifyContent: 'space-between', rowGap: 12 }}>
        {cats.map((c) => (
          <Pressable key={c.key} onPress={() => navigation.navigate('Category', { type: c.key })} style={{ width: '23.2%', alignItems: 'center' }}>
            <View style={{ width: 66, height: 66, borderRadius: 20, backgroundColor: cream ? c.color : c.color, alignItems: 'center', justifyContent: 'center', ...shadow }}>
              <Icon name={c.icon} size={30} color="#fff" />
            </View>
            <T size={10} w="bold" color={cream ? INK : '#3C4A43'} align="center" numberOfLines={1} style={{ marginTop: 6 }}>{c.label}</T>
          </Pressable>
        ))}
      </View>

      <View style={{ marginTop: 4 }}><BannerSlot slot="hero" screen="home" big onPress={() => navigation.navigate('Categories')} /></View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 14 }}>
        {chips.map((c, i) => (
          <Chip key={c.id} label={c.label} on={chip === i} onPress={() => setChip(i)} />
        ))}
      </ScrollView>

      <SectionRow title="قريب منك" link="عرض الكل" onLink={() => navigation.navigate('AllProviders')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 14 }}>
        {list.map((p) => (
          <StoreCard key={p.id} p={p} badges={texts.badges} variant={rating ? 'rating' : 'green'} onPress={() => navigation.navigate('Provider', { id: p.id })} />
        ))}
      </View>
      {!list.length && <T size={12} color={C.sub} align="center" style={{ marginTop: 20 }}>مفيش حاجة مطابقة للفلتر ده دلوقتي</T>}
      <OccPromo occ={occ} />
      {!!db.settings.announcement && (
        <View style={{ marginHorizontal: 14, marginTop: 8, backgroundColor: C.goldSoft, borderRadius: 14, padding: 11, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="megaphone" size={17} color={GOLD_INK} />
          <T size={11.5} w="semi" color={GOLD_INK} style={{ flex: 1 }}>{db.settings.announcement}</T>
        </View>
      )}
    </ScrollView>
  );
}

/* ---------- theme 2 : gold / cream ---------- */

function GoldHome({ navigation }: { navigation: any }) {
  const { db, me, cats, nearby } = useHome();
  const insets = useSafeAreaInsets();
  const [chip, setChip] = useState(0);
  const [q, setQ] = useState('');
  const texts = useHomeTexts();
  const chips = texts.chips.filter((c) => ['all', 'free', 'fast', 'best', 'top'].includes(c.id)).slice(0, 4);
  const occ = useOccasion();
  const chipId = chips[chip]?.id || 'all';
  const list = useMemo(() => {
    let xs = [...nearby];
    if (chipId === 'free') xs = xs.filter((p) => Number(p.deliveryFee) <= 0);
    if (chipId === 'fast') xs = xs.filter((p) => p.open);
    if (chipId === 'best') xs = xs.sort((a, b) => Number(b.rating) - Number(a.rating));
    if (chipId === 'top') xs = xs.sort((a, b) => Number(b.featured) - Number(a.featured));
    const s = q.trim();
    if (s) xs = xs.filter((p) => p.name.includes(s) || typeLabel(p).includes(s));
    return xs.slice(0, 8);
  }, [nearby, chip, q]);
  const area = me.regionName || 'أبيس التمنيات';

  return (
    <ScrollView style={{ flex: 1, backgroundColor: CREAM }} contentContainerStyle={{ paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
      <LinearGradient colors={occ ? [occ.top, occ.top2] : ['#FDF7E6', '#F8EDD3']} style={{ paddingTop: insets.top + 6, paddingBottom: 14, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
          {/* the gold logo needs a dark plate on the light themes, otherwise it barely reads on cream */}
          <View style={{ backgroundColor: '#0B2B20', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 3 }}>
            <Image source={LOGO} style={{ width: 96, height: 44 }} contentFit="contain" />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable onPress={() => navigation.navigate('Cart')} style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow }}>
              <Icon name="cart-outline" size={19} color={GOLD_INK} />
            </Pressable>
            <Pressable onPress={() => navigation.navigate('Notifications')} style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow }}>
              <Icon name="notifications-outline" size={19} color={GOLD_INK} />
            </Pressable>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 16, marginTop: 2 }}>
          <ThemeMascot base={84} />
          <View style={{ flex: 1, paddingLeft: 4 }}>
            <Pressable style={{ alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#fff', borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5 }}>
              <Icon name="chevron-down" size={12} color={GOLD_INK} />
              <T size={10} w="bold" color={INK}>التوصيل إلى: {area}</T>
              <Icon name="location" size={13} color={GOLD_INK} />
            </Pressable>
            <OccBadge occ={occ} />
            <T size={20} w="black" color={occ ? occ.accent : '#3E2F06'} align="right" style={{ marginTop: 6 }}>{occ ? occ.greeting : 'اطلب اللي نفسك فيه'}</T>
            <T size={12} w="semi" color={occ ? "#FFFFFF" : "#8A6D1F"} align="right" style={{ marginTop: 2 }}>{occ ? occ.sub : 'مطاعم ومحلات وصيدليات من أبيس لباب بيتك'}</T>
          </View>
        </View>
        <View style={{ marginTop: 12, marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 22, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, paddingVertical: 5, ...shadow }}>
          <View style={{ paddingHorizontal: 8 }}><Icon name="search" size={19} color={GOLD_INK} /></View>
          <TextInput value={q} onChangeText={setQ} placeholder="دور على مطعم أو أكلة أو محل..." placeholderTextColor="#A99B78" style={{ flex: 1, textAlign: 'right', paddingHorizontal: 4, fontSize: 12.5, color: INK, fontFamily: 'Cairo_600SemiBold' }} />
          <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="options" size={18} color="#fff" />
          </View>
        </View>
      </LinearGradient>

      <SectionRow title="أقسامنا" link="كل الأقسام" onLink={() => navigation.navigate('Categories')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 14, rowGap: 10 }}>
        {cats.slice(0, 4).map((c) => (
          <Pressable key={c.key} onPress={() => navigation.navigate('Category', { type: c.key })} style={{ width: '48.5%', backgroundColor: '#fff', borderRadius: 18, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8, ...shadow }}>
            <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: c.color + '18', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={c.icon} size={23} color={c.color} />
            </View>
            <View style={{ flex: 1 }}>
              <T size={12} w="black" color={INK} numberOfLines={1}>{c.label}</T>
              <T size={8.5} w="semi" color={C.sub} numberOfLines={1}>{(texts.svc[c.key] || serviceDefs().find((x) => x.key === c.key)?.tagline || 'اطلب دلوقتي').slice(0, 26)}</T>
            </View>
          </Pressable>
        ))}
      </View>

      <BannerSlot slot="makers" screen="home" onPress={() => navigation.navigate('Category', { type: 'maker' })} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 14 }}>
        {chips.map((c, i) => (
          <Chip key={c.id} label={c.label} on={chip === i} onPress={() => setChip(i)} />
        ))}
      </ScrollView>

      <SectionRow title="قريب منك" link="عرض الكل" onLink={() => navigation.navigate('AllProviders')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 14 }}>
        {list.map((p) => (
          <StoreCard key={p.id} p={p} badges={texts.badges} variant="gold" onPress={() => navigation.navigate('Provider', { id: p.id })} />
        ))}
      </View>
      {!list.length && <T size={12} color={C.sub} align="center" style={{ marginTop: 20 }}>مفيش حاجة مطابقة للفلتر ده دلوقتي</T>}
      <OccPromo occ={occ} />
      {!!db.settings.announcement && (
        <View style={{ marginHorizontal: 14, marginTop: 8, backgroundColor: '#FFF3CF', borderRadius: 14, padding: 11, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="megaphone" size={17} color={GOLD_INK} />
          <T size={11.5} w="semi" color={GOLD_INK} style={{ flex: 1 }}>{db.settings.announcement}</T>
        </View>
      )}
    </ScrollView>
  );
}

/* ---------- theme 5 : dark green header, cream body ---------- */

function DarkHome({ navigation }: { navigation: any }) {
  const { db, me, cats, nearby } = useHome();
  const texts = useHomeTexts();
  const insets = useSafeAreaInsets();
  const occ = useOccasion();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    let xs = [...nearby];
    const s = q.trim();
    if (s) xs = xs.filter((p) => p.name.includes(s) || typeLabel(p).includes(s));
    return xs;
  }, [nearby, q]);
  const area = me.regionName || 'أبيس التمنيات';
  const wide = list[0];
  const rest = list.slice(0, 6);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: CREAM }} contentContainerStyle={{ paddingBottom: 28 }} showsVerticalScrollIndicator={false}>
      <View style={{ backgroundColor: '#06231A' }}>
        <LinearGradient colors={occ ? [occ.top, occ.top2] : ['#0A3B29', '#06231A']} style={{ paddingTop: insets.top + 6, paddingBottom: 40, borderBottomLeftRadius: 30, borderBottomRightRadius: 30 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => navigation.navigate('Cart')} style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: 'rgba(255,255,255,.12)', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="cart-outline" size={19} color="#fff" />
              </Pressable>
              <Pressable onPress={() => navigation.navigate('Notifications')} style={{ width: 38, height: 38, borderRadius: 13, backgroundColor: 'rgba(255,255,255,.12)', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="notifications-outline" size={19} color="#fff" />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <T size={20} w="black" color={GOLD}>أطلب أبيس</T>
              <ThemeMascot base={44} />
            </View>
          </View>
          <Pressable style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, paddingHorizontal: 16, marginTop: 6 }}>
            <T size={10.5} w="semi" color="#CFE0D6">التوصيل إلى: {area}</T>
            <Icon name="location" size={13} color={GOLD} />
          </Pressable>
          <View style={{ marginTop: 10, marginHorizontal: 16, backgroundColor: '#fff', borderRadius: 22, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5, paddingVertical: 5 }}>
            <View style={{ paddingHorizontal: 8 }}><Icon name="search" size={19} color={GREEN} /></View>
            <TextInput value={q} onChangeText={setQ} placeholder="دور على مطعم أو أكلة أو محل" placeholderTextColor="#9AA6A0" style={{ flex: 1, textAlign: 'right', paddingHorizontal: 4, fontSize: 12.5, color: INK, fontFamily: 'Cairo_600SemiBold' }} />
            <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: '#0E7A4F', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="options" size={18} color="#fff" />
            </View>
          </View>
        </LinearGradient>
      </View>

      <View style={{ marginTop: -26 }}><BannerSlot slot="hero" screen="home" big onPress={() => navigation.navigate('Categories')} /></View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 12, marginTop: 16 }}>
        {cats.slice(0, 5).map((c) => (
          <Pressable key={c.key} onPress={() => navigation.navigate('Category', { type: c.key })} style={{ alignItems: 'center', width: '19%' }}>
            <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFF6E0', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#F0E2BE' }}>
              <Icon name={c.icon} size={24} color={c.color} />
            </View>
            <T size={9.5} w="bold" color={INK} align="center" numberOfLines={1} style={{ marginTop: 5 }}>{c.label}</T>
          </Pressable>
        ))}
      </View>

      <SectionRow title="قريب منك" link="عرض الكل" onLink={() => navigation.navigate('AllProviders')} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingHorizontal: 14 }}>
        {rest.slice(0, 4).map((p) => (
          <StoreCard key={p.id} p={p} badges={texts.badges} variant="rating" onPress={() => navigation.navigate('Provider', { id: p.id })} />
        ))}
      </View>

      <BannerSlot slot="makers" screen="home" onPress={() => navigation.navigate('Category', { type: 'maker' })} />

      {!!wide && (
        <Pressable onPress={() => navigation.navigate('Provider', { id: wide.id })} style={{ marginHorizontal: 14, marginTop: 12, backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', flexDirection: 'row', ...shadow }}>
          <View style={{ flex: 1, padding: 12 }}>
            <T size={13} w="black" color={INK} numberOfLines={1}>{wide.name}</T>
            <T size={9.5} w="semi" color={C.sub} numberOfLines={1} style={{ marginTop: 2 }}>{typeLabel(wide)}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
              {hasRating(wide) && <Stars n={Number(wide.rating)} />}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Icon name="time-outline" size={11} color={C.sub} />
                <T size={9.5} w="semi" color={C.sub}>{wide.eta || '٢٥-٤٠ دقيقة'}</T>
              </View>
              <T size={9.5} w="bold" color={Number(wide.deliveryFee) <= 0 ? GREEN : GOLD_INK}>{feeLine(wide)}</T>
            </View>
          </View>
          <View style={{ width: 120, height: 96 }}>
            {!!photo(wide) && <Image source={{ uri: photo(wide) }} style={{ width: '100%', height: '100%' }} contentFit="cover" />}
          </View>
        </Pressable>
      )}
      <OccPromo occ={occ} />
      {!!db.settings.announcement && (
        <View style={{ marginHorizontal: 14, marginTop: 12, backgroundColor: '#FFF3CF', borderRadius: 14, padding: 11, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="megaphone" size={17} color={GOLD_INK} />
          <T size={11.5} w="semi" color={GOLD_INK} style={{ flex: 1 }}>{db.settings.announcement}</T>
        </View>
      )}
    </ScrollView>
  );
}

export function HomeTheme({ navigation, theme }: { navigation: any; theme: HomeThemeId }) {
  if (theme === 'gold') return <GoldHome navigation={navigation} />;
  if (theme === 'dark') return <DarkHome navigation={navigation} />;
  return <GreenHome theme={theme} navigation={navigation} />;
}

export function isHomeTheme(v?: string): v is HomeThemeId {
  return !!v && HOME_THEMES.some((t) => t.id === v);
}

/**
 * Preview builds only (EXPO_PUBLIC_PREVIEW_THEMES=1): ?ht=gold shows one theme without touching the saved setting.
 * The production build never sets that variable, so this reads as an empty string there.
 */
export function previewTheme(): string {
  if (process.env.EXPO_PUBLIC_PREVIEW_THEMES !== '1') return '';
  try {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('ht') || '';
  } catch { return ''; }
}
