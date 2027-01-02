import React, { useEffect, useState } from 'react';
import { View, Pressable, Image, Modal } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScrollView } from './KScroll';
import { C, R, shadow } from '../lib/theme';
import { T, Icon, Card, Btn, Header, Logo, Sheet, Field, IconBubble, Pill, SectionTitle, Toggle, openWhats, callPhone, toast, confirmDialog } from './ui';
import { money, ORDER_STATUS, fmtDateTime, isToday } from '../lib/format';
import { useStore, useMe, setAvailable, orderAction, updateProvider, updateProfile, changePassword, switchMode, logout } from '../lib/store';
import { pushState, openPushSettings } from '../lib/push';
import { OrderMapCard } from './Location';
import { locationPermission, getPosition, openLocationSettings, type LocPerm } from '../lib/location';
import { OrderActionsBlock } from './OrderActions';
import { FeeApprovalCard, VehicleChangeCard } from './Delivery';
import { CourierPhotoCard } from './CourierPhoto';
import { ProviderFinanceCard, ProviderDaysCard } from './Finance';
import { RegionPicker } from './Regions';
import { useInstallVisible } from '../lib/installApp';
import { useInstall } from './InstallApp';
import { RateOrderCard } from './Ratings';

/* ------------------------------------------------------------------ */
/* The new courier and provider screens (owner switch «opsNew»).        */
/* Shape, order and wording follow the approved mockup t.html?v=10.     */
/* Nothing here runs while the switch is off: the classic screens stay. */
/* ------------------------------------------------------------------ */

const STEPS: string[] = ['pending', 'accepted', 'ready', 'picked_up', 'on_the_way', 'arrived', 'delivered'];
const STEPS_REQ: string[] = ['pending', 'quoted', 'accepted', 'picked_up', 'on_the_way', 'arrived', 'delivered'];
const STEP_LABEL: Record<string, string> = { pending: 'تم الطلب', quoted: 'التسعير', accepted: 'التحضير', ready: 'جاهز', picked_up: 'استلام', on_the_way: 'في الطريق', arrived: 'وصل', delivered: 'تسليم' };

const LIVE = ['accepted', 'quoted', 'ready', 'picked_up', 'on_the_way', 'arrived'];

const stepTime = (o: any, s: string) => {
  const at = s === 'pending' ? o.createdAt : o.history?.find((h: any) => h.status === s)?.at;
  return at ? new Date(at).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) : '';
};

const flowOf = (o: any) => (o.request ? STEPS_REQ : STEPS.filter((s) => !(o.providerType === 'custom' && s === 'ready')));
const idxOf = (o: any, flow: string[]) => {
  const i = flow.indexOf(o.status);
  if (i >= 0) return i;
  return o.status === 'ready' || (o.status === 'quoted' && o.providerType === 'custom') ? flow.indexOf('accepted') : -1;
};

/** The status chip on the order card, worded exactly like the mockup. */
function chipFor(o: any, role: 'courier' | 'provider') {
  const st = ORDER_STATUS[o.status as keyof typeof ORDER_STATUS];
  const map: Record<string, { courier: string; provider: string }> = {
    pending: { courier: 'جديد', provider: 'جديد' },
    quoted: { courier: 'مقبول', provider: 'جديد' },
    accepted: { courier: 'مقبول', provider: 'قيد التحضير' },
    ready: { courier: 'مقبول', provider: 'جاهز للتسليم' },
    picked_up: { courier: 'في الطريق', provider: 'تم التسليم للمندوب' },
    on_the_way: { courier: 'في الطريق', provider: 'تم التسليم للمندوب' },
    arrived: { courier: 'في الطريق', provider: 'تم التسليم للمندوب' },
    delivered: { courier: 'تم التسليم', provider: 'تم التسليم' },
  };
  const label = map[o.status]?.[role] || st?.label || '';
  return { label, color: st?.color || C.sub, soft: st?.soft || C.bg };
}

/** Distance and time, or the mockup's dash when the phone has no location. */
function distOf(o: any) {
  const km = o.distanceKm ?? o.km ?? null;
  const mins = o.etaMinutes ?? o.eta ?? null;
  if (km == null && mins == null) return 'المسافة — · الوقت —';
  const d = km != null ? `${Number(km).toFixed(1)} كم` : 'المسافة —';
  const t = mins != null ? `${Math.round(Number(mins))} دقيقة` : 'الوقت —';
  return `${d} · ${t}`;
}

/** Distance and time as separate chips. The preview demo build has no live tracking, so it shows steady demo numbers. */
const OPS_DEMO = process.env.EXPO_PUBLIC_OPS_DEMO === '1';
function kmOf(o: any) {
  const km = o.distanceKm ?? o.km ?? (OPS_DEMO ? 1.2 + (Number(o.number || 0) % 5) * 0.4 : null);
  return km != null ? `${Number(km).toFixed(1)} كم` : '';
}
function distLine(o: any) { const k = kmOf(o), m = minsOf(o); return k && m ? `${k} · ${m}` : distOf(o); }
function minsOf(o: any) {
  const m = o.etaMinutes ?? o.eta ?? (OPS_DEMO ? 5 + (Number(o.number || 0) % 4) * 2 : null);
  return m != null ? `${Math.round(Number(m))} دقيقة` : '';
}

