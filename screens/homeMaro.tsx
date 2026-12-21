import React, { useMemo } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, shadow } from '../lib/theme';
import { T, Icon } from '../components/ui';
import { useMe, useStore } from '../lib/store';
import { TYPES, typeKeys } from '../lib/format';
import { ProviderLogo } from '../components/Brand';
import { ThemeChip } from '../components/ThemeToggle';

/**
 * «الرئيسية» as it is in his design pack: the header card with the bell, logo, gold line and the character,
 * the search with the توصيلة button, the six category discs, the four service cards, the promo banner and
 * the shops near him. Preview only: HomeScreen shows this instead of the live home when the build is the
 * theme preview, so otlobabis.com and the APK keep the home they have today.
 */

const DISC: Record<string, any> = {
  restaurant: require('../assets/home/cat_restaurant-580f1bf4.png'),
  supermarket: require('../assets/home/cat_supermarket-a338d50b.png'),
  pharmacy: require('../assets/home/cat_pharmacy-fb3b34d9.png'),
  clinic: require('../assets/home/cat_clinic-9cc8c98c.png'),
  lab: require('../assets/home/cat_lab-6e20f718.png'),
  store: require('../assets/home/cat_store-d07937c1.png'),
};
const DISC_ORDER = ['restaurant', 'supermarket', 'pharmacy', 'clinic', 'lab', 'store'];
// the names exactly as the app shows them in التصنيفات
const DISC_LABEL: Record<string, string> = { restaurant: 'المطاعم', supermarket: 'السوبر ماركت', pharmacy: 'الصيدليات', clinic: 'العيادات', lab: 'المعامل', store: 'متاجر' };

const CARD = {
  maker: require('../assets/home/card_maker-e251485c.png'),
  market: require('../assets/home/card_market-cd450857.png'),
  ride: require('../assets/home/card_ride-1b0fc8e0.png'),
  errand: require('../assets/home/card_errand-ec82fe59.png'),
};
const LOGO = require('../assets/home/logo-8a78ff48.png');
const BANNER_FOOD = require('../assets/home/banner_food-5572de8c.png');
const MASCOT = require('../assets/mascot/pose_2.webp');

function SectionHead({ title, onAll }: { title: string; onAll?: () => void }) {
  return (
    <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginBottom: 12, paddingHorizontal: 16 }}>
      <View style={{ alignItems: 'flex-start' }}>
        <T size={16} w="bold" color={C.text}>{title}</T>
        <View style={{ width: 46, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 5 }} />
      </View>
      {!!onAll && (
        <Pressable onPress={onAll} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 2 }}>
          <T size={11.5} w="semi" color={C.sub}>عرض الكل</T>
          <Icon name="chevron-back" size={14} color={C.sub} />
        </Pressable>
      )}
    </View>
  );
}

