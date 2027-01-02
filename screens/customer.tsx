import React, { useEffect, useMemo, useState } from 'react';
import { DeliveryPin } from '../components/Location';
import { MascotOnHeader, MascotBesideSearch, setMascotSpot, setMascotScroll, useSearchVoice } from '../components/MascotHome';
import { VehiclePicker } from '../components/Delivery';
import { OfferBadge, TodayOffers, ShopOfferTag } from '../components/Offers';
import { ShopRatingsSheet } from '../components/Ratings';
import { View, StyleSheet, FlatList, RefreshControl, Pressable, KeyboardAvoidingView, Platform, Text, Image, StatusBar } from 'react-native';
import { ScrollView } from '../components/KScroll';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { C, R, shadow } from '../lib/theme';
import {
  T, Icon, Logo, SearchBar, Card, Chip, Btn, Appear, EmojiBubble, Empty, Segmented, Stepper, Header, Field, SectionTitle,
  toast, IconBtn, Pill, openWhats, Sheet, confirmDialog,
} from '../components/ui';
import { ProviderCard, OrderCard, ApptCard } from '../components/Cards';
import { AreaTag } from '../components/Cards';
import { ProviderLogo } from '../components/Brand';
import { ClinicLabPanel } from '../components/Lab';
import { ProductPhoto } from '../components/Quote';
import { CouponBox } from '../components/Coupons';
import { ProductSheet } from '../components/ProductSheet';
import {
  useStore, useMe, placeRequestOrder, labRequest, cartAdd, cartDetails, placeOrder, placeCustomOrder, refresh, slotTaken, bookAppointment, requestClinicSlot, deliveryOpen, feeFor, kmInfoFor, premiumEstimate, useActingFor, setActingFor, cartClear } from '../lib/store';
import { pickImage, canPickImage } from '../lib/pickImage';
import { catIconUrl, providerCoverUrl, homeCoverUrl, apiGates } from '../lib/api';
import { HomeBlocksView, BlocksManager } from '../components/HomeBlocks';
import { saveHomeLayout } from '../lib/store';
import type { HomeShape } from '../lib/api';
import { PremiumBar } from '../components/Premium';
import { AdsCarousel } from '../components/Ads';
import { FavoritesRow, HeartButton } from '../components/Favorites';
import { MenuGallery } from '../components/Menu';
import { ClinicSetActions } from '../components/ClinicSchedule';
import { ShopChatButton } from '../components/Chat';
import { MyRxCard } from '../components/Rx';
import { RegionClosedBanner } from '../components/Regions';
import { AddressPicker } from '../components/AddressBook';
import { GroupOrderButton, useGroupLink, useSvcMeta, MarketOffersRow, SvcCover } from './extra';
import { svcImageUrl } from '../lib/api';
import { HomeNew, AddressSheet } from '../components/HomeNew';
import { HomeTheme, isHomeTheme, previewTheme } from '../components/HomeThemes';
import { RatingLine, useRatingStars } from '../components/Stars';
import { SchedulePicker } from '../components/Schedule';
import { PoolCard } from '../components/Pool';
import { VoiceRecorder } from '../components/Voice';
import { TYPES, money, SPECIALTIES, SPEC_EMOJI, isoDay, dayName, ALL_SLOTS, isBooking, isLab, isMakerTpl, isRequestOnly, typeKeys, serviceDefs, errandDef } from '../lib/format';
import { LabCardActions } from '../components/Lab';
import { ProviderType, Provider, Product } from '../lib/types';

const useRefresh = () => {
  const [r, setR] = useState(false);
  return {
    refreshing: r,
    onRefresh: async () => {
      setR(true);
      await refresh();
      setR(false);
    },
  };
};
export const useRC = () => {
  const { refreshing, onRefresh } = useRefresh();
  return <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.gold} colors={[C.gold]} />;
};

/* ---------------- Home ---------------- */
const DEFAULT_ICONS: Record<string, any> = {
  restaurant: require('../assets/images/home/ic_restaurant.png'),
  supermarket: require('../assets/images/home/ic_supermarket.png'),
  pharmacy: require('../assets/images/home/ic_pharmacy.png'),
  clinic: require('../assets/images/home/ic_clinic.png'),
  lab: require('../assets/images/home/ic_lab.png'),
  store: require('../assets/images/home/ic_store.png'),
};
/** The extra services (makers, errands) as wide cards in the same style as the tiles above: white, soft shadow, cream circle for the picture, green arrow button. */
function WideCard({ emoji, art, imageUri, title, sub, onPress, tint }: { emoji: string; art?: any; imageUri?: string; title: string; sub: string; onPress: () => void; tint?: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ backgroundColor: '#fff', borderRadius: 26, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 12, ...shadow }, pressed && { transform: [{ scale: 0.98 }] }]}>
      <View style={{ width: art && !imageUri ? 76 : 66, height: art && !imageUri ? 76 : 66, borderRadius: 38, backgroundColor: imageUri ? (tint || '#FFF3D2') : 'transparent', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {imageUri ? <Image source={{ uri: imageUri }} style={{ width: 66, height: 66 }} resizeMode="cover" /> : art ? <Image source={art} style={{ width: 76, height: 76 }} resizeMode="contain" /> : <Text style={{ fontSize: 34 }}>{emoji}</Text>}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T w="black" size={16.5}>{title}</T>
        <T size={12} color={C.sub} numberOfLines={2}>{sub}</T>
      </View>
      <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: C.dark, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="arrow-back" size={19} color={C.gold} />
      </View>
    </Pressable>
  );
}
/** the names on the home tiles, exactly as in the owner's design */
// shorter names for the home grid, used ONLY while the owner has not renamed the service (a name he typed always wins)
const HOME_NAMES: Record<string, { from: string; short: string }> = { clinic: { from: 'حجز العيادات', short: 'العيادات' }, lab: { from: 'المعامل والتحاليل', short: 'المعامل والتحاليل' } };
const homeName = (k: string, label: string) => (HOME_NAMES[k] && HOME_NAMES[k].from === label ? HOME_NAMES[k].short : label);
/** one service icon of the grid, in the shape the owner chose: tile (default), rect, wide, round or text */
function SvcIcon({ k, i, shape, row, closed, cols, onPress }: { k: string; i: number; shape: string; row?: boolean; closed?: boolean; cols?: 3 | 4; onPress: () => void }) {
  const { db } = useStore();
  const def = serviceDefs().find((x) => x.key === k);
  const sz = def?.size || 'small';
  const label = homeName(k, TYPES[k].label);
  const uploaded = (db.settings.catIconV?.[k] || 0) > 0;
  const art = (fill: boolean) => uploaded
    ? <Image source={{ uri: catIconUrl(k, db.settings.catIconV![k]) }} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, width: '100%', height: '100%' } as any} resizeMode="contain" />
    : DEFAULT_ICONS[k]
    ? <Image source={DEFAULT_ICONS[k]} style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, width: '100%', height: '100%' } as any} resizeMode="contain" />
    : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><View style={{ height: '97%', aspectRatio: 1, borderRadius: 999, backgroundColor: '#FFF1CC', alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: fill ? 40 : 24 }}>{TYPES[k].emoji}</Text></View></View>;
  const lock = closed ? <View style={{ position: 'absolute', top: 4, left: 4, backgroundColor: C.red, borderRadius: 9, paddingHorizontal: 6, paddingVertical: 1 }}><T size={9.5} w="black" color="#fff">مقفول</T></View> : null;
  const pressStyle = ({ pressed }: any) => pressed && { transform: [{ scale: 0.96 }] };
  const wrapW: any = row ? { width: shape === 'wide' ? 250 : shape === 'rect' ? 150 : shape === 'round' ? 82 : shape === 'text' ? undefined : 112 } : { width: shape === 'wide' ? '100%' : shape === 'rect' ? '48%' : shape === 'round' ? '22%' : shape === 'text' ? undefined : cols === 4 ? '22.6%' : cols === 3 ? '31.2%' : sz === 'large' ? '21%' : sz === 'medium' ? '26%' : '31.2%' };
  let body: React.ReactNode;
  if (shape === 'round') body = (
    <Pressable onPress={onPress} style={(p) => [{ alignItems: 'center', gap: 4 }, pressStyle(p)]}>
      <View style={{ width: '100%', aspectRatio: 1, borderRadius: 999, backgroundColor: '#fff', overflow: 'hidden', padding: 6, ...shadow }}>{art(false)}</View>
      <T w="black" size={11.5} align="center" numberOfLines={2}>{label}</T>{lock}
    </Pressable>
  );
  else if (shape === 'text') body = (
    <Pressable onPress={onPress} style={(p) => [{ backgroundColor: C.dark, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 20, ...shadow }, pressStyle(p)]}>
      <T w="black" size={14} color={C.gold}>{label}</T>{lock}
    </Pressable>
  );
  else if (shape === 'rect') body = (
    <Pressable onPress={onPress} style={(p) => [{ backgroundColor: '#fff', borderRadius: 20, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, height: 64, ...shadow }, pressStyle(p)]}>
      <View style={{ width: 52, height: 40 }}>{art(false)}</View>
      <T w="black" size={13.5} numberOfLines={2} style={{ flex: 1 }}>{label}</T>{lock}
    </Pressable>
  );
  else if (shape === 'wide') body = (
    <Pressable onPress={onPress} style={(p) => [{ backgroundColor: '#fff', borderRadius: 24, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, ...shadow }, pressStyle(p)]}>
      <View style={{ width: 84, aspectRatio: 738 / 444 }}>{art(false)}</View>
      <T w="black" size={17} style={{ flex: 1 }} numberOfLines={2}>{label}</T>
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.dark, alignItems: 'center', justifyContent: 'center' }}><Icon name="arrow-back" size={17} color={C.gold} /></View>{lock}
    </Pressable>
  );
  else body = (
    <Pressable onPress={onPress} style={(p) => [{ backgroundColor: '#fff', borderRadius: 24, overflow: 'hidden', alignItems: 'center', gap: 3, paddingTop: 5, paddingBottom: 10, ...shadow }, pressStyle(p)]}>
      <View style={{ width: '100%', aspectRatio: 738 / 480 }}>{art(true)}</View>
      <T w="black" size={sz === 'large' ? 10 : sz === 'medium' ? 11 : 13} align="center" numberOfLines={2}>{label}</T>{lock}
    </Pressable>
  );
  return <Appear i={i} style={wrapW}>{body}</Appear>;
}
/** which services the owner has closed for new orders right now (refreshed every minute) */
function useGates(): Record<string, { message: string; until: number | null }> {
  const [g, setG] = useState<Record<string, { message: string; until: number | null }>>({});
  useEffect(() => {
    let live = true;
    const go = () => apiGates().then((r) => { if (live) setG((old) => (JSON.stringify(old) === JSON.stringify(r.closed || {}) ? old : r.closed || {})); }).catch(() => {});
    go(); const t = setInterval(go, 60000);
    return () => { live = false; clearInterval(t); };
  }, []);
  return g;
}
const rows3 = <X,>(l: X[]): X[][] => { const r: X[][] = []; for (let i = 0; i < l.length; i += 3) r.push(l.slice(i, i + 3)); return r; };