/** Seven steps with the time each one happened — the same tracker the customer sees. */
export function OpsTracker({ o, role }: { o: any; role: 'courier' | 'provider' }) {
  const flow = flowOf(o);
  const idx = idxOf(o, flow);
  const h = trackerHead(o, role);
  const dead = ['rejected', 'cancelled', 'unavailable'].includes(o.status);
  return (
    <Card style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconBubble icon={h.icon} color={h.color} bg={h.soft} size={38} />
        <View style={{ flex: 1 }}>
          <T w="black" size={15} color={h.color}>{h.t}</T>
          <T size={11.5} color={C.sub} style={{ marginTop: 2 }}>{h.s}</T>
        </View>
      </View>
      {!dead && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          {flow.map((s, i) => {
            const done = i <= idx;
            const tm = done ? stepTime(o, s) : '';
            return (
              <View key={s} style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', height: 22 }}>
                  <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i === 0 ? 'transparent' : done ? C.green : C.line }} />
                  <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: done ? C.green : '#E3E9E5', alignItems: 'center', justifyContent: 'center' }}>
                    {done && <Icon name="checkmark" size={12} color="#fff" />}
                  </View>
                  <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: i === flow.length - 1 ? 'transparent' : i + 1 <= idx ? C.green : C.line }} />
                </View>
                <T size={9.5} w={done ? 'black' : 'semi'} color={done ? C.dark : '#8B9C93'} align="center" style={{ marginTop: 5 }}>{STEP_LABEL[s]}</T>
                {!!tm && <T size={9} color="#9BAEA4" align="center" style={{ marginTop: 1 }}>{tm}</T>}
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

/** The line above the steps: what the courier / the shop should do right now. */
function trackerHead(o: any, role: 'courier' | 'provider') {
  const shop = o.providerName || 'المحل';
  const cust = o.customerName || 'العميل';
  if (role === 'courier') {
    if (['picked_up', 'on_the_way', 'arrived'].includes(o.status)) return { t: 'في الطريق للعميل', s: `وصّل الطلب للعميل «${cust}» بأسرع وقت`, icon: 'navigate', color: C.green, soft: C.greenSoft };
    if (o.status === 'delivered') return { t: 'تم التسليم', s: 'الطلب خلص — شكرًا لتعبك', icon: 'checkmark-done', color: C.green, soft: C.greenSoft };
    if (['rejected', 'cancelled', 'unavailable'].includes(o.status)) return { t: 'الطلب اتلغى', s: o.rejectReason || 'الطلب مش ماشي', icon: 'close-circle', color: C.red, soft: C.redSoft };
    return { t: 'جاهز للاستلام', s: `روح للمحل «${shop}» واستلم الطلب`, icon: 'bag-handle', color: C.goldDeep, soft: C.goldSoft };
  }
  if (o.status === 'pending') return { t: 'طلب جديد', s: 'مستني قبولك وتسعيرك', icon: 'time', color: C.goldDeep, soft: C.goldSoft };
  if (o.status === 'quoted') return { t: 'مستني موافقة العميل', s: 'العميل بيراجع الفاتورة', icon: 'time', color: C.goldDeep, soft: C.goldSoft };
  if (o.status === 'accepted') return { t: 'قيد التحضير', s: 'جهّز الطلب وسلّمه للمندوب أول ما يوصل', icon: 'bag-handle', color: C.green, soft: C.greenSoft };
  if (o.status === 'ready') return { t: 'جاهز للتسليم', s: 'مستني المندوب يوصلك المحل', icon: 'cube', color: C.green, soft: C.greenSoft };
  if (['rejected', 'cancelled', 'unavailable'].includes(o.status)) return { t: 'الطلب اتلغى', s: o.rejectReason || 'الطلب مش ماشي', icon: 'close-circle', color: C.red, soft: C.redSoft };
  return { t: 'تم التسليم للمندوب', s: 'الطلب خرج من المحل', icon: 'checkmark-done', color: C.green, soft: C.greenSoft };
}

/* ------------------------------ pieces ------------------------------ */

/** The header of the ops screens, in the mockup shape: on the home it is the role pill with the logo, then the
 *  greeting with the avatar; on every other screen it is the title with a «رجوع» pill on the other side. */
function OpsTop({ role, title, subtitle, onBack, pill, home, state, onAccount }: { role: 'courier' | 'provider'; title: string; subtitle?: string; onBack?: () => void; pill?: string; home?: boolean; state?: boolean; onAccount?: () => void }) {
  const me = useMe()!;
  const insets = useSafeAreaInsets();
  const box: any = { backgroundColor: C.dark, paddingTop: insets.top + 10, paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 26, borderBottomRightRadius: 26 };
  // the gold arc under the dark header, like the approved mockup
  const arc = <View style={{ height: 14, marginTop: -10, backgroundColor: C.gold, borderTopLeftRadius: 260, borderTopRightRadius: 260 }} />;
  const chip: any = { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderColor: 'rgba(242,181,29,0.45)', backgroundColor: 'rgba(242,181,29,0.14)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 };
  if (!home) {
    return (
      <View>
      <View style={box}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <T w="black" size={17} color={C.gold} numberOfLines={1} style={{ flex: 1 }}>{title}</T>
          {!!onBack && (
            <Pressable onPress={onBack} style={chip}>
              <Icon name="arrow-forward" size={12} color={C.gold} />
              <T w="black" size={11} color={C.gold}>رجوع</T>
            </Pressable>
          )}
        </View>
      </View>
      {arc}
      </View>
    );
  }
  // v4: one thin 64px bar — small logo, the name, the state as a small dot line, the account circle on the left
  return (
    <View style={{ backgroundColor: C.dark, paddingTop: insets.top }}>
      <View style={{ height: 64, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
          <Logo width={60} />
          <View style={{ flex: 1 }}>
            <T w="black" size={13} color="#fff" numberOfLines={1}>{title}</T>
            {!!subtitle && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: state === false ? '#C98F0A' : '#35C77B' }} />
                <T size={10} color="#B9CFC3" numberOfLines={1} style={{ flex: 1 }}>{subtitle}</T>
              </View>
            )}
          </View>
        </View>
        <Pressable onPress={onAccount} style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: '#2E5B49', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="person-outline" size={14} color="#E7C86A" />
        </Pressable>
      </View>
      <View style={{ height: 3, backgroundColor: C.gold }} />
    </View>
  );
}

/** The white profile strip that overlaps the header, exactly like the mockup. */
function OpsProfileCard({ role, mineCount, name }: { role: 'courier' | 'provider'; mineCount: number; name?: string }) {
  const { db } = useStore();
  const me = useMe()!;
  const done = db.orders.filter((o) => (role === 'courier' ? o.courierId === me.id : o.providerId === db.providers.find((p) => p.ownerId === me.id)?.id) && o.status === 'delivered');
  const today = done.filter((o) => isToday(o.updatedAt));
  const todaySum = today.reduce((s, o) => s + (role === 'courier' ? (o.courierFee ?? o.deliveryFee) : o.subtotal), 0);
  const rating = (me as any).rating ?? (me as any).stars ?? null;
  const orders = (me as any).ordersCount ?? done.length;
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: C.line, marginHorizontal: 12, marginTop: -14 }, shadow]}>
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' }}>
        <T w="black" size={18} color={C.green}>{(me?.name || '؟').slice(0, 1)}</T>
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <T w="black" size={14} numberOfLines={1}>{name || me?.name}</T>
          {rating != null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
              <Icon name="star" size={11} color={C.gold} />
              <T w="black" size={11} color={C.goldDeep}>{String(rating)}</T>
            </View>
          )}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 }}>
          <T size={11} color={C.sub}>{orders} طلب{today.length ? ` · ${today.length} النهاردة` : ''}</T>
          <T size={11} color={C.sub}>{role === 'courier' ? 'أرباح النهاردة' : 'مبيعات النهاردة'} <T w="black" size={11} color={C.green}>{money(todaySum)}</T></T>
        </View>
      </View>
      <View style={{ alignItems: 'center', borderRightWidth: 1, borderRightColor: C.line, paddingRight: 12 }}>
        <T w="black" size={15} color={C.green}>{mineCount}</T>
        <T size={10} color={C.sub}>{mineCount === 1 ? 'طلب شغّال' : 'طلبات شغالة'}</T>
      </View>
    </View>
  );
}

/** Map card with the real location state: «لوكيشن شغال» only when the phone really has a fix, otherwise the mockup's fallback with «فعّل اللوكيشن». */
const LOC_STATES: Record<string, { t: string; s: string }> = {
  denied: { t: 'إذن اللوكيشن مرفوض', s: 'فعّل «الموقع» للتطبيق من إعدادات الموبايل وهنرسم الخريطة على طول' },
  prompt: { t: 'اللوكيشن مقفول من الموبايل', s: 'شغّل اللوكيشن من الإعدادات السريعة وجرّب تاني' },
  nofix: { t: 'الموبايل مش لاقي إشارة GPS', s: 'استنى شوية أو اطلع مكان مفتوح واللوكيشن هيتحدد لوحده' },
  unsupported: { t: 'اللوكيشن مش متاح', s: 'المتصفح أو الجهاز مش بيسمح بتحديد الموقع' },
};

function OpsMapCard({ o, role, tall }: { o: any; role: 'courier' | 'provider'; tall?: boolean }) {
  const { db } = useStore();
  const courier = o?.courierId ? db.users.find((u) => u.id === o.courierId) : null;
  const [perm, setPerm] = useState<LocPerm | null>(null);
  const [busy, setBusy] = useState(false);
  const [noFix, setNoFix] = useState(false);
  useEffect(() => { locationPermission().then(setPerm).catch(() => setPerm('unsupported')); }, []);
  const on = perm === 'granted' && !noFix;
  const ask = async () => {
    setBusy(true);
    try {
      if (perm === 'denied' || perm === 'unsupported') await openLocationSettings();
      else await getPosition();
      const next = await locationPermission();
      setPerm(next);
      setNoFix(false);
    } catch {
      setNoFix(true);
    } finally { setBusy(false); }
  };
  const state = LOC_STATES[perm === 'granted' && noFix ? 'nofix' : (perm || 'prompt')] || LOC_STATES.prompt;
  return (
    <View style={[{ borderRadius: 18, overflow: 'hidden', backgroundColor: '#EEEDE6', height: tall ? 190 : 168, borderWidth: 1, borderColor: C.line }, shadow]}>
      {on && o ? (
        <OrderMapCard compact orderId={o.id} active={!!o.courierId && !['delivered', 'cancelled', 'rejected', 'unavailable'].includes(o.status)} role={role === 'courier' ? 'courier' : 'provider'} courierName={courier?.name || o.courierName} courierPhone={courier?.phone || o.courierPhone} />
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 24 }}>
          <Icon name="location-outline" size={26} color="#B4741A" />
          <T w="black" size={13} color={C.dark3}>{state.t}</T>
          <T size={10.5} color={C.sub} align="center">{state.s}</T>
          <Pressable onPress={ask} disabled={busy} style={{ marginTop: 4, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.dark, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7, opacity: busy ? 0.6 : 1 }}>
            <Icon name="locate" size={13} color={C.gold} />
            <T w="black" size={11} color={C.gold}>{busy ? 'بنحدد موقعك…' : 'فعّل اللوكيشن'}</T>
          </Pressable>
        </View>
      )}
      <View style={{ position: 'absolute', top: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.94)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: on ? C.green : '#C98F0A' }} />
        <T w="black" size={10.5} color={C.dark3}>{on ? 'لوكيشن شغال' : 'مفيش لوكيشن'}</T>
      </View>
      {!!o && on && (
        <View style={{ position: 'absolute', bottom: 10, left: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.96)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 }}>
          <Icon name="navigate" size={12} color={C.green} />
          <T w="black" size={11} color={C.dark3}>{[kmOf(o), minsOf(o)].filter(Boolean).join(' · ') || distOf(o)}</T>
        </View>
      )}
    </View>
  );
}