export function HomeMaro({ navigation }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const provs = db.providers.filter((p) => p.status === 'active');
  const nearby = useMemo(() => {
    const mine = me.regionId ? provs.filter((p) => p.regionId === me.regionId) : provs;
    return (mine.length ? mine : provs).slice(0, 4);
  }, [db.providers, me.regionId]);
  const discs = DISC_ORDER.filter((k) => (typeKeys() as string[]).includes(k) || k === 'lab');
  const address = (me as any).address || (me as any).regionName || 'حدد موقعك';
  const cardW = Math.floor((width - 32 - 10) / 2);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: 26 }} showsVerticalScrollIndicator={false}>
      {/* the header card: bell, logo, the gold line, the address and the character */}
      <View style={{ marginHorizontal: 12, marginTop: insets.top + 6, borderRadius: 24, backgroundColor: C.dark, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 30, ...shadow }}>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' }}>
              <Icon name="notifications-outline" size={19} color="#fff" />
            </View>
            <ThemeChip />
          </View>
          <Image source={LOGO} style={{ width: 106, height: 64 }} contentFit="contain" />
        </View>
        <T size={13} w="bold" color="#fff" style={{ textAlign: 'center', marginTop: -4 }}>حمّل تطبيق أطلب أبيس</T>
        <View style={{ width: 64, height: 3, borderRadius: 2, backgroundColor: C.gold, alignSelf: 'center', marginTop: 6 }} />
        <Pressable onPress={() => navigation.navigate('Profile')} style={{ marginTop: 12, marginLeft: 62, flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 14, height: 44 }}>
          <Icon name="location-sharp" size={16} color={C.gold} />
          <View style={{ flex: 1 }}>
            <T size={12} w="bold" color={C.text}>أهلاً {me.name?.split(' ')[0] || 'بك'}</T>
            <T size={10} color={C.sub} numberOfLines={1}>{address}</T>
          </View>
          <Icon name="chevron-back" size={15} color={C.sub} />
        </Pressable>
        <Image source={MASCOT} style={{ position: 'absolute', left: 0, bottom: -14, width: 72, height: 72 }} contentFit="contain" />
      </View>

      {/* search + توصيلة */}
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginHorizontal: 14, marginTop: 14 }}>
        <View style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 999, height: 48, paddingHorizontal: 14, ...shadow }}>
          <Icon name="search" size={18} color={C.sub} />
          <T size={12} color={C.sub} numberOfLines={1} style={{ flex: 1 }}>ابحث عن مطعم، ماركت، صيدلية...</T>
        </View>
        <Pressable onPress={() => navigation.navigate('RideHome')} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, backgroundColor: C.green, borderRadius: 16, height: 48, paddingHorizontal: 16, ...shadow }}>
          <Icon name="bicycle" size={16} color="#fff" />
          <T size={12.5} w="bold" color="#fff">توصيلة</T>
        </Pressable>
      </View>

      {/* التصنيفات */}
      <SectionHead title="التصنيفات" onAll={() => navigation.navigate('Category', { type: 'restaurant' })} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 14 }}>
        {discs.map((k) => (
          <Pressable key={k} onPress={() => navigation.navigate('Category', { type: k })} style={{ alignItems: 'center', width: 68 }}>
            <Image source={DISC[k]} style={{ width: 54, height: 54 }} contentFit="contain" />
            <T size={9.5} w="semi" color={C.text} style={{ marginTop: 6, textAlign: 'center', width: 68 }} numberOfLines={1} allowFontScaling={false}>{DISC_LABEL[k] || TYPES[k as any]?.label || k}</T>
          </Pressable>
        ))}
      </ScrollView>

      {/* the four service cards, the artwork carries its own type */}
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10, marginHorizontal: 16, marginTop: 18 }}>
        {([
          { img: CARD.maker, to: () => navigation.navigate('Category', { type: 'maker' }) },
          { img: CARD.market, to: () => navigation.navigate('Market') },
          { img: CARD.ride, to: () => navigation.navigate('RideHome') },
          { img: CARD.errand, to: () => navigation.navigate('CustomOrder') },
        ]).map((c, i) => (
          <Pressable key={i} onPress={c.to} style={{ width: cardW, borderRadius: 18, overflow: 'hidden', ...shadow }}>
            <Image source={c.img} style={{ width: cardW, aspectRatio: 178 / 184 }} contentFit="contain" />
          </Pressable>
        ))}
      </View>

      {/* the promo banner */}
      <View style={{ marginHorizontal: 14, marginTop: 20, borderRadius: 22, backgroundColor: C.dark, overflow: 'hidden', minHeight: 128 }}>
        <View style={{ padding: 16, paddingLeft: 120 }}>
          <T size={17} w="bold" color="#fff">طلبك من مكانك{'\n'}في دقائق!</T>
          <T size={11} color="rgba(255,255,255,0.85)" style={{ marginTop: 6 }}>جوعان؟ محتاج حاجة؟ كل اللي نفسك فيه{'\n'}يوصلك لحد باب البيت</T>
          <Pressable onPress={() => navigation.navigate('Category', { type: 'restaurant' })} style={{ marginTop: 10, flexDirection: 'row-reverse', alignItems: 'center', alignSelf: 'flex-start', gap: 6, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
            <Icon name="cart-outline" size={14} color={C.dark} />
            <T size={12} w="bold" color={C.dark}>اطلب الآن</T>
          </Pressable>
        </View>
        <Image source={BANNER_FOOD} style={{ position: 'absolute', left: -10, bottom: -6, width: 150, height: 85 }} contentFit="contain" />
      </View>

      {/* متاجر قريبة منك */}
      <SectionHead title="متاجر قريبة منك" onAll={() => navigation.navigate('Category', { type: 'restaurant' })} />
      <View style={{ paddingHorizontal: 14, gap: 10 }}>
        {nearby.map((p) => (
          <Pressable key={p.id} onPress={() => navigation.navigate('Provider', { id: p.id })} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 18, padding: 10, ...shadow }}>
            <ProviderLogo p={p as any} size={58} />
            <View style={{ flex: 1 }}>
              <T size={13.5} w="bold" color={C.text} numberOfLines={1}>{p.name}</T>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <Icon name="star" size={11} color={C.gold} />
                <T size={10.5} color={C.sub}>{Number(p.rating || 0).toFixed(1)}</T>
                <T size={10.5} color={C.sub}>• {TYPES[(p as any).type as any]?.single || 'متجر'}</T>
              </View>
              <T size={10} color={C.sub} style={{ marginTop: 2 }} numberOfLines={1}>{(p as any).address || 'منطقة أبيس'} • {(p as any).eta || '25-35'} دقيقة</T>
            </View>
            <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.line }}>
              <Icon name="heart-outline" size={15} color={C.green} />
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}
