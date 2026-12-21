import React, { useMemo } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, shadow } from '../lib/theme';
import { T, Icon } from '../components/ui';
import { useMe, useStore } from '../lib/store';
import { TYPES, typeKeys } from '../lib/format';
import { ProviderLogo } from '../components/Brand';
import { ThemeChip } from '../components/ThemeToggle';

/**
 * «الرئيسية» exactly as drawn in his design pack (the reference File): the tall header card with the bell, the logo,
 * the gold headline and the address pill, the character large on the left with the search bar riding over the card's
 * bottom edge, the six category discs, the four service cards in one row, the promo banner and the shops near him.
 * Preview only: HomeScreen renders this instead of the live home when the build is the theme preview, so
 * otlobabis.com and the APK keep the home they have today.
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
    <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 10, paddingHorizontal: 12 }}>
      <View style={{ alignItems: 'flex-start' }}>
        <T size={15.5} w="bold" color={C.text}>{title}</T>
        <View style={{ width: 44, height: 3, borderRadius: 2, backgroundColor: C.gold, marginTop: 4 }} />
      </View>
      {!!onAll && (
        <Pressable onPress={onAll} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 2 }}>
          <T size={11} w="semi" color={C.sub}>عرض الكل</T>
          <Icon name="chevron-back" size={13} color={C.sub} />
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
  // the four service cards share one row, a quarter of the width each, as drawn
  const cardW = Math.floor((width - 20 - 24) / 4);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: 26 }} showsVerticalScrollIndicator={false}>
      {/* the header card: bell + theme chip, logo, the gold headline, the address pill, the character on its lower edge */}
      <View style={{ marginHorizontal: 14, marginTop: insets.top + 4, borderRadius: 26, backgroundColor: C.dark, height: 173, overflow: 'hidden', ...shadow }}>
        <LinearGradient colors={[C.dark3, C.dark2, C.dark]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        {/* the small gold sparkles from his reference */}
        <T size={13} color={C.gold} style={{ position: 'absolute', top: 44, left: 128 }}>✦</T>
        <T size={9} color={C.gold} style={{ position: 'absolute', top: 92, left: 176 }}>✦</T>
        <T size={11} color={C.gold} style={{ position: 'absolute', top: 118, right: 96 }}>✦</T>
        <View style={{ position: 'absolute', top: 12, left: 14, flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <View style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' }}>
            <Icon name="notifications-outline" size={17} color="#fff" />
          </View>
          <ThemeChip />
        </View>
        <Image source={LOGO} style={{ position: 'absolute', top: 12, right: 18, width: 92, height: 52 }} contentFit="contain" />
        <T size={15} w="bold" color={C.gold} style={{ position: 'absolute', top: 70, left: 96, right: 18, textAlign: 'center', lineHeight: 24 }}>حمّل تطبيق أطلب أبيس</T>
        <Pressable
          onPress={() => navigation.navigate('Profile')}
          style={{ position: 'absolute', bottom: 18, right: 16, width: 196, height: 38, flexDirection: 'row-reverse', alignItems: 'center', gap: 7, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 12 }}
        >
          <Icon name="location-sharp" size={15} color={C.gold} />
          <View style={{ flex: 1 }}>
            <T size={11} w="bold" color={C.text} numberOfLines={1}>أهلاً {me.name?.split(' ')[0] || 'بك'}</T>
            <T size={9} color={C.sub} numberOfLines={1}>{address}</T>
          </View>
          <Icon name="chevron-back" size={14} color={C.sub} />
        </Pressable>
        <Image source={MASCOT} style={{ position: 'absolute', left: 24, bottom: 8, width: 78, height: 96 }} contentFit="contain" />
      </View>

      {/* search + توصيلة, riding over the card's bottom edge the way his reference draws it */}
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, marginHorizontal: 14, marginTop: -10, zIndex: 5 }}>
        <View style={{ flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderRadius: 999, height: 46, paddingHorizontal: 14, ...shadow }}>
          <Icon name="search" size={17} color={C.sub} />
          <T size={11.5} color={C.sub} numberOfLines={1} style={{ flex: 1 }}>ابحث عن مطعم، ماركت، صيدلية...</T>
        </View>
        <Pressable onPress={() => navigation.navigate('RideHome')} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 5, backgroundColor: C.green, borderRadius: 15, height: 46, paddingHorizontal: 14, ...shadow }}>
          <Icon name="bicycle" size={15} color="#fff" />
          <T size={12} w="bold" color="#fff">توصيلة</T>
        </Pressable>
      </View>

      {/* التصنيفات */}
      <SectionHead title="التصنيفات" onAll={() => navigation.navigate('Category', { type: 'restaurant' })} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}>
        {discs.map((k) => (
          <Pressable key={k} onPress={() => navigation.navigate('Category', { type: k })} style={{ alignItems: 'center', width: 58 }}>
            <Image source={DISC[k]} style={{ width: 50, height: 50 }} contentFit="contain" />
            <T size={9} w="semi" color={C.text} style={{ marginTop: 5, textAlign: 'center', width: 58 }} numberOfLines={1} allowFontScaling={false}>{DISC_LABEL[k] || TYPES[k as any]?.label || k}</T>
          </Pressable>
        ))}
      </ScrollView>

      {/* the four service cards, one row, the artwork carries its own type */}
      <View style={{ flexDirection: 'row-reverse', gap: 8, marginHorizontal: 10, marginTop: 14 }}>
        {([
          { img: CARD.maker, to: () => navigation.navigate('Category', { type: 'maker' }) },
          { img: CARD.market, to: () => navigation.navigate('Market') },
          { img: CARD.ride, to: () => navigation.navigate('RideHome') },
          { img: CARD.errand, to: () => navigation.navigate('CustomOrder') },
        ]).map((c, i) => (
          <Pressable key={i} onPress={c.to} style={{ width: cardW, borderRadius: 16, overflow: 'hidden', ...shadow }}>
            <Image source={c.img} style={{ width: cardW, aspectRatio: 178 / 184 }} contentFit="contain" />
          </Pressable>
        ))}
      </View>

      {/* the promo banner */}
      <View style={{ marginHorizontal: 10, marginTop: 16, borderRadius: 20, backgroundColor: C.dark, overflow: 'hidden', minHeight: 112 }}>
        <View style={{ padding: 14, paddingLeft: 116 }}>
          <T size={16} w="bold" color="#fff">طلبك من مكانك{'\n'}في دقائق!</T>
          <T size={10.5} color="rgba(255,255,255,0.85)" style={{ marginTop: 5 }}>جوعان؟ محتاج حاجة؟ كل اللي نفسك فيه{'\n'}يوصلك لحد باب البيت</T>
          <Pressable onPress={() => navigation.navigate('Category', { type: 'restaurant' })} style={{ marginTop: 9, flexDirection: 'row-reverse', alignItems: 'center', alignSelf: 'flex-start', gap: 5, backgroundColor: '#fff', borderRadius: 999, paddingHorizontal: 13, paddingVertical: 7 }}>
            <Icon name="cart-outline" size={13} color={C.dark} />
            <T size={11.5} w="bold" color={C.dark}>اطلب الآن</T>
          </Pressable>
        </View>
        <Image source={BANNER_FOOD} style={{ position: 'absolute', left: -12, bottom: -6, width: 142, height: 80 }} contentFit="contain" />
      </View>

      {/* متاجر قريبة منك */}
      <SectionHead title="متاجر قريبة منك" onAll={() => navigation.navigate('Category', { type: 'restaurant' })} />
      <View style={{ paddingHorizontal: 10, gap: 9 }}>
        {nearby.map((p) => (
          <Pressable key={p.id} onPress={() => navigation.navigate('Provider', { id: p.id })} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 16, padding: 9, ...shadow }}>
            <ProviderLogo p={p as any} size={54} />
            <View style={{ flex: 1 }}>
              <T size={13} w="bold" color={C.text} numberOfLines={1}>{p.name}</T>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <Icon name="star" size={10} color={C.gold} />
                <T size={10} color={C.sub}>{Number(p.rating || 0).toFixed(1)}</T>
                <T size={10} color={C.sub}>• {TYPES[(p as any).type as any]?.single || 'متجر'}</T>
              </View>
              <T size={9.5} color={C.sub} style={{ marginTop: 2 }} numberOfLines={1}>{(p as any).address || 'منطقة أبيس'} • {(p as any).eta || '25-35'} دقيقة</T>
            </View>
            <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: C.line }}>
              <Icon name="heart-outline" size={14} color={C.green} />
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}