/** «جاهز تستلم طلبات جديدة» + the available button. */
function OpsAvailBar({ role = 'courier' }: { role?: 'courier' | 'provider' }) {
  const me = useMe()!;
  const { db } = useStore();
  const prov = db.providers.find((p) => p.ownerId === me.id);
  const on = role === 'courier' ? !!me.available : !!prov?.open;
  const live = role === 'courier'
    ? db.orders.filter((o) => o.courierId === me.id && LIVE.includes(o.status))
    : db.orders.filter((o) => o.providerId === prov?.id && LIVE.includes(o.status));
  const toggle = () => {
    if (on && live.length > 0) return toast(role === 'courier' ? 'أكمل طلباتك الحالية قبل إيقاف الاستقبال' : 'خلّص الطلبات الشغالة قبل ما تقفل المحل', 'err');
    if (role === 'courier') {
      setAvailable(me.id, !on);
      toast(!on ? 'أنت الآن متاح لاستقبال الطلبات' : 'تم إيقاف استقبال الطلبات');
    } else if (prov) {
      updateProvider(prov.id, { open: !on });
      toast(!on ? 'المحل فتح لاستقبال الطلبات' : 'المحل اتقفل');
    }
  };
  const title = role === 'courier' ? (on ? 'متاح للطلبات' : 'مش متاح') : (on ? 'المحل مفتوح' : 'المحل مقفول');
  const note = role === 'courier'
    ? (on ? 'جاهز تستلم طلبات جديدة' : 'مش هيجيلك طلبات جديدة لحد ما تفتح')
    : (on ? 'بيستقبل طلبات جديدة دلوقتي' : 'مش هيجيله طلبات جديدة لحد ما تفتح');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: on ? '#EAF4EE' : '#F1F3F0', borderRadius: 18, borderWidth: 1, borderColor: on ? '#CFE6DA' : '#E0E5DF', paddingHorizontal: 14, paddingVertical: 13 }}>
      <View style={{ flex: 1 }}>
        <T w="black" size={16} color={on ? C.green : C.sub}>{title}</T>
        <T size={11.5} color={on ? '#4B6B5C' : C.sub} style={{ marginTop: 3 }}>{note}</T>
      </View>
      <Pressable onPress={toggle} style={{ width: 62, height: 34, borderRadius: 17, backgroundColor: on ? C.green : '#C9D4CE', justifyContent: 'center', alignItems: on ? 'flex-end' : 'flex-start', paddingHorizontal: 3 }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#fff' }} />
      </Pressable>
    </View>
  );
}

/** Three small numbers under the availability bar. */
function OpsStats({ rows }: { rows: { v: string; l: string }[] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {rows.map((s) => (
        <View key={s.l} style={{ flex: 1, backgroundColor: '#fff', borderRadius: 15, borderWidth: 1, borderColor: C.line, paddingVertical: 8, alignItems: 'center' }}>
          <T w="black" size={14} color={C.green}>{s.v}</T>
          <T size={9.5} color={C.sub} align="center">{s.l}</T>
        </View>
      ))}
    </View>
  );
}

/** The section line: bold title on the right, a green link on the left. */
function OpsSec({ title, action, onAction, hint }: { title: string; action?: string; onAction?: () => void; hint?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 }}>
      <T w="black" size={12.5} color={C.dark} style={{ flex: 1 }}>{title}</T>
      {!!hint && <T size={10.5} color={C.sub}>{hint}</T>}
      {!!action && (
        <Pressable onPress={onAction}>
          <T w="black" size={11} color={C.green}>{action}</T>
        </Pressable>
      )}
    </View>
  );
}

/** The order card: number + status, name, address, chips and the action button inside the card. */
const ACTION_ICON: Record<string, string> = { accept: 'checkmark-circle', pickup: 'bag-handle', go: 'bicycle', arrive: 'navigate', deliver: 'bag-check', ready: 'bag-check', courier_accept: 'checkmark-circle' };

function CardChip({ icon, text, green }: { icon: string; text: string; green?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: green ? '#EAF4EE' : '#F4F6F3', borderWidth: 1, borderColor: green ? '#CFE6DA' : C.line, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
      <Icon name={icon} size={12} color={C.green} />
      <T w="bold" size={11} color={green ? C.green : C.dark3}>{text}</T>
    </View>
  );
}