/** The owner's switch "homeNew" picks the new home; switched off, the old one below is shown exactly as before. */
/** The owner is ordering for a customer: a strip on top so the order can never be mistaken for his own. */
export function ActingForBanner() {
  const acting = useActingFor();
  if (!acting) return null;
  return (
    <Pressable onPress={() => confirmDialog({ title: 'إلغاء الطلب باسم العميل؟', message: `هيتم إلغاء الطلب باسم ${acting.name} وتفضل السلة زي ما هي.`, confirmText: 'إلغاء الطلب', onConfirm: () => { setActingFor(null); cartClear(); } })}
      style={{ backgroundColor: C.gold, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Icon name="person" size={15} color={C.dark} />
      <T w="bold" size={12.5} color={C.dark} style={{ flex: 1 }}>بتطلب لـ {acting.name} — {acting.phone}</T>
      <T w="bold" size={11.5} color={C.dark}>إلغاء</T>
    </Pressable>
  );
}
export function HomeScreen({ navigation }: any) {
  // the owner's design is now the only customer home (the "homeNew" layout was removed)
  // unless he picked one of the home themes from the control panel: then that design is the home, as he approved it
  const { db } = useStore();
  const ht = previewTheme() || (db.settings as any).homeTheme;
  if (isHomeTheme(ht)) return <HomeTheme navigation={navigation} theme={ht} />;
  return (
    <View style={{ flex: 1 }}>
      <ActingForBanner />
      <HomeOld navigation={navigation} />
    </View>
  );
}
/** The owner edits the home on the real home screen (tap a section: move, hide, change the icons' look, add an ad). */
export function HomeEditScreen({ navigation }: any) {
  return <HomeOld navigation={navigation} edit />;
}
const EDIT_LABEL: Record<string, string> = { ads: 'الإعلانات الرئيسية', today: 'عروض النهاردة', favorites: 'المفضلة', announce: 'الإعلان النصي', services: 'أيقونات الخدمات', marketOffers: 'عروض ماركت', makers: 'صنايعية', market: 'طلبات ماركت', rides: 'توصيلة', trips: 'رحلات المحافظات', active: 'طلباتك الجارية', errand: 'اطلب أي حاجة', nearby: 'بالقرب منك', top: 'الأعلى تقييماً' };
const EDIT_SHAPES: { k: HomeShape; label: string }[] = [{ k: 'tile', label: 'مربع' }, { k: 'rect', label: 'مستطيل' }, { k: 'wide', label: 'عريض' }, { k: 'round', label: 'دايرة' }, { k: 'text', label: 'كلمة' }];
const EDIT_VIEWS: { k: string; label: string }[] = [{ k: 'row', label: 'سحب بالجنب' }, { k: 'g3', label: 'شبكة 3×3' }, { k: 'g4', label: 'شبكة 4 في الصف' }, { k: 'full', label: 'عرض كامل' }, { k: '', label: 'الأصلي' }];
function HomeOld({ navigation, edit }: any) {
  useGroupLink(navigation); // a shared-cart link opened on the web goes straight to that cart
  const svc = useSvcMeta();
  const rc = useRC();
  const { db, cart } = useStore();
  const me = useMe()!;
  // the provider cards copy the exact width and picture shape of the six service tiles above them
  const [gridW, setGridW] = useState(0);
  const tw = gridW > 0 ? Math.floor(gridW * 0.313) : 110;
  const [q, setQ] = useState('');
  const [addrOpen, setAddrOpen] = useState(false);
  const [hw, setHw] = useState(400);
  const [sy, setSy] = useState(0);
  // her lines take turns in the search field while it is empty, and her tap talks there
  const voice = useSearchVoice(!q.trim());
  // the list opens at the top: the character's layer must not inherit how far an earlier visit had scrolled it
  useEffect(() => { setMascotScroll(0); }, []);
  // where she rests: measured here by the slot that holds her place, drawn by the overlay at the app root
  const addrOn = true; // switch "homeAddress": the address in the header can be tapped and changed
  const insets = useSafeAreaInsets();
  const provs = db.providers.filter((p) => p.status === 'active');
  const active = db.orders.filter((o) => o.customerId === me.id && ['pending', 'quoted', 'accepted', 'ready', 'picked_up', 'on_the_way', 'arrived'].includes(o.status));
  const cartCount = cart.reduce((s, l) => s + l.qty, 0);

  const results = useMemo(() => {
    const s = q.trim();
    if (!s) return [];
    const byName = provs.filter((p) => p.name.includes(s) || p.desc.includes(s) || (p.specialty || '').includes(s));
    const byProduct = db.products
      .filter((x) => x.name.includes(s) || x.category.includes(s))
      .map((x) => provs.find((p) => p.id === x.providerId))
      .filter(Boolean) as Provider[];
    return Array.from(new Set([...byName, ...byProduct]));
  }, [q, db]);

  const cats: ProviderType[] = typeKeys().filter((k) => { const d = serviceDefs().find((x) => x.key === k); return !d || (d.active && d.showHome); });
  // "الأعلى تقييماً": only the places the owner chose from the control panel
  // "بالقرب منك": automatically the places in the customer's own area
  const nearby = me.regionId ? provs.filter((p) => p.regionId === me.regionId && p.open !== undefined).sort((a, b) => Number(b.open) - Number(a.open)) : [];
  const top = provs.filter((p) => p.featured).sort((a, b) => b.rating - a.rating).slice(0, 12);

  /* ---- the home is a list of sections; the owner's design (order / hidden / shapes) decides which show and in what order ---- */
  const saved = (db.settings.homeLayout || {}) as any;
  // edit mode: the owner's unsaved changes live here, the real home below is drawn from them
  const [eo, setEo] = useState<string[] | null>(null);
  const [eh, setEh] = useState<string[] | null>(null);
  const [ev, setEv] = useState<string | null>(null);
  const [es, setEs] = useState<Record<string, { shape: HomeShape }> | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [shapeFor, setShapeFor] = useState<string | null>(null);
  const [adsSlot, setAdsSlot] = useState<string | null>(null);
  const [known, setKnown] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const layout = (edit ? { order: eo ?? saved.order, hidden: eh ?? saved.hidden, view: ev ?? saved.view ?? (saved.mode === 'row' ? 'row' : ''), svc: es ?? saved.svc } : saved) as any;
  const view: string = edit ? (layout.view || '') : (saved.view || (saved.mode === 'row' ? 'row' : ''));
  const hiddenSet = new Set<string>(layout.hidden ?? ['trips']);
  const svcSorted = [
    { k: 'market', sort: svc.market?.sort || 1 },
    { k: 'rides', sort: svc.rides?.sort || 2 },
  ].sort((x, y) => x.sort - y.sort).map((x) => x.k);
  const DEFAULT_ORDER = ['ads', 'today', 'favorites', 'announce', 'services', 'marketOffers', 'makers', ...svcSorted, 'active', 'errand', 'nearby', 'top', 'trips'];
  const blockIds = (db.settings.homeBlocks || []).filter((b) => b.active).map((b) => `ban:${b.id}`);
  const fullOrder: string[] = [...(layout.order || []).filter((id: string) => DEFAULT_ORDER.includes(id) || blockIds.includes(id)), ...DEFAULT_ORDER.filter((id) => !(layout.order || []).includes(id)), ...blockIds.filter((id) => !(layout.order || []).includes(id))];
  const order = edit ? fullOrder : fullOrder.filter((id) => !hiddenSet.has(id));
  const gateClosed = useGates();
  const sec: Record<string, React.ReactNode> = {
    ads: (
      <>
        {(db.ads || []).some((a) => a.active)
          ? <View style={{ marginHorizontal: -20, marginTop: -6, marginBottom: 12 }}><AdsCarousel /></View>
          : <View style={{ marginTop: -2, marginBottom: 12, borderRadius: 26, overflow: 'hidden', ...shadow }}><Image source={require('../assets/images/home/banner.webp')} style={{ width: '100%', aspectRatio: 782 / 376 }} resizeMode="cover" /></View>}
        <RegionClosedBanner regionId={me.regionId} />
        {!!gateClosed['*'] && (
          <View style={{ flexDirection: 'row', gap: 10, backgroundColor: C.redSoft, borderRadius: 16, padding: 12, alignItems: 'center', marginBottom: 14 }}>
            <Icon name="lock-closed" size={20} color={C.red} />
            <T size={12.5} w="bold" color={C.red} style={{ flex: 1 }}>{gateClosed['*'].message}</T>
          </View>
        )}
      </>
    ),
    today: <TodayOffers onOpen={(id) => navigation.navigate('Provider', { id })} />,
    favorites: <FavoritesRow />,
    announce: !!db.settings.announcement ? (
      <Appear>
        <View style={{ flexDirection: 'row', gap: 10, backgroundColor: C.goldSoft, borderRadius: 16, padding: 12, alignItems: 'center', marginBottom: 14 }}>
          <Icon name="megaphone" size={20} color={C.goldDeep} />
          <T size={12.5} w="semi" color={C.goldDeep} style={{ flex: 1 }}>{db.settings.announcement}</T>
        </View>
      </Appear>
    ) : null,
    services: (
      <View style={{ columnGap: 10, rowGap: 18 }} onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
        {view === 'row' ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingVertical: 4 }}>
            {cats.filter((k) => !isMakerTpl(k)).map((k, i) => <SvcIcon key={k} k={k} i={i} shape={layout.svc?.[k]?.shape || 'tile'} row closed={!!gateClosed[k]} onPress={() => (edit ? setShapeFor(k) : navigation.navigate('Category', { type: k }))} />)}
          </ScrollView>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 10, rowGap: 18 }}>
            {cats.filter((k) => !isMakerTpl(k)).map((k, i) => <SvcIcon key={k} k={k} i={i} shape={view === 'full' ? 'wide' : layout.svc?.[k]?.shape || 'tile'} cols={view === 'g3' ? 3 : view === 'g4' ? 4 : undefined} closed={!!gateClosed[k]} onPress={() => (edit ? setShapeFor(k) : navigation.navigate('Category', { type: k }))} />)}
          </View>
        )}
      </View>
    ),
    marketOffers: !!db.settings.features?.market ? <View style={{ marginTop: 16 }}><MarketOffersRow navigation={navigation} /></View> : null,
    makers: (
      <>
        {cats.filter((k) => isMakerTpl(k)).map((k, i) => (
          <Appear key={k} i={i + 3} style={{ marginTop: 12 }}>
            <WideCard art={require('../assets/images/home/ic_maker.png')} emoji={TYPES[k].emoji} imageUri={(db.settings.catIconV?.[k] || 0) > 0 ? catIconUrl(k, db.settings.catIconV![k]) : undefined} title={TYPES[k].label} sub={serviceDefs().find((x) => x.key === k)?.tagline || 'منتجات يدوية من أهل أبيس.. اطلب والصانع يحدد السعر وموعد التسليم'} onPress={() => navigation.navigate('Category', { type: k })} tint="#FBE3EC" />
          </Appear>
        ))}
      </>
    ),
    market: !!db.settings.features?.market ? (
      <Appear i={4} style={{ marginTop: 12 }}>
        <WideCard emoji="🧺" imageUri={svc.market?.icon ? svcImageUrl('market', 'icon', svc.market.icon) : undefined} title={svc.market?.title || 'طلبات ماركت'} sub={gateClosed.market ? 'مقفول مؤقتاً' : svc.market?.sub || 'اختار منتجاتك والمندوب يجيبها لحد بابك'} onPress={() => navigation.navigate('Market')} />
      </Appear>
    ) : null,
    rides: !!db.settings.features?.rides ? (
      <Appear i={5} style={{ marginTop: 12 }}>
        <WideCard emoji="🚕" imageUri={svc.rides?.icon ? svcImageUrl('rides', 'icon', svc.rides.icon) : undefined} title={svc.rides?.title || 'توصيلة'} sub={gateClosed.ride ? 'مقفول مؤقتاً' : svc.rides?.sub || 'توكتوك، موتوسيكل، ملاكي... وانت تحدد السعر'} onPress={() => navigation.navigate('RideHome')} />
      </Appear>
    ) : null,
    trips: !!db.settings.features?.rides ? (
      <Appear i={6} style={{ marginTop: 12 }}>
        <WideCard emoji="🚌" title="رحلات المحافظات" sub={gateClosed.trips ? 'مقفول مؤقتاً' : 'احجز كرسي في عربية رايحة محافظتك'} onPress={() => navigation.navigate('Trips')} />
      </Appear>
    ) : null,
    active: active.length > 0 ? (
      <Appear style={{ marginTop: 18 }}>
        <SectionTitle title="طلباتك الجارية" />
        {active.slice(0, 2).map((o) => (
          <View key={o.id} style={{ marginBottom: 10 }}>
            <OrderCard o={o} perspective="customer" onPress={() => navigation.navigate('OrderDetail', { id: o.id })} />
          </View>
        ))}
      </Appear>
    ) : null,
    errand: errandDef().active && errandDef().showHome ? (
      <Appear i={2} style={{ marginTop: 12 }}>
        <WideCard art={require('../assets/images/home/ic_errand.png')} emoji={errandDef().emoji} imageUri={svc.errand?.icon ? svcImageUrl('errand', 'icon', svc.errand.icon) : (db.settings.catIconV?.[errandDef().key] || 0) > 0 ? catIconUrl(errandDef().key, db.settings.catIconV![errandDef().key]) : undefined} title={errandDef().label} sub={svc.errand?.sub || errandDef().tagline || 'اكتب أي حاجة محتاجها وهنوصلهالك من أي مكان في أبيس'} onPress={() => navigation.navigate('CustomOrder')} />
      </Appear>
    ) : null,
    nearby: nearby.length > 0 ? (
      <View style={{ marginTop: 18 }}>
        <SectionTitle title="بالقرب منك" />
        <FlatList
          horizontal
          data={nearby}
          keyExtractor={(p) => p.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingVertical: 4 }}
          initialNumToRender={4}
          windowSize={3}
          renderItem={({ item }) => (
            <Card onPress={() => navigation.navigate('Provider', { id: item.id })} style={{ width: tw, borderRadius: 24, paddingHorizontal: 9, paddingTop: 10, paddingBottom: 10, alignItems: 'center', gap: 4 }}>
              <ProviderLogo p={item} size={Math.round((tw - 18) * 0.7)} />
              <T w="bold" size={11.5} align="center" numberOfLines={2}>{item.name}</T>
              <AreaTag p={item} />
              <ShopOfferTag providerId={item.id} compact />
            </Card>
          )}
        />
      </View>
    ) : null,
    top: top.length > 0 ? (
      <View style={{ marginTop: 18 }}>
        <SectionTitle title="الأعلى تقييماً" action="عرض المطاعم" onAction={() => navigation.navigate('Category', { type: 'restaurant' })} />
        <FlatList
          horizontal
          inverted={false}
          data={top}
          keyExtractor={(p) => p.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingVertical: 4 }}
          initialNumToRender={4}
          windowSize={3}
          renderItem={({ item }) => (
            <Card onPress={() => navigation.navigate('Provider', { id: item.id })} style={{ width: tw, borderRadius: 24, paddingHorizontal: 9, paddingTop: 10, paddingBottom: 10, alignItems: 'center', gap: 4 }}>
              <ProviderLogo p={item} size={Math.round((tw - 18) * 0.7)} />
              <T w="bold" size={11.5} align="center" numberOfLines={2}>{item.name}</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icon name="star" size={13} color={C.gold} />
                <T w="bold" size={12}>{item.rating.toFixed(1)}</T>
                {!!item.eta && <T size={11.5} color={C.sub}>• {item.eta} د</T>}
              </View>
              <AreaTag p={item} />
              <ShopOfferTag providerId={item.id} compact />
            </Card>
          )}
        />
      </View>
    ) : null,
  };
  for (const id of blockIds) sec[id] = <HomeBlocksView navigation={navigation} tw={tw} only={id.slice(4)} />;

  /* ---- edit mode: the same home, every section can be tapped, moved, hidden; ads can be added between sections ---- */
  const hid = (layout.hidden ?? ['trips']) as string[];
  const label = (id: string) => (id.startsWith('ban:') ? (db.settings.homeBlocks || []).find((b) => `ban:${b.id}` === id)?.title || 'إعلان' : EDIT_LABEL[id] || id);
  const moveId = (id: string, d: number) => { const i = fullOrder.indexOf(id), j = i + d; if (i < 0 || j < 0 || j >= fullOrder.length) return; const n = [...fullOrder]; [n[i], n[j]] = [n[j], n[i]]; setEo(n); };
  const toggleId = (id: string) => setEh(hid.includes(id) ? hid.filter((x) => x !== id) : [...hid, id]);
  const openAds = (after: string) => { setAdsSlot(after); setKnown(blockIds); };
  const closeAds = () => {
    // a banner / list made in the sheet joins the home right after the section the owner chose
    const fresh = blockIds.filter((id) => !known.includes(id));
    if (fresh.length && adsSlot) { const rest = fullOrder.filter((id) => !fresh.includes(id)); const at = rest.indexOf(adsSlot); rest.splice(at < 0 ? rest.length : at + 1, 0, ...fresh); setEo(rest); }
    setAdsSlot(null);
  };
  const addSlot = (after: string, text: string) => (
    <Pressable key={`slot-${after}`} onPress={() => openAds(after)} style={{ borderWidth: 2, borderStyle: 'dashed', borderColor: C.gold, borderRadius: 14, paddingVertical: 10, marginTop: 8, alignItems: 'center', backgroundColor: C.goldSoft }}>
      <T w="black" size={12.5} color={C.goldDeep}>＋ {text}</T>
    </Pressable>
  );
  const frame = (id: string, node: React.ReactNode) => {
    if (!edit) return node;
    const on = sel === id, off = hid.includes(id);
    const i = fullOrder.indexOf(id);
    return (
      <View key={id} style={{ marginTop: 6 }}>
        {on && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.dark, borderRadius: 14, padding: 6, marginBottom: 6 }}>
            <T w="black" size={12} color={C.gold} style={{ flex: 1 }} numberOfLines={1}>{label(id)}</T>
            <Pressable onPress={() => moveId(id, -1)} disabled={i <= 0} hitSlop={6} style={{ opacity: i <= 0 ? 0.3 : 1 }}><Icon name="arrow-up-circle" size={26} color="#fff" /></Pressable>
            <Pressable onPress={() => moveId(id, 1)} disabled={i >= fullOrder.length - 1} hitSlop={6} style={{ opacity: i >= fullOrder.length - 1 ? 0.3 : 1 }}><Icon name="arrow-down-circle" size={26} color="#fff" /></Pressable>
            <Pressable onPress={() => toggleId(id)} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: off ? C.green : '#ffffff22', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 }}><Icon name={off ? 'eye' : 'eye-off'} size={15} color="#fff" /><T size={11.5} w="bold" color="#fff">{off ? 'إظهار' : 'إخفاء'}</T></Pressable>
          </View>
        )}
        <View style={{ borderRadius: 16, borderWidth: 3, borderColor: on ? C.gold : 'transparent', opacity: off ? 0.4 : 1, padding: on ? 3 : 0 }}>
          <View pointerEvents={on && id === 'services' ? 'auto' : 'none'}>{node}</View>
          {!(on && id === 'services') && <Pressable onPress={() => setSel(on ? null : id)} style={StyleSheet.absoluteFill} />}
        </View>
        {on && id === 'services' && (
          <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 10, gap: 8, marginTop: 6, ...shadow }}>
            <T w="black" size={12.5}>شكل عرض الخدمات</T>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{EDIT_VIEWS.map((x) => <Chip key={x.k || 'def'} label={x.label} active={view === x.k} onPress={() => setEv(x.k)} />)}</ScrollView>
            <T size={11.5} color={C.sub}>دوس على أي أيقونة عشان تغيّر شكلها لوحدها.</T>
          </View>
        )}
        {on && addSlot(id, 'أضف إعلان بعد هذا القسم')}
      </View>
    );
  };
  const saveEdit = async () => {
    setSaving(true);
    const cleanSvc = Object.fromEntries(Object.entries(layout.svc || {}).filter(([k]) => cats.includes(k as any)));
    const r = await saveHomeLayout({ order: fullOrder, hidden: hid, mode: view === 'row' ? 'row' : 'grid', ...(view ? { view } : {}), svc: cleanSvc });
    setSaving(false);
    if (r.ok) { toast('تم حفظ شكل الرئيسية ✅'); navigation.goBack(); } else toast(r.error, 'err');
  };
  const resetEdit = async () => { setSaving(true); const r = await saveHomeLayout({}); setSaving(false); if (r.ok) { setEo(null); setEh(null); setEv(null); setEs(null); toast('رجع الشكل الأصلي'); } else toast(r.error, 'err'); };

  // the search row keeps its exact place under the logo until the page scrolls it to the top; from there it is pinned
  // (with the character beside it) and the page slides under it, so she is never left standing on a card
  const sbh = typeof (globalThis as any).__SBH === 'number' ? (globalThis as any).__SBH : Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : Platform.OS === 'ios' ? insets.top : 0;
  const stickAt = Math.round(sbh + hw * 330 / 841 + 9);
  const pinned = Platform.OS === 'web' && sy > stickAt;
  const searchField = (
    <MascotBesideSearch onSpot={setMascotSpot}>
      <SearchBar value={q} onChange={setQ} placeholder={voice || 'ابحث عن مطعم أو متجر أو خدمة ...'} />
    </MascotBesideSearch>
  );
  // the header and the search row scroll with the page: they are the first thing inside the scroll, not a fixed bar
  const head = (
    <View>
      {/* the header: the owner's artwork as the background (green, light-green shape, gold swoosh), the content drawn over it at the same places */}
      {/* the status bar's height is added above the artwork, so the logo and the account icon clear the clock and the
          notch. The artwork keeps its own proportions below it, which keeps the gold arc whole.
          On Android insets.top is 0 (the window is edge to edge), so the real status bar height comes from StatusBar;
          iOS uses the safe-area inset and the web adds nothing. */}
      <View style={{ backgroundColor: '#0B4A22', paddingTop: typeof (globalThis as any).__SBH === 'number' ? (globalThis as any).__SBH : Platform.OS === 'android' ? (StatusBar.currentHeight || 24) : Platform.OS === 'ios' ? insets.top : 0 }}>
      <View style={{ width: '100%', aspectRatio: 841 / 330, backgroundColor: '#0B4A22', overflow: 'hidden' }} onLayout={(e) => setHw(e.nativeEvent.layout.width)}>
        <Image source={require('../assets/images/home/header.webp')} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} resizeMode="stretch" />
        <View style={{ position: 'absolute', left: 0, right: 0, top: hw * 0.035, alignItems: 'center' }} pointerEvents="none">
          <Image source={require('../assets/images/home/logo-design.png')} style={{ width: hw * 0.36, height: hw * 0.36 * 383 / 754 }} resizeMode="contain" />
        </View>
        <View style={{ position: 'absolute', right: hw * 0.05, top: hw * 0.07, alignItems: 'center', gap: 2 }} pointerEvents="none">
          <View style={{ width: hw * 0.09, height: hw * 0.09, borderRadius: hw * 0.045, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="person" size={hw * 0.05} color="#fff" />
          </View>
          <T w="black" size={Math.max(11, hw * 0.032)} color="#fff" numberOfLines={1}>أهلاً {me.name.split(' ')[0]}</T>
        </View>
        <Pressable onPress={() => setAddrOpen(true)} hitSlop={6} style={{ position: 'absolute', left: hw * 0.15, right: hw * 0.15, top: hw * 0.262, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Icon name="location" size={Math.max(15, hw * 0.036)} color={C.gold} />
          <T w="semi" size={Math.max(11.5, hw * 0.03)} color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>{me.address || 'حدد موقعك لعرض الخدمات المتاحة'}</T>
          <Icon name="chevron-down" size={Math.max(14, hw * 0.033)} color={C.gold} />
        </Pressable>
      </View>
      </View>
      <MascotOnHeader headerH={Math.round(hw * 330 / 841)} width={hw} onSpot={setMascotSpot} />
      {edit && <View style={{ backgroundColor: C.gold, paddingVertical: 6, paddingHorizontal: 12 }}><T w="black" size={12} color={C.dark} align="center">وضع التعديل — دوس على أي قسم عشان تحرّكه أو تخفيه أو تغيّر شكله</T></View>}
      {/* the field sits centred in the band between the arc and the banner: the space above it equals the space below.
          on the web it sticks to the top once the page scrolls it there, and the character standing beside it sticks
          with it, so she is never left parked on a card. Nothing changes until it actually reaches the top. */}
      <View pointerEvents={edit ? 'none' : 'auto'} style={{ paddingHorizontal: 20, marginTop: 9, paddingBottom: 9, opacity: pinned ? 0 : 1 }}>
        <MascotBesideSearch onSpot={setMascotSpot} slotId="mascot-slot-row-inline">
          <SearchBar value={q} onChange={setQ} placeholder={voice || 'ابحث عن مطعم أو متجر أو خدمة ...'} />
        </MascotBesideSearch>
      </View>
    </View>
  );
  return (
    // the page clips anything that would push it wider than the screen: the search field's clear button appears only
    // once he types, and at the field's edge it used to poke past the viewport and make the browser zoom the page out
    <View style={{ flex: 1, width: '100%', maxWidth: '100%', backgroundColor: C.bg, overflow: 'hidden' }}>
      {/* one list for both states: the search field lives in the header, and swapping the scroll container rebuilt
          it, so the field lost the focus and the keyboard closed after the first letter */}
      <FlatList
        data={q.trim() ? results : []}
        keyExtractor={(p) => p.id}
        ListHeaderComponent={head}
        refreshControl={rc}
        showsVerticalScrollIndicator={false}
        // the list tells the character's layer how far it has been scrolled, so she goes with her header on the phone
        // exactly as she does on the web, instead of standing over the cards further down
        onScroll={(e) => { const y = e?.nativeEvent?.contentOffset?.y || 0; setSy(y); setMascotScroll(y); }}
        scrollEventThrottle={16}
        contentContainerStyle={q.trim() ? { gap: 12, paddingBottom: 16 } : { paddingBottom: 40 }}
        ListEmptyComponent={q.trim() ? (
          <View style={{ paddingHorizontal: 16 }}><Empty icon="search" title="لا توجد نتائج" text="جرّب كلمات بحث أخرى" /></View>
        ) : (
          <View style={{ padding: 20, paddingTop: 12 }}>
            {order.map((id) => { const node = sec[id]; return node ? <React.Fragment key={id}>{frame(id, node)}</React.Fragment> : null; })}
            {edit && addSlot(order[order.length - 1] || 'ads', 'أضف إعلان أسفل الصفحة')}
            {edit && <View style={{ height: 90 }} />}
          </View>
        )}
        renderItem={({ item, index }) => (
          <View style={{ paddingHorizontal: 16 }}><Appear i={index}><ProviderCard p={item} onPress={() => navigation.navigate('Provider', { id: item.id })} /></Appear></View>
        )}
      />

      {/* pinned after the list, so it paints over the page: an opaque band the width of the screen with a soft edge */}
      {pinned && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 60, backgroundColor: C.bg, paddingHorizontal: 20, paddingTop: 9, paddingBottom: 10, minHeight: 132, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line, shadowColor: '#00211A', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 6 }}>
          {searchField}
        </View>
      )}
      {!edit && <PremiumBar navigation={navigation} bottom={cartCount > 0 && !q ? 82 : 12} />}
      {!edit && cartCount > 0 && !q && (
        <Pressable
          onPress={() => navigation.navigate('Cart')}
          style={{ position: 'absolute', bottom: 14, left: 16, right: 16, backgroundColor: C.dark, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, ...shadow }}
        >
          <View style={{ backgroundColor: C.gold, borderRadius: 12, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
            <T w="black" size={13} color={C.dark} align="center">{cartCount}</T>
          </View>
          <T w="bold" color="#fff" style={{ flex: 1 }}>عرض السلة وإتمام الطلب</T>
          <T w="black" color={C.gold}>{money(cartDetails(db, cart).subtotal)}</T>
        </Pressable>
      )}
      {addrOn && !edit && <AddressSheet visible={addrOpen} onClose={() => setAddrOpen(false)} />}
      {edit && (
        <>
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#fff', padding: 12, paddingBottom: insets.bottom + 12, flexDirection: 'row', gap: 10, ...shadow }}>
            <Btn title="إلغاء" variant="soft" onPress={() => navigation.goBack()} style={{ flex: 1 }} />
            <Btn title="رجوع للأصلي" variant="soft" onPress={resetEdit} style={{ flex: 1.3 }} />
            <Btn title="حفظ" icon="checkmark" onPress={saveEdit} loading={saving} style={{ flex: 1.2 }} />
          </View>
          <Sheet visible={!!shapeFor} onClose={() => setShapeFor(null)} title={shapeFor ? `شكل «${homeName(shapeFor, TYPES[shapeFor as ProviderType].label)}»` : ''}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {EDIT_SHAPES.map((x) => <Chip key={x.k} label={x.label} active={((layout.svc || {})[shapeFor || '']?.shape || 'tile') === x.k} onPress={() => shapeFor && setEs({ ...(layout.svc || {}), [shapeFor]: { shape: x.k } })} />)}
            </View>
            <Btn title="تم" onPress={() => setShapeFor(null)} />
          </Sheet>
          <Sheet visible={!!adsSlot} onClose={closeAds} title="إضافة إعلان">
            <T size={12.5} color={C.sub}>اعمل لوحة إعلانية (صورة + رابط) أو قايمة محلات، واضغط حفظ الترتيب. هتظهر في المكان اللي اخترته.</T>
            <BlocksManager />
            <Btn title="تم" onPress={closeAds} />
          </Sheet>
        </>
      )}
    </View>
  );
}

/* ---------------- Category ---------------- */
export function CategoryScreen({ navigation, route }: any) {
  const rc = useRC();
  const type: ProviderType = route.params.type;
  const { db } = useStore();
  const t = TYPES[type];
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'near' | 'rate' | 'fast'>('near');
  const [spec, setSpec] = useState('الكل');

  const list = useMemo(() => {
    let l = db.providers.filter((p) => p.type === type && p.status === 'active');
    if (q.trim()) l = l.filter((p) => p.name.includes(q.trim()) || p.desc.includes(q.trim()) || (p.specialty || '').includes(q.trim()) || db.products.some((x) => x.providerId === p.id && x.name.includes(q.trim())));
    if (isBooking(type) && spec !== 'الكل') l = l.filter((p) => p.specialty === spec || db.products.some((x) => x.providerId === p.id && x.category === spec));
    if (sort === 'rate') l = [...l].sort((a, b) => b.rating - a.rating);
    if (sort === 'fast') l = [...l].sort((a, b) => (parseInt(a.eta) || 1e9) - (parseInt(b.eta) || 1e9));
    return l;
  }, [db, q, sort, spec, type]);

  const banner = {
    restaurant: 'اطلب أكلك المفضل',
    supermarket: 'كل احتياجاتك في مكان واحد',
    pharmacy: 'صحتك تهمنا.. أقرب صيدلية لبابك',
    clinic: 'رعايتك الصحية أولويتنا',
    store: 'متاجر أبيس كلها في مكان واحد',
    maker: 'منتجات يدوية من صُنّاع أبيس.. اطلب والصانع يحدد السعر وموعد التسليم',
    lab: 'تحاليلك وفحوصاتك.. احجز واستلم نتيجتك من التطبيق',
  }[type];
  const bannerText = serviceDefs().find((x) => x.key === type)?.tagline || banner || 'كل خدمات أبيس في مكان واحد';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={t.label} onBack={() => navigation.goBack()} subtitle={`${list.length} ${isLab(type) ? 'معمل' : isBooking(type) ? 'عيادة' : 'مقدم خدمة'} متاح`}>
        <View style={{ marginTop: 12 }}><SearchBar value={q} onChange={setQ} placeholder={isLab(type) ? 'ابحث عن معمل...' : isBooking(type) ? 'ابحث عن دكتور أو تخصص...' : 'ابحث عن مكان أو منتج...'} /></View>
      </Header>
      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        refreshControl={rc}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <LinearGradient colors={[C.dark3, C.dark]} style={{ borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderColor: C.gold, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                {(db.settings.catIconV?.[type] || 0) > 0
                  ? <Image source={{ uri: catIconUrl(type, db.settings.catIconV![type]) }} style={{ width: 60, height: 60 }} resizeMode="cover" />
                  : isLab(type) ? <Text style={{ fontSize: 28 }}>{t.emoji}</Text> : <Icon name={t.icon} size={28} color={C.gold} />}
              </View>
              <T w="black" size={18} color="#fff" style={{ flex: 1 }}>{bannerText}</T>
            </LinearGradient>
            {isLab(type) ? null : isBooking(type) ? (
              <FlatList
                horizontal
                data={['الكل', ...Array.from(new Set(db.providers.filter((p) => isBooking(p.type) && p.status === 'active').flatMap((p) => [p.specialty as string, ...db.products.filter((x) => x.providerId === p.id).map((x) => x.category as string)]).filter(Boolean)))]}
                keyExtractor={(x) => x}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
                renderItem={({ item }) => <Chip label={item === 'الكل' ? item : `${SPEC_EMOJI[item] || '🩺'} ${item}`} active={spec === item} onPress={() => setSpec(item)} />}
              />
            ) : (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Chip label="الأقرب" icon="navigate" active={sort === 'near'} onPress={() => setSort('near')} />
                <Chip label="الأعلى تقييماً" icon="star" active={sort === 'rate'} onPress={() => setSort('rate')} />
                <Chip label="الأسرع" icon="flash" active={sort === 'fast'} onPress={() => setSort('fast')} />
              </View>
            )}
          </View>
        }
        ListEmptyComponent={<Empty icon="search" title="لا توجد نتائج" text="جرّب تغيير البحث أو الفلتر" />}
        renderItem={({ item, index }) => (
          <Appear i={index}><ProviderCard p={item} onPress={() => navigation.navigate('Provider', { id: item.id })} /></Appear>
        )}
      />
    </View>
  );
}

/* ---------------- Provider details ---------------- */
export function ProviderScreen({ navigation, route }: any) {
  const [picked, setPicked] = useState<string[]>([]); // the lab tests the customer ticked on the clinic's page
  const { db, cart } = useStore();
  const meUser = useMe();
  const p = db.providers.find((x) => x.id === route.params.id);
  const [cat, setCat] = useState('الكل');
  const [rateOpen, setRateOpen] = useState(false);
  const [sel, setSel] = useState<Product | null>(null);
  const insets = useSafeAreaInsets();
  const nu = !!db.settings.features?.providerNew; // the owner's switch: the new shop page (cover, floating card, tabs)
  const starsOn = useRatingStars();
  const hasCover = !!db.settings.features?.covers && (p?.coverV || 0) > 0; // the owner's cover picture of this place
  // an ad that points at one item opens its sheet
  useEffect(() => { const pid = route.params?.product; if (pid) { const x = db.products.find((y) => y.id === pid); if (x) setSel(x); } }, [route.params?.product, db.products.length]);
  // a medical lab has no menu: the customer goes straight to the request form
  useEffect(() => { if (p && isLab(p.type)) navigation.replace('LabRequest', { id: p.id }); }, [p?.id]);
  if (!p) return <Empty title="غير موجود" />;
  const t = TYPES[p.type];
  const products = db.products.filter((x) => x.providerId === p.id);
  const cats = ['الكل', ...Array.from(new Set(products.map((x) => x.category)))];
  const shown = products.filter((x) => cat === 'الكل' || x.category === cat);
  const qty = (id: string) => cart.find((l) => l.productId === id)?.qty || 0;
  const cartCount = cart.reduce((s, l) => s + l.qty, 0);
  const det = cartDetails(db, cart);
  const closed = !p.open;
  const noRoute = !deliveryOpen(p);
  const blocked = closed || noRoute;
  const mineArea = !!p.regionId && meUser?.regionId === p.regionId;
  const manualMode = p.orderMode === 'request';
  const menuOnly = (p.menuCount || 0) > 0 && !products.length && !isBooking(p.type);   // a menu in pictures, no cart products
  const requestOnly = (isRequestOnly(p.type) && p.orderMode !== 'cart') || manualMode;   // the owner can switch one supermarket/pharmacy to «سلة بمنتجات»

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {nu ? (
        <View>
          <LinearGradient colors={['#0E5A33', C.dark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: (hasCover ? 130 : 70) + insets.top, paddingTop: insets.top + 6, paddingHorizontal: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', overflow: 'hidden' }}>
            {hasCover && (
              <>
                <Image source={{ uri: providerCoverUrl(p) }} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} resizeMode="cover" />
                <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,33,26,0.28)' }} />
              </>
            )}
            <IconBtn icon="arrow-forward" onPress={() => navigation.goBack()} color={C.dark} bg="#fff" />
            <HeartButton kind="provider" id={p.id} light />
          </LinearGradient>
          <View style={{ marginTop: -34, marginHorizontal: 12, backgroundColor: '#fff', borderRadius: 20, borderWidth: 1.5, borderColor: '#E3DEC9', padding: 11, gap: 7, ...shadow }}>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <ProviderLogo p={p} size={48} zoomable />
              <View style={{ flex: 1, gap: 1 }}>
                <T w="black" size={16} numberOfLines={1}>{p.name}</T>
                <T size={11.5} color={C.green} w="bold" numberOfLines={1}>{t.single}{p.specialty ? ` • ${p.specialty}` : ''}</T>
              </View>
              <Pressable onPress={() => setRateOpen(true)} hitSlop={8} style={{ flexDirection: 'row', gap: 3, alignItems: 'center', backgroundColor: '#F3F1E6', borderRadius: 9, paddingHorizontal: 8, paddingVertical: 4 }}>
                {starsOn ? <RatingLine p={p} size={11.5} /> : <><Icon name="star" size={12} color={C.gold} /><T w="bold" size={11.5}>{p.rating ? p.rating.toFixed(1) : 'جديد'}{p.ratingCount ? ` (${p.ratingCount})` : ''}</T></>}
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <T w="bold" size={11.5} color={p.open ? C.green : C.red}>{p.open ? '✓ مفتوح' : 'مغلق'}</T>
              {!isBooking(p.type) && !!p.eta && <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center' }}><Icon name="time" size={13} color={C.goldDeep} /><T size={11.5} w="bold">{p.eta} د</T></View>}
              {!isBooking(p.type) && <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center' }}><Icon name="bicycle" size={13} color={C.goldDeep} /><T size={11.5} w="bold">{db.settings.delivery?.mode === 'courier' ? 'التوصيل: المندوب يحدد السعر' : `توصيل ${feeFor(p)} ج.م`}</T></View>}
              <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center', flexShrink: 1 }}><Icon name="location" size={13} color={C.goldDeep} /><T size={11} color={C.sub} numberOfLines={1} style={{ flexShrink: 1 }}>{[p.regionName ? (mineArea ? 'في منطقتك' : p.regionName) : '', p.address].filter(Boolean).join(' — ') || 'أبيس'}</T></View>
            </View>
          </View>
        </View>
      ) : (
      <Header title={p.name} bgImage={hasCover ? providerCoverUrl(p) : undefined} onBack={() => navigation.goBack()} subtitle={t.single} right={<HeartButton kind="provider" id={p.id} light />}>
        <View style={{ flexDirection: 'row', gap: 14, marginTop: 14, alignItems: 'center' }}>
          <ProviderLogo p={p} size={66} zoomable />
          <View style={{ flex: 1, gap: 4 }}>
            <T size={12.5} color="#C9D8D2" numberOfLines={1}>{p.desc}</T>
            <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
              <Pressable onPress={() => setRateOpen(true)} hitSlop={8} style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>{starsOn ? <RatingLine p={p} light /> : <><Icon name="star" size={14} color={C.gold} /><T w="bold" size={12} color="#fff">{p.rating ? p.rating.toFixed(1) : 'جديد'}{p.ratingCount ? ` (${p.ratingCount})` : ''}</T></>}</Pressable>
              {!isBooking(p.type) && !!p.eta && <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><Icon name="time" size={14} color={C.gold} /><T size={12} color="#fff">{p.eta} د</T></View>}
              {!isBooking(p.type) && <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><Icon name="bicycle" size={14} color={C.gold} /><T size={12} color="#fff">{db.settings.delivery?.mode === 'courier' ? 'التوصيل: المندوب يحدد السعر' : `توصيل ${feeFor(p)} ج.م`}</T></View>}
              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}><Icon name="location" size={14} color={C.gold} /><T size={12} color="#fff">{[p.regionName ? (mineArea ? 'في منطقتك' : `منطقة ${p.regionName}`) : '', p.address].filter(Boolean).join(' — ') || 'أبيس'}</T></View>
            </View>
          </View>
        </View>
      </Header>
      )}
      <ShopRatingsSheet providerId={p.id} name={p.name} visible={rateOpen} onClose={() => setRateOpen(false)} />
      <ProductSheet p={sel} inCart={sel ? qty(sel.id) : 0} canOrder={!blocked} bg={t.soft} onClose={() => setSel(null)} />
      {closed && (
        <View style={{ backgroundColor: C.redSoft, margin: 16, marginBottom: 0, padding: 12, borderRadius: 14, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="moon" size={18} color={C.red} />
          <T color={C.red} w="bold" size={13}>{isBooking(p.type) ? 'العيادة لا تستقبل حجوزات حالياً' : 'المكان مغلق حالياً ولا يستقبل طلبات'}</T>
        </View>
      )}
      {!closed && noRoute && (
        <View style={{ backgroundColor: C.redSoft, margin: 16, marginBottom: 0, padding: 12, borderRadius: 14, flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Icon name="location" size={18} color={C.red} />
          <T color={C.red} w="bold" size={13} style={{ flex: 1 }}>التوصيل من منطقة هذا المكان إلى منطقتك غير متاح حالياً</T>
        </View>
      )}
      {isBooking(p.type) && meUser?.role === 'admin' && (
        <View style={{ marginHorizontal: 16, marginTop: 12 }}>
          <ClinicLabPanel prov={p} />
        </View>
      )}
      {isBooking(p.type) && (() => {
        // a lab that belongs to this clinic (provider type «معمل», parentId = the clinic): shown here as part of the clinic
        const lab = db.providers.find((x) => x.parentId === p.id && isLab(x.type) && x.status === 'active');
        if (!lab) return null;
        const tests = db.products.filter((x) => x.providerId === lab.id && x.available);
        return (
          <View style={{ marginHorizontal: 16, marginTop: 12 }}>
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Icon name="pulse" size={22} color={C.green} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T w="black" size={15}>المعمل والتحاليل</T>
                  <T size={12} color={C.sub}>{lab.name} — ارفع الروشتة أو اختار التحليل</T>
                </View>
              </View>
              {tests.length ? (
                <>
                  {tests.map((t) => {
                    const on = picked.includes(t.id);
                    return (
                      <Pressable key={t.id} onPress={() => setPicked((v) => (v.includes(t.id) ? v.filter((x) => x !== t.id) : [...v, t.id]))}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 2 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={on ? C.green : C.line} />
                            <T size={13} color={C.text}>{t.name}</T>
                          </View>
                          <T size={13} w="bold" color={C.green}>{money(t.price)}</T>
                        </View>
                      </Pressable>
                    );
                  })}
                  {picked.length > 0 && <T size={12.5} w="bold" color={C.green}>الإجمالي: {money(tests.filter((t) => picked.includes(t.id)).reduce((s2, t) => s2 + t.price, 0))}</T>}
                </>
              ) : (
                <T size={12} color={C.sub}>اكتب التحليل اللي محتاجه أو ارفع صورة الروشتة، والمعمل يحدد الموعد والسعر.</T>
              )}
              <Btn title={picked.length ? `اطلب ${picked.length} تحليل من معمل العيادة` : 'اطلب تحليل من معمل العيادة'} icon="pulse" onPress={() => navigation.navigate('LabRequest', { id: lab.id, ...(picked.length ? { tests: picked } : {}) })} />
            </Card>
          </View>
        );
      })()}
      {!blocked && !requestOnly && !isBooking(p.type) && (p.menuCount || 0) === 0 && <GroupOrderButton navigation={navigation} providerId={p.id} />}
      {(p.menuCount || 0) > 0 && <MenuGallery providerId={p.id} count={p.menuCount || 0} compact tall={menuOnly} headerRight={!blocked && !requestOnly && !isBooking(p.type) ? <GroupOrderButton navigation={navigation} providerId={p.id} chip /> : undefined} />}
      {!blocked && (requestOnly || isMakerTpl(p.type)) && (
        <Pressable onPress={() => navigation.navigate('RequestOrder', { id: p.id })} style={{ marginHorizontal: 16, marginTop: 12 }}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.goldSoft, borderWidth: 1.5, borderColor: C.gold }}>
            <Icon name="create" size={28} color={C.goldDeep} />
            <View style={{ flex: 1, gap: 2 }}>
              <T w="black" size={15}>{isMakerTpl(p.type) ? 'اطلب من الصانع' : 'هتطلب إيه؟ اكتب طلبك'}</T>
              <T size={12} color={C.sub}>{p.type === 'pharmacy' ? 'اكتب الدواء المطلوب أو ارفع صورة الروشتة، والصيدلية تحدد السعر' : isMakerTpl(p.type) ? 'اوصف اللي عايزه (ومعاه صورة لو تحب)، والصانع يقبل ويحدد السعر ويوم وساعة التسليم' : 'اكتب اللي عايزه والمتجر يقبل الطلب ويحدد السعر'}</T>
            </View>
            <Icon name="chevron-back" size={18} color={C.sub} />
          </Card>
        </Pressable>
      )}
      {requestOnly && !(p.menuCount || 0) ? (
        <View style={{ padding: 24, alignItems: 'center', gap: 10 }}>
          <Text style={{ fontSize: 54 }}>{p.type === 'pharmacy' ? '💊' : '🛒'}</Text>
          <T w="black" size={17} align="center">{p.type === 'pharmacy' ? 'اكتب الدواء المطلوب أو ارفع الروشتة' : 'اكتب كل اللي محتاجه'}</T>
          <T size={12.5} color={C.sub} align="center">بدون سلة ولا قوائم: بتكتب طلبك بطريقتك، والمكان يرد عليك بالسعر وتوافق، والمندوب يوصّله لحد بيتك.</T>
        </View>
      ) : null}
      <FlatList
        style={requestOnly ? { display: 'none' } : undefined}
        data={shown}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 100 }}
        ListHeaderComponent={
          menuOnly ? null : !isBooking(p.type) ? (
            nu ? (
              <View style={{ marginHorizontal: -16, marginTop: -6, marginBottom: 4, borderBottomWidth: 1.5, borderBottomColor: C.line }}>
                <FlatList horizontal data={cats} keyExtractor={(x) => x} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 22, paddingHorizontal: 16 }} renderItem={({ item }) => (
                  <Pressable onPress={() => setCat(item)} style={{ paddingVertical: 11, borderBottomWidth: 3, borderBottomColor: cat === item ? C.gold : 'transparent' }}>
                    <T w="black" size={13.5} color={cat === item ? C.dark : C.sub}>{item}</T>
                  </Pressable>
                )} />
              </View>
            ) : (
            <FlatList horizontal data={cats} keyExtractor={(x) => x} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 6 }} renderItem={({ item }) => <Chip label={item} active={cat === item} onPress={() => setCat(item)} />} />
            )
          ) : (
            <View style={{ gap: 8 }}>
              <SectionTitle title="الأطباء المتاحون" />
              {cats.length > 2 ? <FlatList horizontal data={cats} keyExtractor={(x) => x} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 6 }} renderItem={({ item }) => <Chip label={item === 'الكل' ? item : `${SPEC_EMOJI[item] || '🩺'} ${item}`} active={cat === item} onPress={() => setCat(item)} />} /> : null}
            </View>
          )
        }
        ListEmptyComponent={menuOnly ? null : <Empty icon={isBooking(p.type) ? 'pulse' : 'pricetag'} title={isBooking(p.type) ? 'لا يوجد أطباء بعد' : 'لا توجد منتجات بعد'} />}
        renderItem={({ item, index }) =>
          item.kind === 'doctor' ? (
            <Appear i={index}>
              <Card style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <EmojiBubble emoji={SPEC_EMOJI[item.category] || '👨‍⚕️'} size={60} bg="#EFE6FB" />
                  <View style={{ flex: 1, gap: 2 }}>
                    <T w="bold" size={15.5}>{item.name}</T>
                    <T size={12.5} color={C.sub}>{item.category} • {item.desc}</T>
                    <T w="black" size={14} color={C.goldDeep}>رسوم الكشف {money(item.price)}</T>
                  </View>
                </View>
                <Btn title={item.available && !closed ? 'احجز موعد' : 'غير متاح للحجز'} icon="calendar" disabled={!item.available || closed} onPress={() => navigation.navigate('Booking', { doctorId: item.id })} />
              </Card>
            </Appear>
          ) : (
            <Appear i={index}>
              <Card onPress={() => { if (!item.available) return; if (item.sizes?.length || item.options?.length) setSel(item); else cartAdd(item.id, 1); }} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', opacity: item.available ? 1 : 0.5 }}>
                <ProductPhoto p={item} size={56} bg={t.soft} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T w="bold" size={14.5}>{item.name}</T>
                  {!!item.desc && <T size={11.5} color={C.sub} numberOfLines={2}>{item.desc}</T>}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <T w="black" size={14} color={item.oldPrice ? C.red : C.goldDeep}>{money(item.price)}</T>
                    {!!item.oldPrice && <T size={12} color={C.sub} style={{ textDecorationLine: 'line-through' }}>{money(item.oldPrice)}</T>}
                  </View>
                  <OfferBadge p={item} />
                </View>
                {item.available && !blocked ? (
                  <Stepper qty={qty(item.id)} onAdd={() => { if (!item.available) return; if (item.sizes?.length || item.options?.length) setSel(item); else cartAdd(item.id, 1); }} onSub={() => cartAdd(item.id, -1)} />
                ) : (
                  <Pill label={item.available ? (noRoute && !closed ? 'التوصيل غير متاح' : 'مغلق') : 'غير متوفر'} color={C.red} soft={C.redSoft} />
                )}
              </Card>
            </Appear>
          )
        }
      />
      <ShopChatButton providerId={p.id} chatOff={p.chatOff} bottom={insets.bottom + 22}
        cartBar={cartCount > 0 && !requestOnly && !isBooking(p.type)}
        orderLabel={cartCount > 0 && !requestOnly && !isBooking(p.type) ? `السلة (${cartCount}) • ${money(det.subtotal)}` : 'اطلب من المنيو'}
        orderIcon={cartCount > 0 && !requestOnly && !isBooking(p.type) ? 'cart' : 'create'}
        onOrder={isBooking(p.type) ? undefined : cartCount > 0 && !requestOnly ? () => navigation.navigate('Cart') : requestOnly ? undefined : p.orderMode === 'menu' && !blocked ? () => navigation.navigate('RequestOrder', { id: p.id }) : undefined} />
    </View>
  );
}