export function OpsOrderCard({ o, onPress, perspective, children }: { o: any; onPress: () => void; perspective: 'courier' | 'provider'; children?: React.ReactNode }) {
  const chip = chipFor(o, perspective);
  const name = perspective === 'courier' ? (o.providerName || 'المحل') : (o.customerName || 'العميل');
  const items = (o.items || []).length;
  const primary = primaryAction(o, perspective);
  const me = useMe();
  const km = kmOf(o);
  const mins = minsOf(o);
  const run = () => {
    if (!primary || !me) return;
    const doIt = () => {
      const r = orderAction(o.id, primary.action as any, me);
      if (!r.ok) toast(r.error, 'err');
    };
    if (primary.confirm) confirmDialog({ title: 'تأكيد التسليم', message: primary.confirm, confirmText: 'تم التسليم', onConfirm: doIt });
    else doIt();
  };
  return (
    <Card onPress={onPress} style={{ gap: 0, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T w="black" size={13} style={{ backgroundColor: '#F1F3EF', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start', overflow: 'hidden' }}>{`#${o.number}`}</T>
        </View>
        <View style={{ backgroundColor: chip.soft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
          <T w="black" size={10} color={chip.color}>{chip.label}</T>
        </View>
      </View>
      <T w="black" size={15} numberOfLines={1} style={{ marginTop: 8 }}>{name}</T>
      {perspective === 'courier' && <T size={11.5} color={C.sub} style={{ marginTop: 2 }}>{`توصيل لـ ${o.customerName || 'العميل'}`}</T>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 6 }}>
        <Icon name="location-outline" size={13} color={C.green} />
        <T size={12.5} color={C.dark3} numberOfLines={1} style={{ flex: 1 }}>{o.address || o.regionName || '—'}</T>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 9 }}>
        <CardChip icon="receipt-outline" text={`${items} ${items === 1 ? 'صنف' : 'أصناف'}`} />
        {!!km && <CardChip icon="navigate" text={km} />}
        {!!mins && <CardChip icon="time-outline" text={mins} />}
        <CardChip icon="cash" text={`كاش ${money(o.total)}`} green />
      </View>
      {!!primary && (
        <Pressable onPress={run} style={{ marginTop: 11, backgroundColor: C.gold, borderRadius: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 }}>
          <Icon name={ACTION_ICON[primary.action] || 'checkmark'} size={16} color={C.dark} />
          <T w="black" size={14} color={C.dark}>{primary.title}</T>
        </Pressable>
      )}
      {children}
    </Card>
  );
}

/** A person the courier or the shop has to reach: name, area, address, call and WhatsApp. */
function ContactCard({ title, name, area, addr, phone, waText, masked, note }: { title: string; name: string; area?: string; addr?: string; phone?: string; waText: string; masked?: boolean; note?: string }) {
  return (
    <Card style={{ gap: 10 }}>
      <T w="black" size={13} color={C.dark3}>{title}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
          <T w="black" size={16} color={C.green}>{(name || '؟').slice(0, 1)}</T>
        </View>
        <View style={{ flex: 1 }}>
          <T w="bold" size={14.5}>{name}</T>
          {!!area && <T size={11.5} color={C.sub} style={{ marginTop: 1 }}>{area}</T>}
        </View>
      </View>
      {masked ? (
        <T size={12} color={C.sub} style={{ backgroundColor: C.bg, borderRadius: 12, padding: 10 }}>🔒 أُخفيت بيانات العميل للخصوصية بعد انتهاء الطلب</T>
      ) : (
        <>
          {!!addr && <T size={12.5} color={C.dark3} style={{ lineHeight: 20 }}>{addr}</T>}
          {!!note && <T size={12} color={C.sub}>{note}</T>}
          {!!phone && (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn small variant="soft" icon="call" title="اتصال" style={{ flex: 1 }} onPress={() => callPhone(phone)} />
              <Btn small variant="soft" icon="logo-whatsapp" title="واتساب" style={{ flex: 1 }} onPress={() => openWhats(phone, waText)} />
            </View>
          )}
        </>
      )}
    </Card>
  );
}

/** What is in the order and what it costs. */
function ItemsCard({ o }: { o: any }) {
  const isCustom = o.providerType === 'custom';
  const waiting = (o.request && ['pending', 'unavailable'].includes(o.status)) || (isCustom && o.errandQuote === 'open');
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T w="black" size={13} color={C.dark3} style={{ flex: 1 }}>{`${(o.items || []).length} أصناف`}</T>
        <T w="black" size={14} color={C.goldDeep}>{waiting ? 'لسه' : money(o.total)}</T>
      </View>
      {o.request?.text ? <T w="semi" size={13} color={C.dark3}>📝 {o.request.text}</T> : null}
      {isCustom ? <T w="semi" size={13} color={C.dark3}>🎁 {o.customText}</T> : null}
      {!isCustom && !o.request ? (o.items || []).map((i: any) => (
        <View key={i.productId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <T size={18}>{i.emoji}</T>
          <T w="semi" size={13} style={{ flex: 1 }}>{i.qty}× {i.name}</T>
          <T w="bold" size={13}>{money(i.price * i.qty)}</T>
        </View>
      )) : null}
      {!waiting && (
        <>
          <View style={{ height: 1, backgroundColor: C.line }} />
          <View style={{ flexDirection: 'row' }}><T size={12.5} color={C.sub} style={{ flex: 1 }}>{isCustom ? 'المشتريات' : 'المجموع'}</T><T w="bold" size={12.5}>{money(o.subtotal)}</T></View>
          {!!o.discount && <View style={{ flexDirection: 'row' }}><T size={12.5} color={C.green} style={{ flex: 1 }}>خصم</T><T w="bold" size={12.5} color={C.green}>- {money(o.discount)}</T></View>}
          <View style={{ flexDirection: 'row' }}><T size={12.5} color={C.sub} style={{ flex: 1 }}>التوصيل</T><T w="bold" size={12.5} color={o.courierFee != null ? C.green : undefined}>{o.courierFee != null ? 'مجاني' : money(o.deliveryFee)}</T></View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T w="black" size={15} style={{ flex: 1 }}>الإجمالي</T>
            <T w="black" size={17} color={C.goldDeep}>{money(o.total)}</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="cash" size={15} color={C.green} /><T size={12} color={C.green} w="semi">الدفع كاش عند الاستلام</T></View>
        </>
      )}
    </Card>
  );
}

/** The route: the shop and the customer with a dashed line between them. */
function RouteCard({ o, role }: { o: any; role: 'courier' | 'provider' }) {
  const a = role === 'courier' ? { t: o.providerName || 'المحل', s: o.providerRegionName || '' } : { t: o.customerName || 'العميل', s: o.address || '' };
  const b = role === 'courier' ? { t: o.customerName || 'العميل', s: o.address || '' } : { t: o.providerName || 'المحل', s: o.providerRegionName || '' };
  const line = (dot: string, x: { t: string; s: string }, last?: boolean) => (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ alignItems: 'center', width: 14 }}>
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: dot }} />
        {!last && <View style={{ flex: 1, width: 2, marginVertical: 2, borderLeftWidth: 2, borderStyle: 'dashed', borderColor: '#C9D4CC' }} />}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : 14 }}>
        <T w="black" size={12.5} color={C.dark3}>{x.t}</T>
        {!!x.s && <T size={11} color={C.sub} style={{ marginTop: 1 }}>{x.s}</T>}
      </View>
    </View>
  );
  return (
    <Card style={{ gap: 0 }}>
      {line(C.green, a)}
      {line(C.gold, b, true)}
    </Card>
  );
}

/** The gold button that stays at the bottom of the order screen. */
function primaryAction(o: any, role: 'courier' | 'provider') {
  if (role !== 'courier') {
    if (o.status === 'pending' && !o.request) return { title: 'قبول الطلب', action: 'accept' as const, confirm: null };
    if (o.status === 'accepted' && !o.request) return { title: 'الطلب جاهز للاستلام', action: 'ready' as const, confirm: null };
    return null;
  }
  if (!o.courierId && ['accepted', 'ready'].includes(o.status)) return { title: 'قبول التوصيل', action: 'courier_accept' as const, confirm: null };
  if (['accepted', 'ready'].includes(o.status)) return { title: 'استلمت الطلب', action: 'pickup' as const, confirm: null };
  if (o.status === 'picked_up') return { title: 'أنا في الطريق', action: 'go' as const, confirm: null };
  if (o.status === 'on_the_way') return { title: 'وصلت المكان', action: 'arrive' as const, confirm: null };
  if (o.status === 'arrived') return { title: 'سلمت الطلب', action: 'deliver' as const, confirm: `هل استلمت ${money(o.total)} كاش من العميل؟` };
  return null;
}

/* ------------------------------ screens ------------------------------ */

/** Courier home: profile strip, map, availability, today's numbers, live orders. */
export function OpsCourierHome({ go }: any) {
  const nav: any = useNavigation();
  const { db } = useStore();
  const me = useMe()!;
  const mine = db.orders.filter((o) => o.courierId === me.id && LIVE.includes(o.status)).sort((a, b) => b.updatedAt - a.updatedAt);
  const doneToday = db.orders.filter((o) => o.courierId === me.id && o.status === 'delivered' && isToday(o.updatedAt));
  const earn = doneToday.reduce((s, o) => s + (o.courierFee ?? o.deliveryFee), 0);
  const on = !!me.available;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <OpsTop role="courier" home title={me.name} subtitle={`${on ? 'متاح' : 'مش متاح'} · ${(me as any).area || 'أبيس'}`} state={on} onAccount={() => go?.('profile')} />
      <ScrollView contentContainerStyle={{ paddingBottom: 28 }}>
        <View style={{ paddingHorizontal: 12, marginTop: 10, gap: 10 }}>
          <OpsAvailBar />
          <OpsSec title={`الطلبات الشغالة · ${mine.length}`} action="كل الطلبات ›" onAction={() => go?.('orders')} />
          {mine.slice(0, 3).map((o) => (
            <OpsOrderCard key={o.id} o={o} perspective="courier" onPress={() => nav.navigate('OrderDetail', { id: o.id })} />
          ))}
          {mine.length === 0 && (
            <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 22 }}>
              <Icon name="bicycle" size={26} color={C.sub} />
              <T w="bold" size={13.5}>مفيش طلبات شغالة دلوقتي</T>
            </Card>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** Courier orders list: the same header, map and cards, with the sticky «سلمت الطلب» button. */
export function OpsCourierOrders({ navigation, go }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const mine = db.orders.filter((o) => o.courierId === me.id && LIVE.includes(o.status)).sort((a, b) => b.updatedAt - a.updatedAt);
  const offers = db.orders.filter((o) => !o.courierId && ['pending', 'accepted', 'ready'].includes(o.status));
  const list = mine.length ? mine : [];
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <OpsTop role="courier" title="الطلبات الشغالة" onBack={() => go?.('work')} />
      <ScrollView contentContainerStyle={{ paddingBottom: 96 }}>
        <OpsProfileCard role="courier" mineCount={mine.length} />
        <View style={{ paddingHorizontal: 12, marginTop: 12 }}>
          <OpsMapCard o={mine[0] || null} role="courier" />
        </View>
        <View style={{ paddingHorizontal: 12, marginTop: 10, gap: 10 }}>
          <OpsSec title={`الطلبات الشغالة (${list.length})`} hint="اختار طلب تشوف تفاصيله" />
          {list.map((o) => (
            <OpsOrderCard key={o.id} o={o} perspective="courier" onPress={() => navigation.navigate('OrderDetail', { id: o.id })} />
          ))}
          {list.length === 0 && (
            <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 22 }}>
              <Icon name="bicycle" size={26} color={C.sub} />
              <T w="bold" size={13.5}>مفيش طلبات شغالة دلوقتي</T>
              <T size={11.5} color={C.sub} align="center">{offers.length ? `في ${offers.length} طلب مستني مندوب` : 'خليك متاح وهنبلّغك أول ما يجي طلب'}</T>
            </Card>
          )}
        </View>
      </ScrollView>
      {list.length > 0 && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: C.bg }}>
          <Btn title="سلمت الطلب" icon="checkmark-done" variant="gold" full onPress={() => navigation.navigate('OrderDetail', { id: list[0].id })} />
        </View>
      )}
    </View>
  );
}

/** The motivational card the mockup shows after a step: a check, a title, a line, an optional pill, and a button.
 *  It closes by itself after 2.2 seconds, like the approved mockup. */
function OpsPraise({ cfg, onClose, onGo }: { cfg: { t: string; s: string; pill?: string } | null; onClose: () => void; onGo: () => void }) {
  useEffect(() => {
    if (!cfg) return;
    const id = setTimeout(onClose, 2200);
    return () => clearTimeout(id);
  }, [cfg, onClose]);
  if (!cfg) return null;
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,20,15,0.45)', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <View style={{ width: '100%', maxWidth: 320, backgroundColor: '#fff', borderRadius: 22, paddingVertical: 22, paddingHorizontal: 18, alignItems: 'center', gap: 8 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.greenSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="checkmark" size={30} color={C.green} />
          </View>
          <T w="black" size={17} align="center">{cfg.t}</T>
          <T size={12.5} color={C.sub} align="center">{cfg.s}</T>
          {!!cfg.pill && (
            <View style={{ backgroundColor: C.goldSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, marginTop: 2 }}>
              <T w="black" size={11.5} color={C.goldDeep}>{cfg.pill}</T>
            </View>
          )}
          <Pressable onPress={onGo} style={{ marginTop: 8, backgroundColor: C.gold, borderRadius: 999, paddingVertical: 10, paddingHorizontal: 26 }}>
            <T w="black" size={13} color={C.dark}>رجوع للطلبات</T>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

/** The order screen for the courier and the shop, in the mockup shape: map, order line, tracker, route, contacts, items, note. */
export function OpsOrderDetail({ navigation, route }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const o = db.orders.find((x) => x.id === route.params.id);
  if (!o) return <View style={{ flex: 1, backgroundColor: C.bg }}><Header title="الطلب" onBack={() => navigation.goBack()} /><View style={{ padding: 20 }}><T size={13} color={C.sub}>الطلب غير موجود</T></View></View>;
  const role: 'courier' | 'provider' = me.role === 'courier' ? 'courier' : 'provider';
  const provider = db.providers.find((p) => p.id === o.providerId);
  const courier = o.courierId ? db.users.find((u) => u.id === o.courierId) : null;
  const chip = chipFor(o, role);
  const shopPhone = provider?.phone || '';
  const custPhone = o.privacyMasked ? '' : o.phone;
  const courierPhone = courier?.phone || o.courierPhone || '';
  const items = (o.items || []).length;
  const primary = primaryAction(o, role);
  const [praise, setPraise] = useState<{ t: string; s: string; pill?: string } | null>(null);

  const doAction = (action: any) => {
    const r = orderAction(o.id, action, me);
    if (!r.ok) return toast(r.error, 'err');
    // the motivational card after each step, exactly like the mockup
    if (action === 'pickup') setPraise({ t: 'برافو! استلمت الطلب', s: `يلا للعميل «${o.customerName || 'العميل'}»`, pill: distOf(o) });
    else if (action === 'ready') setPraise({ t: 'برافو! الطلب جاهز', s: 'مستني المندوب يوصلك المحل' });
    else if (action === 'deliver') setPraise({ t: 'تم التسليم!', s: `#${o.number} خلص · ${o.customerName || 'العميل'}`, pill: `${role === 'courier' ? 'المبلغ المحصّل' : 'قيمة الطلب'} ${money(o.total)}` });
  };

  const runPrimary = () => {
    if (!primary) return;
    if (primary.confirm) {
      return confirmDialog({ title: 'تأكيد التسليم', message: primary.confirm, confirmText: 'تم التسليم', onConfirm: () => doAction(primary.action) });
    }
    doAction(primary.action);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <OpsTop role={role} title="تفاصيل الطلب" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 12, gap: 10, paddingBottom: primary ? 96 : 32 }}>
        <OpsMapCard o={o} role={role} tall />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 15, paddingHorizontal: 11, paddingVertical: 9 }}>
          <View style={{ flex: 1 }}>
            <T w="black" size={12.5} color={C.dark3}>{`#${o.number} · ${new Date(o.createdAt).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}`}</T>
            <T size={10} color={C.sub} style={{ marginTop: 1 }}>{`${distLine(o)} · ${items} ${items === 1 ? 'صنف' : 'أصناف'}`}</T>
          </View>
          <View style={{ backgroundColor: chip.soft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 }}>
            <T w="black" size={9.5} color={chip.color}>{chip.label}</T>
          </View>
        </View>

        <OpsTracker o={o} role={role} />

        <OpsSec title="تفاصيل الطلب" hint="المسار والأصناف" />
        <RouteCard o={o} role={role} />

        {role === 'courier' && (
          <ContactCard
            title="بيانات المحل"
            name={o.providerName || provider?.name || 'المحل'}
            area={o.providerRegionName || provider?.regionName}
            addr={provider?.address || o.providerRegionName || ''}
            phone={shopPhone}
            waText={`أنا المندوب من أطلب أبيس، جاي أستلم طلب ${o.number}`}
          />
        )}

        <ContactCard
          title="بيانات العميل"
          name={o.customerName || 'العميل'}
          area={o.regionName}
          addr={o.address}
          phone={custPhone}
          masked={!!o.privacyMasked}
          note={o.notes ? `ملاحظة العميل: ${o.notes}` : ''}
          waText={role === 'courier'
            ? `أنا المندوب من أطلب أبيس، في الطريق ليك — طلب ${o.number}`
            : `أنا من ${o.providerName || 'المحل'}، بخصوص طلبك ${o.number}`}
        />

        {role === 'provider' && (
          <ContactCard
            title="بيانات المندوب"
            name={o.courierId ? (courier?.name || o.courierName || 'المندوب') : 'لسه ما اتعينش مندوب'}
            area={courier?.vehicle || o.courierVehicle}
            addr=""
            phone={o.courierId ? courierPhone : ''}
            note={o.courierId ? '' : 'هنبلّغك أول ما مندوب يقبل الطلب ويستلمه من المحل'}
            waText={`أنا من ${o.providerName || 'المحل'}، بخصوص طلب ${o.number}`}
          />
        )}

        <ItemsCard o={o} />

        {role === 'courier' && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, backgroundColor: '#EAF4EE', borderWidth: 1, borderColor: '#CFE6DA', borderRadius: 14, paddingVertical: 10, alignItems: 'center' }}>
              <T w="black" size={15} color={C.green}>{money(o.total)}</T>
              <T size={10} color="#4B6B5C">الكاش المطلوب تحصيله</T>
            </View>
            <View style={{ flex: 1, backgroundColor: '#EAF4EE', borderWidth: 1, borderColor: '#CFE6DA', borderRadius: 14, paddingVertical: 10, alignItems: 'center' }}>
              <T w="black" size={15} color={C.green}>{money(o.courierFee ?? o.deliveryFee ?? 0)}</T>
              <T size={10} color="#4B6B5C">أجرتك عن الطلب</T>
            </View>
          </View>
        )}

        {!!o.notes && (
          <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 10, gap: 3 }}>
            <T w="black" size={10.5} color={C.goldDeep}>ملاحظة العميل</T>
            <T size={11.5} color="#5C4A16">{o.notes}</T>
          </View>
        )}

        {role === 'courier' && <FeeApprovalCard o={o} />}
        {role === 'courier' && <VehicleChangeCard o={o} />}
        {db.settings.features?.ratings !== false && <RateOrderCard o={o} />}

        <OrderActionsBlock o={o} me={me} navigation={navigation} />
      </ScrollView>

      <OpsPraise cfg={praise} onClose={() => setPraise(null)} onGo={() => { setPraise(null); navigation.goBack(); }} />
      {!!primary && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: C.bg }}>
          <Btn title={primary.title} icon="checkmark-done" variant="gold" full onPress={runPrimary} />
        </View>
      )}
    </View>
  );
}