/* ---------------- Cart + checkout ---------------- */
export function CartScreen({ navigation }: any) {
  const { db, cart } = useStore();
  const me = useMe()!;
  const det = cartDetails(db, cart);
  const acting = useActingFor();
  const [name, setName] = useState(acting?.name || me.name);
  const [phone, setPhone] = useState(acting?.phone || me.phone);
  const [address, setAddress] = useState(acting?.address || me.address);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<Product | null>(null);
  const [cp, setCp] = useState<{ code: string; discount: number } | null>(null);
  const [sched, setSched] = useState(0);
  const [pool, setPool] = useState(false);
  const cpLines = cart.map((l) => ({ productId: l.productId, qty: l.qty }));
  const off = cp ? Math.min(cp.discount, det.subtotal) : 0;
  const pe = premiumEstimate(db, me, det, off, pool && !sched && det.groups.length === 1 && det.delivery > 0);
  const qty = (id: string, size?: string, opts?: string[]) =>
    cart.filter((l) => l.productId === id && (l.size || '') === (size || '') && [...(l.opts || [])].sort().join('+') === [...(opts || [])].sort().join('+')).reduce((t, l) => t + l.qty, 0);
  const descOf = (id: string) => db.products.find((x) => x.id === id)?.desc || '';

  const submit = async () => {
    setBusy(true);
    const r = await placeOrder(me, { name, phone, address, notes, coupon: cp?.code, scheduledFor: sched || undefined, pool: pool && !sched && det.groups.length === 1 && det.delivery > 0 });
    setBusy(false);
    if (!r.ok) return toast(r.error, 'err');
    toast('تم إرسال طلبك بنجاح ✅');
    // one order: open it right away (status + chat with the shop); several shops: the invoice lists them all
    if (r.orderIds.length === 1) navigation.replace('OrderDetail', { id: r.orderIds[0] });
    else navigation.replace('Invoice', { id: r.invoiceId });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="السلة وإتمام الطلب" onBack={() => navigation.goBack()} subtitle={det.groups.length > 1 ? `طلبك مقسم على ${det.groups.length} من مقدمي الخدمة` : undefined} />
      {det.groups.length === 0 ? (
        <Empty icon="cart" title="السلة فارغة" text="أضف منتجات من المطاعم أو السوبر ماركت أو الصيدليات" />
      ) : (
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
            <RegionClosedBanner regionId={me.regionId} />
            {det.groups.map((g, gi) => (
              <Appear key={g.provider.id} i={gi}>
                <Card style={{ gap: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <ProviderLogo p={g.provider} size={40} />
                    <View style={{ flex: 1 }}>
                      <T w="bold" size={15}>{g.provider.name}</T>
                      <T size={11.5} color={C.sub}>{TYPES[g.provider.type].single}</T>
                    </View>
                  </View>
                  {g.items.map((it) => (
                    <View key={it.productId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <T size={22}>{it.emoji}</T>
                      <View style={{ flex: 1 }}>
                        <T w="semi" size={13.5}>{it.name}</T>
                        <T size={12} color={C.sub}>{money(it.price)}</T>
                        {!!descOf(it.productId) && (
                          <Pressable onPress={() => setSel(db.products.find((x) => x.id === it.productId) || null)} hitSlop={6}>
                            <T size={11.5} color={C.sub} numberOfLines={1}>{descOf(it.productId)} <T w="bold" size={11.5} color={C.goldDeep}>المزيد</T></T>
                          </Pressable>
                        )}
                      </View>
                      <Stepper qty={qty(it.productId, it.size, it.opts)} onAdd={() => cartAdd(it.productId, 1, { size: it.size, opts: it.opts })} onSub={() => cartAdd(it.productId, -1, { size: it.size, opts: it.opts })} />
                    </View>
                  ))}
                  <View style={{ height: 1, backgroundColor: C.line }} />
                  <View style={{ flexDirection: 'row' }}><T color={C.sub} size={13} style={{ flex: 1 }}>المجموع</T><T w="bold" size={13}>{money(g.subtotal)}</T></View>
                  <View style={{ flexDirection: 'row' }}><T color={C.sub} size={13} style={{ flex: 1 }}>التوصيل{kmInfoFor(g.provider) ? ` (${kmInfoFor(g.provider)!.km} كم)` : ''}</T><T w="bold" size={13}>{money(g.provider.deliveryFee)}</T></View>
                </Card>
              </Appear>
            ))}

            <Card style={{ gap: 12 }}>
              <T w="black" size={16}>بيانات التوصيل</T>
              <Field label="اسم العميل" icon="person" value={name} onChangeText={setName} />
              <Field label="رقم الهاتف" icon="call" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              <AddressPicker address={address} onPick={setAddress} />
              <Field label="العنوان بالتفصيل" icon="location" value={address} onChangeText={setAddress} multiline />
              <DeliveryPin />
              <Field label="ملاحظات (اختياري)" icon="create" value={notes} onChangeText={setNotes} placeholder="مثال: الدور الثالث، الجرس لا يعمل" />
            </Card>

            <VehiclePicker providerIds={det.groups.map((g) => String(g.provider.id))} />
            <SchedulePicker onChange={setSched} />
            {det.groups.length === 1 && <PoolCard providerId={String(det.groups[0].provider.id)} fee={det.delivery} disabled={!!sched} value={pool} onChange={setPool} />}
            <ProductSheet p={sel} inCart={sel ? qty(sel.id) : 0} canOrder bg={C.goldSoft} onClose={() => setSel(null)} />
            {db.settings.features?.coupons !== false && <CouponBox lines={cpLines} applied={cp} onApplied={setCp} />}

            <Card style={{ gap: 8, backgroundColor: C.dark }}>
              <View style={{ flexDirection: 'row' }}><T color="#C9D8D2" style={{ flex: 1 }}>قيمة الطلبات</T><T w="bold" color="#fff">{money(det.subtotal)}</T></View>
              {off > 0 && <View style={{ flexDirection: 'row' }}><T color="#7FE0B0" style={{ flex: 1 }}>خصم الكود {cp!.code}</T><T w="bold" color="#7FE0B0">- {money(off)}</T></View>}
              {pe.discount > 0 && <View style={{ flexDirection: 'row' }}><T color="#7FE0B0" style={{ flex: 1 }}>⭐ خصم بريميم</T><T w="bold" color="#7FE0B0">- {money(pe.discount)}</T></View>}
              <View style={{ flexDirection: 'row' }}><T color="#C9D8D2" style={{ flex: 1 }}>رسوم التوصيل{pe.freeCount > 0 ? ' (بريميم)' : ''}</T><T w="bold" color={pe.delivery < det.delivery ? '#7FE0B0' : '#fff'}>{pe.delivery === 0 && pe.freeCount > 0 ? 'مجاني' : money(pe.delivery)}</T></View>
              <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.15)' }} />
              <View style={{ flexDirection: 'row', alignItems: 'center' }}><T w="black" size={17} color={C.gold} style={{ flex: 1 }}>الإجمالي</T><T w="black" size={20} color={C.gold}>{money(det.total - off - pe.discount - (det.delivery - pe.delivery))}</T></View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                <Icon name="cash" size={16} color={C.gold} />
                <T size={12} color="#C9D8D2">الدفع كاش عند الاستلام</T>
              </View>
            </Card>
            <Btn title="تأكيد وإرسال الطلب" icon="checkmark-circle" loading={busy} onPress={submit} />
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

/* ---------------- Custom order ---------------- */
export function CustomOrderScreen({ navigation }: any) {
  const me = useMe()!;
  const [text, setText] = useState('');
  const [voice, setVoice] = useState<{ audio: string; seconds: number } | null>(null);
  const [phone, setPhone] = useState(me.phone);
  const [address, setAddress] = useState(me.address);
  const sug = ['علبة شاي وسكر', 'أدوية من صيدلية معينة', 'وجبة من مطعم غير مسجل', 'هدية وورد', 'خبز وفطير'];
  const submit = async () => {
    const r = await placeCustomOrder(me, { text, phone, address, voice });
    if (!r.ok) return toast(r.error, 'err');
    toast('تم إرسال طلبك للمناديب 🛵');
    navigation.replace('OrderDetail', { id: r.orderId });
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="اطلب إيه؟ نجيبهولك" onBack={() => navigation.goBack()} subtitle="اكتب طلبك والمندوب يحدد السعر ويجيبه لك" />
      <SvcCover svc="errand" />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center' }}><Text style={{ fontSize: 70 }}>🎁</Text></View>
          <VoiceRecorder value={voice} onChange={setVoice} />
          <Card style={{ gap: 12 }}>
            <Field label="اكتب طلبك" value={text} onChangeText={setText} multiline placeholder="مثال: أريد علبة شاي ٥٠ كيس وكيلو سكر من أقرب سوبر ماركت..." />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {sug.map((s) => <Chip key={s} label={s} onPress={() => setText((t) => (t ? t + '، ' : '') + s)} />)}
            </View>
            <Field label="رقم الهاتف" icon="call" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <AddressPicker address={address} onPick={setAddress} />
            <Field label="عنوان التوصيل" icon="location" value={address} onChangeText={setAddress} multiline />
            <DeliveryPin />
          </Card>
          <Card style={{ backgroundColor: C.goldSoft, gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="information-circle" size={18} color={C.goldDeep} />
              <T w="bold" size={13} color={C.goldDeep}>كيف يعمل؟</T>
            </View>
            <T size={12.5} color={C.dark3}>أول مندوب يقبل طلبك يحدد لك سعر المشتريات ورسوم التوصيل ويبعتلك فاتورة. إنت توافق عليها أو ترفضها (لو رفضت يرجع الطلب للمناديب)، والدفع كاش عند الاستلام.</T>
          </Card>
          <Btn title="إرسال الطلب" icon="send" onPress={submit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ---------------- Booking ---------------- */
export function BookingScreen({ navigation, route }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const doc = db.products.find((x) => x.id === route.params.doctorId);
  const clinic = doc && db.providers.find((p) => p.id === doc.providerId);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return isoDay(d); }), []);
  const [date, setDate] = useState(() => {
    const n = new Date();
    const mins = n.getHours() * 60 + n.getMinutes();
    const first = (route.params && db.products.find((x) => x.id === route.params.doctorId)?.slots) || ALL_SLOTS;
    const todayLeft = first.some((s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m > mins; });
    return todayLeft ? days[0] : days[1];
  });
  const [time, setTime] = useState('');
  const [pname, setPname] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const [notes, setNotes] = useState('');
  if (!doc || !clinic) return <Empty title="غير موجود" />;
  const clinicSets = !!db.settings.features?.clinicSchedule && clinic.bookMode === 'clinic';
  const nowH = new Date();
  const slots = (doc.slots && doc.slots.length ? doc.slots : ALL_SLOTS).filter((s) => {
    if (date !== days[0]) return true;
    const [h, m] = s.split(':').map(Number);
    return h * 60 + m > nowH.getHours() * 60 + nowH.getMinutes();
  });

  const submit = async () => {
    if (clinicSets) {
      const r0 = await requestClinicSlot(me, { doctor: doc, patientName: pname, phone, notes });
      if (!r0.ok) return toast(r0.error, 'err');
      toast('تم إرسال طلبك، والعيادة هتحدد لك الميعاد ✅');
      navigation.replace('ApptDetail', { id: r0.id });
      return;
    }
    if (!time) return toast('اختر ميعاد الحجز', 'err');
    const r = await bookAppointment(me, { doctor: doc, date, time, patientName: pname, phone, notes });
    if (!r.ok) return toast(r.error, 'err');
    toast('تم إرسال طلب الحجز للعيادة ✅');
    navigation.replace('ApptDetail', { id: r.id });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="حجز موعد" onBack={() => navigation.goBack()} subtitle={clinic.name} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <EmojiBubble emoji={SPEC_EMOJI[doc.category] || '👨‍⚕️'} size={60} bg="#EFE6FB" />
            <View style={{ flex: 1 }}>
              <T w="black" size={16}>{doc.name}</T>
              <T size={12.5} color={C.sub}>{doc.category} • {clinic.name}</T>
              <T w="bold" size={13.5} color={C.goldDeep}>رسوم الكشف {money(doc.price)}</T>
            </View>
          </Card>
          {clinicSets && <Card><T w="bold" size={13.5}>العيادة هي اللي بتحدد اليوم والساعة</T><T size={12} color={C.sub}>سجّل بياناتك وهيجيلك الميعاد من العيادة، توافق عليه فيتأكد الحجز.</T></Card>}
          {!clinicSets && <View>
            <SectionTitle title="اختر اليوم" />
            <FlatList horizontal data={days} keyExtractor={(d) => d} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}
              renderItem={({ item, index }) => {
                const a = item === date;
                return (
                  <Pressable onPress={() => { setDate(item); setTime(''); }} style={{ width: 64, paddingVertical: 12, borderRadius: 16, alignItems: 'center', gap: 2, backgroundColor: a ? C.dark : '#fff', ...shadow, shadowOpacity: 0.05 }}>
                    <T w="semi" size={11} color={a ? C.gold : C.sub} align="center">{index === 0 ? 'اليوم' : dayName(item)}</T>
                    <T w="black" size={20} color={a ? '#fff' : C.text} align="center">{Number(item.split('-')[2])}</T>
                    <T size={10.5} color={a ? '#C9D8D2' : C.sub} align="center">{Number(item.split('-')[1])}/{item.split('-')[0].slice(2)}</T>
                  </Pressable>
                );
              }}
            />
          </View>}
          {!clinicSets && <View>
            <SectionTitle title="اختر الميعاد" />
            {slots.length === 0 ? (
              <T color={C.sub}>لا توجد مواعيد متاحة اليوم، اختر يوماً آخر.</T>
            ) : (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {slots.map((s) => {
                  const taken = slotTaken(db, doc.id, date, s);
                  const a = s === time;
                  return (
                    <Pressable key={s} disabled={taken} onPress={() => setTime(s)} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, backgroundColor: taken ? '#E6EAE3' : a ? C.gold : '#fff', borderWidth: 1.5, borderColor: a ? C.goldDeep : C.line }}>
                      <T w="bold" size={13} color={taken ? '#9AA8A2' : C.dark} style={taken ? { textDecorationLine: 'line-through' } : undefined}>{s}</T>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>}
          <Card style={{ gap: 12 }}>
            <Field label="اسم المريض" icon="person" value={pname} onChangeText={setPname} />
            <Field label="رقم الهاتف" icon="call" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <Field label="ملاحظات للدكتور (اختياري)" icon="create" value={notes} onChangeText={setNotes} multiline placeholder="الأعراض أو سبب الزيارة" />
          </Card>
          <Btn title={clinicSets ? "إرسال طلب الكشف" : "تأكيد طلب الحجز"} icon="checkmark-circle" onPress={submit} />
          <T size={12} color={C.sub} align="center">سيصل طلبك للعيادة وبعد تأكيدها ستصلك فاتورة الحجز</T>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ---------------- Orders tab (customer) ---------------- */
export function CustomerOrdersScreen({ navigation }: any) {
  const rc = useRC();
  const { db } = useStore();
  const me = useMe()!;
  const [seg, setSeg] = useState('orders');
  const orders = db.orders.filter((o) => o.customerId === me.id).sort((a, b) => b.createdAt - a.createdAt);
  const appts = db.appointments.filter((a) => a.customerId === me.id).sort((a, b) => b.createdAt - a.createdAt);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="طلباتي" subtitle="تابع طلباتك وحجوزاتك">
        <View style={{ marginTop: 14 }}>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 18, padding: 3 }}>
            <Segmented value={seg} onChange={setSeg} options={[{ key: 'orders', label: `الطلبات (${orders.length})` }, { key: 'appts', label: `الحجوزات (${appts.length})` }]} />
          </View>
        </View>
      </Header>
      {seg === 'orders' ? (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          refreshControl={rc}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          ListEmptyComponent={<Empty icon="receipt" title="لا توجد طلبات بعد" text="اطلب من المطاعم أو السوبر ماركت أو الصيدليات وستظهر هنا" />}
          renderItem={({ item, index }) => (
            <Appear i={index}>
              <OrderCard o={item} perspective="customer" onPress={() => navigation.navigate('OrderDetail', { id: item.id })}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Btn small variant="soft" title="الفاتورة" icon="document-text" style={{ flex: 1 }} onPress={() => navigation.navigate('Invoice', { id: item.invoiceId })} />
                  {item.courierId && !['delivered', 'cancelled', 'rejected'].includes(item.status) && (
                    <Btn small variant="dark" title="شات المندوب" icon="chatbubbles" style={{ flex: 1 }} onPress={() => navigation.navigate('Chat', { orderId: item.id })} />
                  )}
                </View>
              </OrderCard>
            </Appear>
          )}
        />
      ) : (
        <FlatList
          data={appts}
          keyExtractor={(o) => o.id}
          ListHeaderComponent={<MyRxCard />}
          refreshControl={rc}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          ListEmptyComponent={<Empty icon="calendar" title="لا توجد حجوزات" text="احجز موعدك مع أفضل الأطباء من قسم حجز العيادات" />}
          renderItem={({ item, index }) => (
            <Appear i={index}>
              <ApptCard a={item} perspective="customer" onPress={() => navigation.navigate('ApptDetail', { id: item.id })}>
                {item.lab ? <LabCardActions a={item} navigation={navigation} role="customer" /> : null}
                {item.clinicSet ? <ClinicSetActions a={item} role="customer" /> : null}
                {item.invoiceId && <Btn small variant="soft" title="فاتورة الحجز" icon="document-text" onPress={() => navigation.navigate('Invoice', { id: item.invoiceId })} />}
              </ApptCard>
            </Appear>
          )}
        />
      )}
    </View>
  );
}

/* ---------------- written request to a supermarket / pharmacy ---------------- */
export function RequestOrderScreen({ navigation, route }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const p = db.providers.find((x) => x.id === route.params.id);
  const [text, setText] = useState(route.params?.prefill || '');
  const [image, setImage] = useState<string | null>(null);
  const [voice, setVoice] = useState<{ audio: string; seconds: number } | null>(null);
  const [phone, setPhone] = useState(me.phone);
  const [address, setAddress] = useState(me.address);
  const [busy, setBusy] = useState(false);
  if (!p) return <View style={{ flex: 1 }}><Header title="طلب مكتوب" onBack={() => navigation.goBack()} /><Empty title="المتجر غير موجود" /></View>;
  const pharmacy = p.type === 'pharmacy';
  const maker = isMakerTpl(p.type);

  const choose = async () => {
    if (!canPickImage) return toast('رفع الصور متاح حالياً من نسخة الويب', 'info');
    const img = await pickImage();
    if (img) setImage(img);
    else toast('تعذر تحميل الصورة، جرّب صورة أخرى', 'err');
  };
  const submit = async () => {
    setBusy(true);
    const r = await placeRequestOrder(me, { provider: p, text, image, voice, phone, address });
    setBusy(false);
    if (!r.ok) return toast(r.error, 'err');
    toast(maker ? 'تم إرسال طلبك للصانع ✅' : 'تم إرسال طلبك للمتجر ✅');
    navigation.replace('OrderDetail', { id: r.orderId });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={pharmacy ? 'اطلب من الصيدلية' : maker ? 'اطلب من الصانع' : p.type === 'supermarket' ? 'اطلب من السوبر ماركت' : 'اطلب من المحل'} subtitle={p.name} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <Card style={{ gap: 6, backgroundColor: C.goldSoft }}>
          <T w="black" size={14} color={C.goldDeep}>إزاي بيشتغل؟</T>
          <T size={12.5} color={C.dark3}>{maker
            ? '1) اوصف اللي عايزه.  2) الصانع يقبل الطلب أو يعتذر.  3) لو قبل، بيحدد السعر ويوم وساعة ما يكون جاهز للتسليم.  4) توافق على الفاتورة والمندوب يستلمه في الموعد ويوصّله لك. الدفع كاش عند الاستلام.'
            : `1) اكتب طلبك${pharmacy ? ' أو ارفع صورة الروشتة' : ''}.  2) المتجر يقبل الطلب ويحدد السعر.  3) توصلك الفاتورة وتوافق عليها.  4) المندوب يوصّل لحد باب بيتك. الدفع كاش عند الاستلام.`}</T>
        </Card>
        <Field
          label={maker ? 'اوصف طلبك' : 'هتطلب إيه؟'}
          icon="create"
          value={text}
          onChangeText={setText}
          multiline
          placeholder={maker ? 'مثال: تورتة عيد ميلاد ٢ كيلو بالشوكولاتة، أو شنطة كروشيه لونها بيج' : pharmacy ? 'اكتب أسماء الأدوية وكمياتها' : 'اكتب الأصناف اللي عايزها وكمياتها، مثال: 2 كيلو سكر، علبة شاي'}
        />
        <VoiceRecorder value={voice} onChange={setVoice} />
        {(pharmacy || maker) && (
          <View style={{ gap: 8 }}>
            <T w="semi" size={13} color={C.dark3}>{maker ? 'صورة توضيحية (اختياري)' : 'صورة الروشتة (اختياري)'}</T>
            {image ? <Image source={{ uri: image }} style={{ width: '100%', height: 260, borderRadius: 14, backgroundColor: C.line }} resizeMode="contain" /> : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn variant="soft" icon="camera" title={image ? 'تغيير الصورة' : maker ? 'ارفع صورة' : 'ارفع صورة الروشتة'} style={{ flex: 1 }} onPress={choose} />
              {image ? <Btn variant="danger" icon="trash" title="حذف" style={{ flex: 0.5 }} onPress={() => setImage(null)} /> : null}
            </View>
          </View>
        )}
        <Field label="رقم الهاتف" icon="call" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <AddressPicker address={address} onPick={setAddress} />
        <Field label="العنوان التفصيلي" icon="location" value={address} onChangeText={setAddress} multiline />
        <DeliveryPin />
        <VehiclePicker providerIds={[String(p.id)]} />
        <Btn title={maker ? 'إرسال الطلب للصانع' : 'إرسال الطلب للمتجر'} icon="send" loading={busy} onPress={submit} />
      </ScrollView>
    </View>
  );
}


/* ---------------- Medical lab: the customer writes the reason or sends the prescription ---------------- */
export function LabRequestScreen({ navigation, route }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const p = db.providers.find((x) => x.id === route.params.id);
  const [reason, setReason] = useState('');
  const [rx, setRx] = useState<string | null>(null);
  const [patient, setPatient] = useState(me.name);
  const [phone, setPhone] = useState(me.phone);
  const [busy, setBusy] = useState(false);
  const pickedIds: string[] = Array.isArray(route.params.tests) ? route.params.tests : [];
  const pickedTests = db.products.filter((x) => x.providerId === route.params.id && pickedIds.includes(x.id));
  if (!p) return <View style={{ flex: 1 }}><Header title="طلب تحليل" onBack={() => navigation.goBack()} /><Empty title="المعمل غير موجود" /></View>;
  const choose = async () => {
    if (!canPickImage) return toast('رفع الصور غير متاح هنا', 'info');
    const img = await pickImage();
    if (img) setRx(img); else toast('تعذر تحميل الصورة، جرّب صورة أخرى', 'err');
  };
  const submit = async () => {
    setBusy(true);
    const r = await labRequest(me, { provider: p, reason, rx, patientName: patient, phone, ...(pickedTests.length ? { tests: pickedTests.map((t) => ({ productId: t.id, qty: 1 })) } : {}) });
    setBusy(false);
    if (!r.ok) return toast(r.error, 'err');
    toast('تم إرسال طلبك للمعمل ✅');
    navigation.replace('ApptDetail', { id: r.id });
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="طلب تحليل أو كشف" subtitle={p.name} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <Card style={{ gap: 6, backgroundColor: C.goldSoft }}>
          <T w="black" size={14} color={C.goldDeep}>إزاي بيشتغل؟</T>
          <T size={12.5} color={C.dark3}>1) اكتب سبب الكشف أو ارفع الروشتة.  2) المعمل يحدد يوم الكشف وساعته والسعر.  3) توافق وتؤكد الحجز وتوصلك فاتورة الحجز.  4) تروح المعمل في الميعاد.  5) بعد الكشف، المعمل يرفع التقرير أو النتيجة في نفس الطلب وتفتحه من عندك.</T>
        </Card>
        {pickedTests.length > 0 && (
          <Card style={{ gap: 6 }}>
            <T w="black" size={14}>التحاليل المختارة</T>
            {pickedTests.map((t) => (
              <View key={t.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T size={13} color={C.text}>{t.name}</T>
                <T size={13} w="bold" color={C.green}>{money(t.price)}</T>
              </View>
            ))}
            <T size={12.5} w="bold" color={C.green}>الإجمالي: {money(pickedTests.reduce((s2, t) => s2 + t.price, 0))}</T>
          </Card>
        )}
        <Field label="سبب الكشف" icon="create" value={reason} onChangeText={setReason} multiline placeholder="مثال: تحليل سكر تراكمي وصورة دم كاملة" />
        <View style={{ gap: 8 }}>
          <T w="semi" size={13} color={C.dark3}>صورة الروشتة (اختياري)</T>
          {rx ? <Image source={{ uri: rx }} style={{ width: '100%', height: 260, borderRadius: 14, backgroundColor: C.line }} resizeMode="contain" /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Btn variant="soft" icon="camera" title={rx ? 'تغيير الصورة' : 'ارفع صورة الروشتة'} style={{ flex: 1 }} onPress={choose} />
            {rx ? <Btn variant="danger" icon="trash" title="حذف" style={{ flex: 0.5 }} onPress={() => setRx(null)} /> : null}
          </View>
        </View>
        <Field label="اسم المريض" icon="person" value={patient} onChangeText={setPatient} />
        <Field label="رقم الهاتف" icon="call" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Btn title="إرسال الطلب للمعمل" icon="send" loading={busy} onPress={submit} />
      </ScrollView>
    </View>
  );
    }