/** Courier earnings (and the shop's sales): today / week / month, cash in hand, the last operations. */
export function OpsEarnings({ role = 'courier' as 'courier' | 'provider' }: { role?: 'courier' | 'provider' }) {
  const { db } = useStore();
  const me = useMe()!;
  const prov = role === 'provider' ? db.providers.find((p) => p.ownerId === me.id) : null;
  const done = db.orders
    .filter((o) => o.status === 'delivered' && (role === 'courier' ? o.courierId === me.id : o.providerId === prov?.id))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const share = (o: any) => (role === 'courier' ? (o.courierFee ?? o.deliveryFee) : o.subtotal);
  const startOf = (days: number) => Date.now() - days * 86400000;
  const sum = (from: number) => done.filter((o) => o.updatedAt >= from).reduce((s, o) => s + share(o), 0);
  const cash = done.filter((o) => isToday(o.updatedAt) && o.payMethod !== 'card').reduce((s, o) => s + (role === 'courier' ? o.total : o.subtotal), 0);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <OpsTop role={role} title={role === 'courier' ? 'الأرباح' : 'المبيعات'} pill={role === 'courier' ? 'مندوب' : 'مقدم خدمة'} />
      <ScrollView contentContainerStyle={{ padding: 12, gap: 10, paddingBottom: 28 }}>
        <OpsStats rows={[{ v: money(sum(startOf(1))), l: 'النهاردة' }, { v: money(sum(startOf(7))), l: 'الأسبوع' }, { v: money(sum(startOf(30))), l: 'الشهر' }]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 15, paddingHorizontal: 12, paddingVertical: 11 }}>
          <T w="semi" size={12.5} color={C.dark3} style={{ flex: 1 }}>{role === 'courier' ? 'كاش معاك' : 'كاش في الدرج'}</T>
          <T w="black" size={15} color={C.green}>{money(cash)}</T>
        </View>
        <OpsSec title={role === 'courier' ? 'آخر العمليات' : 'آخر الطلبات'} />
        {done.slice(0, 6).map((o) => (
          <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 15, paddingHorizontal: 12, paddingVertical: 10 }}>
            <IconBubble icon={role === 'courier' ? 'wallet' : 'checkmark'} color={C.green} bg={C.greenSoft} size={30} />
            <View style={{ flex: 1 }}>
              <T w="black" size={12.5} numberOfLines={1}>{`#${o.number} · ${role === 'courier' ? (o.providerName || 'المحل') : (o.customerName || 'العميل')}`}</T>
              <T size={10} color={C.sub} style={{ marginTop: 1 }}>{fmtDateTime(o.updatedAt)}</T>
            </View>
            <T w="black" size={12.5} color={C.green}>{money(share(o))}</T>
          </View>
        ))}
        {done.length === 0 && (
          <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 22 }}>
            <Icon name="wallet" size={24} color={C.sub} />
            <T w="bold" size={13}>مفيش عمليات لسه</T>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

/** The courier account screen in the mockup shape: the profile strip, the three stats, then the account rows.
 *  Every row does its real job; there are no placeholder rows. */
export function OpsAccount({ navigation, go }: any) {
  const { db } = useStore();
  const insets = useSafeAreaInsets();
  const me = useMe()!;
  const [edit, setEdit] = useState(false);
  const [pw, setPw] = useState(false);
  const [sup, setSup] = useState(false);
  const [name, setName] = useState(me.name);
  const [address, setAddress] = useState(me.address || '');
  const [regionId, setRegionId] = useState(me.regionId || '');
  const [phone2, setPhone2] = useState((me as any).phone2 || '');
  const canInstall = useInstallVisible();
  const install = useInstall();
  const [o, setO] = useState('');
  const [n, setN] = useState('');
  const [push, setPush] = useState('');
  useEffect(() => { let dead = false; pushState().then((v) => { if (!dead) setPush(String(v)); }).catch(() => {}); return () => { dead = true; }; }, []);
  const done = db.orders.filter((x) => x.courierId === me.id && x.status === 'delivered');
  const today = done.filter((x) => isToday(x.updatedAt));
  const earn = today.reduce((s, x) => s + (x.courierFee ?? x.deliveryFee), 0);
  const rating = (me as any).rating ?? (me as any).stars ?? null;
  const supportLines: { name: string; phone: string }[] = (db.settings.supportLines?.length ? db.settings.supportLines : (db.settings.supportPhones?.length ? db.settings.supportPhones.map((x) => ({ name: '', phone: x })) : [{ name: db.settings.supportName || '', phone: db.settings.supportPhone || '01004379508' }])).filter((l) => l.phone);
  const supportNums = supportLines.map((l) => l.phone);
  const notifySub = push === 'granted' ? 'مفعّلة · صوت + اهتزاز' : push === 'denied' ? 'مقفولة من إعدادات الموبايل' : 'فعّل التنبيهات';
  const Row = ({ label, sub, onPress, danger }: any) => (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T w="black" size={14} color={danger ? C.red : C.text}>{label}</T>
        {!!sub && <T size={11.5} color={C.sub}>{sub}</T>}
      </View>
      <Icon name="chevron-back" size={16} color={C.sub} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <OpsTop role="courier" title="الحساب" onBack={() => go?.('work')} />
      <ScrollView contentContainerStyle={{ padding: 12, gap: 10, paddingBottom: insets.bottom + 96 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
            <T w="black" size={20} color={C.dark}>{me.name.trim()[0]}</T>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T w="black" size={14}>{me.name}</T>
            <T size={11.5} color={C.sub}>وسيلة التوصيل: {me.vehicle || '—'}</T>
            <T size={11.5} color={C.sub} dir="ltr" style={{ textAlign: 'right' }}>{me.phone}</T>
          </View>
          <Pill label="مندوب" color={C.green} soft={C.greenSoft} />
        </Card>
        <OpsStats rows={[
          { v: rating != null ? `${rating} ★` : '—', l: 'التقييم' },
          { v: String(done.length), l: 'إجمالي الطلبات' },
          { v: money(earn), l: 'أرباح النهاردة' },
        ]} />
        <CourierPhotoCard />
        <Card style={{ paddingVertical: 2 }}><Row label="بياناتي" sub={me.address || 'الاسم والإقامة'} onPress={() => { setName(me.name); setAddress(me.address || ''); setRegionId(me.regionId || ''); setPhone2((me as any).phone2 || ''); setEdit(true); }} /></Card>
        <Card style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <Icon name="bicycle" size={24} color={C.goldDeep} />
          <View style={{ flex: 1, gap: 2 }}>
            <T w="bold" size={13.5}>وسيلة التوصيل: {me.vehicle || '—'}</T>
            <T size={11.5} color={C.sub}>الحالة: {me.available ? 'متاح للعمل' : 'غير متاح'}</T>
          </View>
        </Card>
        {canInstall && <Card style={{ paddingVertical: 2 }}><Row label="تثبيت على الشاشة الرئيسية" sub="يفتح زي التطبيق وخفيف (للويب فقط)" onPress={install.press} /></Card>}
        {install.sheet}
        <Card style={{ paddingVertical: 2 }}><Row label="الحساب البنكي" sub="كاش" onPress={() => toast('التحويل البنكي مش متاح للمندوبين حاليًا — الحساب بيتم كاش')} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="الإشعارات" sub={notifySub} onPress={() => openPushSettings()} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="اللغة" sub="العربية" onPress={() => toast('التطبيق عربي حاليًا')} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="تغيير كلمة المرور" onPress={() => setPw(true)} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="الدعم الفني واتساب" sub={supportNums.join(' • ')} onPress={() => supportNums.length > 1 ? setSup(true) : openWhats(supportNums[0] || '01004379508', `مرحباً، أنا ${me.name}`)} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="اتحول لعميل" sub="اطلب من أي متجر بنفس حسابك" onPress={async () => { const r = await switchMode('customer'); if (!r.ok) toast(r.error, 'err'); }} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="تسجيل الخروج" danger onPress={() => confirmDialog({ title: 'تسجيل الخروج', message: 'هل تريد تسجيل الخروج من حسابك؟', confirmText: 'خروج', danger: true, onConfirm: logout })} /></Card>
      </ScrollView>
      <Sheet visible={edit} onClose={() => setEdit(false)} title="تعديل البيانات">
        <Field label="الاسم" icon="person" value={name} onChangeText={setName} />
        <RegionPicker value={regionId} onChange={setRegionId} label="اسم المنطقة" />
        <Field label="العنوان التفصيلي" icon="location" value={address} onChangeText={setAddress} multiline />
        <Field label="رقم هاتف آخر (اختياري)" icon="call" value={phone2} onChangeText={setPhone2} keyboardType="phone-pad" placeholder="رقم احتياطي لو الأول مردش" />
        <Btn title="حفظ" icon="checkmark" onPress={async () => {
          if (name.trim().length < 3) return toast('اكتب الاسم بالكامل', 'err');
          const r = await updateProfile({ name: name.trim(), address: address.trim(), regionId: regionId || null, phone2: phone2.trim() || null });
          if (!r.ok) return toast(r.error, 'err');
          setEdit(false);
          toast('تم حفظ البيانات');
        }} />
      </Sheet>
      <Sheet visible={pw} onClose={() => setPw(false)} title="تغيير كلمة المرور">
        <Field label="كلمة المرور الحالية" icon="lock-closed" value={o} onChangeText={setO} secureTextEntry />
        <Field label="كلمة المرور الجديدة" icon="key" value={n} onChangeText={setN} secureTextEntry />
        <Btn title="تغيير" onPress={async () => {
          const r = await changePassword(me.id, o, n);
          if (!r.ok) return toast(r.error, 'err');
          setO(''); setN(''); setPw(false);
          toast('تم تغيير كلمة المرور');
        }} />
      </Sheet>
      <Sheet visible={sup} onClose={() => setSup(false)} title="الدعم الفني">
        <T size={12.5} color={C.sub}>اختار الرقم اللي تحب تكلم منه الدعم على واتساب.</T>
        {supportLines.map((l) => (
          <Btn key={l.phone} title={l.name ? `${l.name} — ${l.phone}` : l.phone} icon="logo-whatsapp" variant="green" full onPress={() => { setSup(false); openWhats(l.phone, `مرحباً، أنا ${me.name}`); }} />
        ))}
      </Sheet>
    </View>
  );
}

/* --------------------------- the shop's screens --------------------------- */

/** Shop home in the mockup shape: profile strip, the three daily tools, availability, the numbers, live orders. */
export function OpsProviderHome({ navigation, go }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const prov = db.providers.find((p) => p.ownerId === me.id);
  const all = db.orders.filter((o) => o.providerId === prov?.id);
  const live = all.filter((o) => ['pending', 'accepted', 'quoted', 'ready', 'picked_up', 'on_the_way', 'arrived'].includes(o.status)).sort((a, b) => b.updatedAt - a.updatedAt);
  const fresh = all.filter((o) => ['pending', 'accepted'].includes(o.status));
  const doneToday = all.filter((o) => o.status === 'delivered' && isToday(o.updatedAt));
  const sales = doneToday.reduce((s, o) => s + o.subtotal, 0);
  const on = !!prov?.open;
  // one card for the menu/products, named after the shop's own activity, plus the invoices
  const quick = [
    { t: prov?.type === 'restaurant' ? 'المنيو' : 'المنتجات', s: '', icon: 'pricetags', go: 'catalog' },
    { t: 'الفواتير', s: '', icon: 'document-text', go: 'invoices' },
    { t: 'بيانات المحل', s: '', icon: 'storefront', go: 'settings' },
  ];
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <OpsTop role="provider" home title={prov?.name || me.name} subtitle={`${on ? 'مفتوح' : 'مقفول'} · ${prov?.regionName || prov?.address || 'أبيس'}`} state={on} onAccount={() => go?.('profile')} />
      <ScrollView contentContainerStyle={{ paddingBottom: 28 }}>
        <View style={{ paddingHorizontal: 12, marginTop: 10 }}>
          <OpsAvailBar role="provider" />
        </View>
        <View style={{ paddingHorizontal: 12, marginTop: 10, flexDirection: 'row', gap: 8 }}>
          {quick.map((q) => (
            <Pressable key={q.t} onPress={() => go?.(q.go)} style={{ flex: 1, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingVertical: 9, paddingHorizontal: 6, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 5 }}>
              <Icon name={q.icon} size={15} color={C.green} />
              <T w="black" size={11} align="center" numberOfLines={1}>{q.t}</T>
            </Pressable>
          ))}
        </View>
        <View style={{ paddingHorizontal: 12, marginTop: 10, gap: 10 }}>
          <OpsSec title={fresh.length ? `الطلبات الحالية · ${fresh.length} جديد` : 'الطلبات الحالية'} action="كل الطلبات ›" onAction={() => go?.('orders')} />
          {live.slice(0, 3).map((o) => (
            <OpsOrderCard key={o.id} o={o} perspective="provider" onPress={() => navigation.navigate('OrderDetail', { id: o.id })} />
          ))}
          {live.length === 0 && (
            <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 22 }}>
              <Icon name="receipt" size={26} color={C.sub} />
              <T w="bold" size={13.5}>مفيش طلبات شغالة دلوقتي</T>
            </Card>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/** Shop orders list: the same header and cards, with the shop's next action pinned at the bottom. */
export function OpsProviderOrders({ navigation, go }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const prov = db.providers.find((p) => p.ownerId === me.id);
  const live = db.orders.filter((o) => o.providerId === prov?.id && ['pending', 'accepted', 'quoted', 'ready', 'picked_up', 'on_the_way', 'arrived'].includes(o.status)).sort((a, b) => b.updatedAt - a.updatedAt);
  const next = live.find((o) => primaryAction(o, 'provider'));
  const act = next ? primaryAction(next, 'provider') : null;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <OpsTop role="provider" title="الطلبات الواردة" onBack={() => go?.('home')} />
      <ScrollView contentContainerStyle={{ paddingBottom: 96 }}>
        <OpsProfileCard role="provider" mineCount={live.length} name={prov?.name} />
        <View style={{ paddingHorizontal: 12, marginTop: 12 }}>
          <OpsMapCard o={live[0] || null} role="provider" />
        </View>
        <View style={{ paddingHorizontal: 12, marginTop: 10, gap: 10 }}>
          <OpsSec title={`الطلبات الواردة (${live.length})`} hint="اختار طلب تشوف تفاصيله" />
          {live.map((o) => (
            <OpsOrderCard key={o.id} o={o} perspective="provider" onPress={() => navigation.navigate('OrderDetail', { id: o.id })} />
          ))}
          {live.length === 0 && (
            <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 22 }}>
              <Icon name="receipt" size={26} color={C.sub} />
              <T w="bold" size={13.5}>مفيش طلبات شغالة دلوقتي</T>
            </Card>
          )}
        </View>
      </ScrollView>
      {!!next && !!act && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: C.bg }}>
          <Btn title={act.title} icon="checkmark-done" variant="gold" full onPress={() => {
            const r = orderAction(next.id, act.action, me);
            if (!r.ok) toast(r.error, 'err'); else toast('تم');
          }} />
        </View>
      )}
    </View>
  );
}

/** Shop account in the mockup shape, with the shop settings one tap away. */
export function OpsProviderAccount({ navigation, go }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const insets = useSafeAreaInsets();
  const prov = db.providers.find((p) => p.ownerId === me.id);
  const [pw, setPw] = useState(false);
  const [sup, setSup] = useState(false);
  const [pEdit, setPEdit] = useState(false);
  const [pName, setPName] = useState(me.name);
  const [pAddress, setPAddress] = useState(me.address || '');
  const [pRegion, setPRegion] = useState(me.regionId || '');
  const [pPhone2, setPPhone2] = useState((me as any).phone2 || '');
  const canInstall = useInstallVisible();
  const install = useInstall();
  const [o, setO] = useState('');
  const [n, setN] = useState('');
  const [push, setPush] = useState('');
  useEffect(() => { let dead = false; pushState().then((v) => { if (!dead) setPush(String(v)); }).catch(() => {}); return () => { dead = true; }; }, []);
  const all = db.orders.filter((x) => x.providerId === prov?.id);
  const doneToday = all.filter((x) => x.status === 'delivered' && isToday(x.updatedAt));
  const sales = doneToday.reduce((s, x) => s + x.subtotal, 0);
  const supportLines: { name: string; phone: string }[] = (db.settings.supportLines?.length ? db.settings.supportLines : [{ name: db.settings.supportName || '', phone: db.settings.supportPhone || '01004379508' }]).filter((l) => l.phone);
  const supportNums = supportLines.map((l) => l.phone);
  const notifySub = push === 'granted' ? 'مفعّلة · صوت + اهتزاز' : push === 'denied' ? 'مقفولة من إعدادات الموبايل' : 'فعّل التنبيهات';
  const Row = ({ label, sub, onPress, danger }: any) => (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T w="black" size={14} color={danger ? C.red : C.text}>{label}</T>
        {!!sub && <T size={11.5} color={C.sub}>{sub}</T>}
      </View>
      <Icon name="chevron-back" size={16} color={C.sub} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <OpsTop role="provider" title="الحساب" onBack={() => go?.('home')} />
      <ScrollView contentContainerStyle={{ padding: 12, gap: 10, paddingBottom: insets.bottom + 96 }}>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}>
            <T w="black" size={20} color={C.dark}>{(prov?.name || me.name).trim()[0]}</T>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T w="black" size={14}>{prov?.name || me.name}</T>
            <T size={11.5} color={C.sub}>{prov?.address || '—'}</T>
            <T size={11.5} color={C.sub} dir="ltr" style={{ textAlign: 'right' }}>{prov?.phone || me.phone}</T>
          </View>
          <Pill label="مقدم خدمة" color={C.green} soft={C.greenSoft} />
        </Card>
        <OpsStats rows={[
          { v: prov?.rating ? `${prov.rating} ★` : '—', l: 'التقييم' },
          { v: String(all.filter((x) => x.status === 'delivered').length), l: 'إجمالي الطلبات' },
          { v: money(sales), l: 'مبيعات النهاردة' },
        ]} />
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <T w="bold" size={14}>{prov?.open ? 'المحل مفتوح لاستقبال الطلبات' : 'المحل مقفول حالياً'}</T>
            <T size={11.5} color={C.sub}>يظهر للعملاء حسب هذه الحالة</T>
          </View>
          <Toggle value={!!prov?.open} onValueChange={(v) => prov && updateProvider(prov.id, { open: v })} />
        </Card>
        {!!prov && <ProviderFinanceCard providerId={prov.id} />}
        {!!prov && <ProviderDaysCard providerId={prov.id} />}
        <Card style={{ paddingVertical: 2 }}><Row label="بيانات المحل" sub={prov?.address || 'الاسم والعنوان'} onPress={() => go?.('settings')} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="بياناتي الشخصية" sub={me.address || 'الاسم والعنوان ورقم إضافي'} onPress={() => { setPName(me.name); setPAddress(me.address || ''); setPRegion(me.regionId || ''); setPPhone2((me as any).phone2 || ''); setPEdit(true); }} /></Card>
        {canInstall && <Card style={{ paddingVertical: 2 }}><Row label="تثبيت على الشاشة الرئيسية" sub="يفتح زي التطبيق وخفيف (للويب فقط)" onPress={install.press} /></Card>}
        {install.sheet}
        <Card style={{ paddingVertical: 2 }}><Row label="المنيو والأسعار" sub="أضف أصناف وعدّل الأسعار" onPress={() => go?.('catalog')} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="الفواتير" sub="فواتير المحل" onPress={() => go?.('invoices')} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="الحساب البنكي" sub="كاش" onPress={() => toast('التحويل البنكي مش متاح حاليًا — الحساب بيتم كاش')} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="الإشعارات" sub={notifySub} onPress={() => openPushSettings()} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="الدعم الفني واتساب" sub={supportNums.join(' • ')} onPress={() => supportNums.length > 1 ? setSup(true) : openWhats(supportNums[0] || '01004379508', `مرحباً، أنا ${prov?.name || me.name}`)} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="تغيير كلمة المرور" onPress={() => setPw(true)} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="اتحول لعميل" sub="اطلب من أي متجر بنفس حسابك" onPress={async () => { const r = await switchMode('customer'); if (!r.ok) toast(r.error, 'err'); }} /></Card>
        <Card style={{ paddingVertical: 2 }}><Row label="تسجيل الخروج" danger onPress={() => confirmDialog({ title: 'تسجيل الخروج', message: 'هل تريد تسجيل الخروج من حسابك؟', confirmText: 'خروج', danger: true, onConfirm: logout })} /></Card>
      </ScrollView>
      <Sheet visible={pEdit} onClose={() => setPEdit(false)} title="بياناتي الشخصية">
        <Field label="الاسم" icon="person" value={pName} onChangeText={setPName} />
        <RegionPicker value={pRegion} onChange={setPRegion} label="اسم المنطقة" />
        <Field label="العنوان التفصيلي" icon="location" value={pAddress} onChangeText={setPAddress} multiline />
        <Field label="رقم هاتف آخر (اختياري)" icon="call" value={pPhone2} onChangeText={setPPhone2} keyboardType="phone-pad" placeholder="رقم احتياطي لو الأول مردش" />
        <Btn title="حفظ" icon="checkmark" onPress={async () => {
          if (pName.trim().length < 3) return toast('اكتب الاسم بالكامل', 'err');
          const r = await updateProfile({ name: pName.trim(), address: pAddress.trim(), regionId: pRegion || null, phone2: pPhone2.trim() || null });
          if (!r.ok) return toast(r.error, 'err');
          setPEdit(false);
          toast('تم حفظ البيانات');
        }} />
      </Sheet>
      <Sheet visible={pw} onClose={() => setPw(false)} title="تغيير كلمة المرور">
        <Field label="كلمة المرور الحالية" icon="lock-closed" value={o} onChangeText={setO} secureTextEntry />
        <Field label="كلمة المرور الجديدة" icon="key" value={n} onChangeText={setN} secureTextEntry />
        <Btn title="تغيير" onPress={async () => {
          const r = await changePassword(me.id, o, n);
          if (!r.ok) return toast(r.error, 'err');
          setO(''); setN(''); setPw(false);
          toast('تم تغيير كلمة المرور');
        }} />
      </Sheet>
      <Sheet visible={sup} onClose={() => setSup(false)} title="الدعم الفني">
        <T size={12.5} color={C.sub}>اختار الرقم اللي تحب تكلم منه الدعم على واتساب.</T>
        {supportLines.map((l) => (
          <Btn key={l.phone} title={l.name ? `${l.name} — ${l.phone}` : l.phone} icon="logo-whatsapp" variant="green" full onPress={() => { setSup(false); openWhats(l.phone, `مرحباً، أنا ${prov?.name || me.name}`); }} />
        ))}
      </Sheet>
    </View>
  );
}
