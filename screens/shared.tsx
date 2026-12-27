import { useInstallVisible } from '../lib/installApp';
import { useInstall } from '../components/InstallApp';
import { useWide } from '../lib/wide';
import React, { useEffect, useRef, useState } from 'react';
import { View, FlatList, Pressable, Share, KeyboardAvoidingView, Platform, TextInput } from 'react-native';
import { ScrollView } from '../components/KScroll';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { C, R, shadow, FONT } from '../lib/theme';
import {
  T, Icon, Card, Btn, Header, Empty, Row, OrderPill, ApptPill, Pill, IconBubble, EmojiBubble, Sheet, Field, Logo,
  toast, confirmDialog, openWhats, callPhone, IconBtn, SectionTitle, AcctPill, FlagPill,
} from '../components/ui';
import { APP_VERSION } from '../lib/version';
import { ClinicSetActions } from '../components/ClinicSchedule';
import { useStore, useMe, orderAction, apptAction, sendMessage, updateProfile, changePassword, logout, updateProvider, switchMode, setAvailable, markOrderOpened, ackOrder } from '../lib/store';
import { CommissionTrail } from '../components/Finance';
import { needsStaff, FLAGS, ORDER_STATUS, TYPES, money, fmtDateTime, fmtDate, prettyIso, SPEC_EMOJI, readyLabel, isMakerTpl } from '../lib/format';
import { RegionPicker } from '../components/Regions';
import { Order, OrderStatus } from '../lib/types';
import { CourierFeeButton, FeeApprovalCard, FeeWaitNote, VehicleChangeCard, UnclaimedPanel } from '../components/Delivery';
import { QuoteButtons, MakerOrderButtons, RequestPhoto, ErrandQuoteButton } from '../components/Quote';
import { PushCard } from '../components/PushCard';
import { OrderStaffTools } from '../components/StaffTools';
import { OrderBellPanel } from '../components/Bell';
import { LabDetail } from '../components/Lab';
import { SupportChatCard } from '../components/SupportChat';
import { OrderMapCard, MyLocationCard } from '../components/Location';
import { RateOrderCard } from '../components/Ratings';
import { MyCouponsSheet } from '../components/Coupons';
import { VoicePlayer } from '../components/Voice';

/* ---------------- Order detail (all roles) ---------------- */
const STEPS: OrderStatus[] = ['pending', 'accepted', 'ready', 'picked_up', 'on_the_way', 'arrived', 'delivered'];
// a written request is priced by the shop and approved by the customer before it goes to a courier
const STEPS_REQ: OrderStatus[] = ['pending', 'quoted', 'accepted', 'picked_up', 'on_the_way', 'arrived', 'delivered'];
const STEP_LABEL: Record<string, string> = { pending: 'تم الطلب', quoted: 'التسعير', accepted: 'التحضير', ready: 'جاهز', picked_up: 'استلام', on_the_way: 'في الطريق', arrived: 'وصل', delivered: 'تسليم' };

// when a step happened, e.g. "6:04 م" (from the order's history on the server)
const stepTime = (o: { history?: { status: string; at: number }[]; createdAt: number }, s: string) => {
  const at = s === 'pending' ? o.createdAt : o.history?.find((h) => h.status === s)?.at;
  return at ? new Date(at).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }) : '';
};

export function OrderDetailScreen({ navigation, route }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const o = db.orders.find((x) => x.id === route.params.id);
  // a shop that opens its order silences the new-order alarm for it
  useEffect(() => { if (o && me.role === 'provider') markOrderOpened(o.id); }, [o?.id, me.role]);
  // an order the system gave a courier is confirmed the moment he opens it
  useEffect(() => { if (o && me.role === 'courier' && o.autoPending && o.courierId === me.id) ackOrder(o.id); }, [o?.id, o?.autoPending, me.role]);
  if (!o) return <View style={{ flex: 1 }}><Header title="الطلب" onBack={() => navigation.goBack()} /><Empty title="الطلب غير موجود" /></View>;
  const st = ORDER_STATUS[o.status];
  const dead = ['rejected', 'cancelled', 'unavailable'].includes(o.status);
  const isRequest = !!o.request;
const FLOW = isRequest ? STEPS_REQ : STEPS.filter((s) => !(o.providerType === 'custom' && s === 'ready'));
const idx = (() => { const i = FLOW.indexOf(o.status); return i >= 0 ? i : o.status === 'ready' || (o.status === 'quoted' && o.providerType === 'custom') ? FLOW.indexOf('accepted') : -1; })();
  const isCustom = o.providerType === 'custom';
  const courier = o.courierId ? db.users.find((u) => u.id === o.courierId) : null;
  const provider = db.providers.find((p) => p.id === o.providerId);
  const iAmCourier = me.role === 'courier';
  const mine = o.courierId === me.id;

  const act = (a: Parameters<typeof orderAction>[1], reason?: string) => {
    const r = orderAction(o.id, a, me, reason);
    if (!r.ok) toast(r.error, 'err');
    else toast('تم تحديث حالة الطلب');
  };

  const isStaff = me.role === 'admin' || me.role === 'supervisor';
  const adminErrand = me.role === 'admin' && isCustom; // the owner may price and drive an errand himself
  const staffOpen = me.role === 'admin' || (me.role === 'supervisor' && needsStaff(o)); // a supervisor acts only when the shop left the order stuck
  const isShopOwner = me.role === 'provider' && !!o.providerOwnerId && o.providerOwnerId === me.id;
  // chat is open from the moment the order is sent: customer, shop, courier and staff share one thread
  const canChat = !dead && (isStaff || me.id === o.customerId || mine || isShopOwner);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={`طلب ‎#${o.number}`} subtitle={fmtDateTime(o.createdAt)} onBack={() => navigation.goBack()} right={<OrderPill s={o.status} />} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        {/* tracking */}
        <Animated.View entering={Platform.OS === 'web' ? FadeInDown : undefined}>
          <Card style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <IconBubble icon={st.icon} color={st.color} bg={st.soft} />
              <View style={{ flex: 1 }}>
                <T w="black" size={17} color={st.color}>{st.label}</T>
                <T size={12} color={C.sub}>
                  {o.status === 'pending' && (isRequest ? 'تم إرسال طلبك، وسيتم تسعيره قريباً' : 'تم إرسال طلبك للمتجر')}
                  {o.status === 'quoted' && (isCustom ? 'المندوب حدد السعر، راجع الفاتورة ووافق عليها' : 'المتجر حدد السعر، راجع الفاتورة ووافق عليها')}
                  {o.status === 'unavailable' && 'للأسف الأصناف المطلوبة غير متوفرة حالياً'}
                  {o.status === 'accepted' && (isCustom ? (o.errandQuote === 'approved' ? `المندوب ${o.courierName} سيشتري طلبك` : o.courierId ? `المندوب ${o.courierName} سيرسل لك الفاتورة` : 'جاري البحث عن مندوب يسعّر طلبك...') : o.courierId ? `المندوب ${o.courierName} في الطريق للتجهيز` : 'جاري البحث عن مندوب متاح...')}
                  {o.status === 'ready' && (o.courierId ? 'المندوب سيستلم الطلب الآن' : 'في انتظار مندوب لاستلام الطلب')}
                  {o.status === 'picked_up' && 'المندوب استلم طلبك'}
                  {o.status === 'on_the_way' && 'طلبك في الطريق إليك'}
                  {o.status === 'arrived' && 'المندوب وصل إلى مكانك'}
                  {o.status === 'delivered' && `تم التسليم ${fmtDateTime(o.updatedAt)}`}
                  {dead && (o.rejectReason || '')}
                </T>
              </View>
            </View>
            {!dead && (
              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                {FLOW.map((s, i, arr) => {
                  const done = i <= idx;
                  return (
                    <View key={s} style={{ flex: 1, alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' }}>
                        <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? 'transparent' : done ? C.green : C.line }} />
                        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: done ? C.green : C.line, alignItems: 'center', justifyContent: 'center' }}>
                          {done && <Icon name="checkmark" size={13} color="#fff" />}
                        </View>
                        <View style={{ flex: 1, height: 3, backgroundColor: i === arr.length - 1 ? 'transparent' : i + 1 <= idx ? C.green : C.line }} />
                      </View>
                      <T size={10.5} w={done ? 'bold' : 'regular'} color={done ? C.dark : C.sub} align="center" style={{ marginTop: 4 }}>{STEP_LABEL[s]}</T>
                      {done && stepTime(o, s) ? <T size={9.5} color={C.sub} align="center">{stepTime(o, s)}</T> : null}
                    </View>
                  );
                })}
              </View>
            )}
          </Card>
        </Animated.View>

        {/* live map: from the moment a courier takes the order until it is delivered */}
        <OrderMapCard orderId={o.id} active={!!o.courierId && !dead && o.status !== 'delivered'} role={me.role} courierName={courier?.name || o.courierName} courierPhone={courier?.phone || o.courierPhone} />

        {/* courier */}
        {!!o.courierId && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <IconBubble icon="bicycle" color={C.orange} bg={C.orangeSoft} />
            <View style={{ flex: 1 }}>
              <T size={11.5} color={C.sub}>المندوب</T>
              <T w="bold" size={15}>{courier?.name || o.courierName}</T>
              <T size={12} color={C.sub}>{courier?.vehicle || o.courierVehicle || ''}</T>
            </View>
            {me.role !== 'courier' && !!(courier?.phone || o.courierPhone) && <IconBtn icon="call" bg={C.greenSoft} color={C.green} onPress={() => callPhone((courier?.phone || o.courierPhone)!)} />}
          </Card>
        )}

        {db.settings.features?.ratings !== false && <RateOrderCard o={o} />}

        {me.role === 'admin' && o.status === 'delivered' && <CommissionTrail orderId={o.id} />}

        {/* parties */}
        <Card style={{ gap: 12 }}>
          <T w="black" size={15}>بيانات الطلب</T>
          <Row icon="storefront" label="مقدم الخدمة" value={o.providerName} />
          {!!o.readyDate && !['rejected', 'unavailable', 'cancelled'].includes(o.status) && <Row icon="calendar" label="جاهز للتسليم" value={readyLabel(o.readyDate, o.readyTime)} />}
          {!!o.providerRegionName && <Row icon="map" label="منطقة المتجر" value={o.providerRegionName} />}
          {provider && !!provider.address && <Row icon="location" label="عنوان المتجر" value={provider.address} />}
          <View style={{ height: 1, backgroundColor: C.line }} />
          <Row icon="person" label="اسم العميل" value={o.customerName} />
          {o.privacyMasked && <T size={12} color={C.sub} align="center" style={{ backgroundColor: '#F3F4EE', borderRadius: 12, padding: 10 }}>🔒 أُخفيت بيانات العميل للخصوصية بعد انتهاء الطلب</T>}
          {!o.privacyMasked && <Row icon="call" label="الهاتف" value={o.phone} />}
          {!o.privacyMasked && !!o.phone2 && me.role !== 'customer' && <Row icon="call" label="رقم آخر للعميل" value={o.phone2} />}
          {!!o.regionName && <Row icon="map" label="منطقة العميل" value={o.regionName} />}
          {!!o.vehicle && <Row icon="bicycle" label="وسيلة التوصيل" value={o.vehicle} />}
          {!o.privacyMasked && <Row icon="location" label="العنوان التفصيلي" value={o.address} />}
          {!o.privacyMasked && !!o.notes && <Row icon="create" label="ملاحظات" value={o.notes} />}
          {me.role !== 'customer' || true ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(me.role !== 'customer' && !o.privacyMasked) && <Btn small variant="soft" icon="call" title="اتصال بالعميل" style={{ flex: 1 }} onPress={() => callPhone(o.phone)} />}
              {(me.role !== 'customer' && !!o.phone2 && !o.privacyMasked) && <Btn small variant="soft" icon="call" title="الرقم الآخر" style={{ flex: 1 }} onPress={() => callPhone(o.phone2 as string)} />}
              {(me.role === 'customer' && provider) && <Btn small variant="soft" icon="call" title="اتصال بالمتجر" style={{ flex: 1 }} onPress={() => callPhone(provider.phone)} />}
            </View>
          ) : null}
        </Card>

        {me.role !== 'customer' && !!o.customerFlag && (
          <Card style={{ gap: 6, borderWidth: 1.5, borderColor: FLAGS[o.customerFlag]?.color || C.line }}>
            <FlagPill flag={o.customerFlag} />
            {!!o.customerFlagNote && <T size={12.5} color={C.dark3}>{o.customerFlagNote}</T>}
          </Card>
        )}

        <FeeApprovalCard o={o} />
        <VehicleChangeCard o={o} />
        <UnclaimedPanel o={o} />

        {/* items */}
        <Card style={{ gap: 10 }}>
          <T w="black" size={15}>تفاصيل الطلب</T>
          {!!o.giftCode && (me.role === 'customer' || me.role === 'admin') && (
            <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 12, gap: 2 }}>
              <T w="bold" size={13} color={C.goldDeep}>🎁 كود خصم هدية: {o.giftCode}</T>
              <T size={11.5} color={C.dark3}>يُكتب في سلة الطلب القادم</T>
            </View>
          )}
          {isRequest && (
            <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 12, gap: 8 }}>
              <T w="bold" size={12} color={C.goldDeep}>الطلب المكتوب</T>
              {!!o.request?.text && <T w="semi" size={13.5} color={C.dark3}>📝 {o.request.text}</T>}
              <RequestPhoto o={o} />
              {o.hasVoice && <VoicePlayer orderId={o.id} secs={o.voiceSecs} />}
            </View>
          )}
          {isCustom ? (
            <View style={{ backgroundColor: C.goldSoft, borderRadius: 12, padding: 12 }}>
              <T w="semi" size={13.5} color={C.dark3}>🎁 {o.customText}</T>
              {o.hasVoice && <View style={{ marginTop: 8 }}><VoicePlayer orderId={o.id} secs={o.voiceSecs} /></View>}
            </View>
          ) : (
            o.items.map((i) => (
              <View key={i.productId} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <T size={20}>{i.emoji}</T>
                <T w="semi" size={13.5} style={{ flex: 1 }}>{i.qty}× {i.name}</T>
                <T w="bold" size={13.5}>{money(i.price * i.qty)}</T>
              </View>
            ))
          )}
          <View style={{ height: 1, backgroundColor: C.line }} />
          {(isRequest && ['pending', 'unavailable'].includes(o.status)) || (isCustom && o.errandQuote === 'open') ? (
            <T size={12.5} color={C.sub}>{isCustom ? 'السعر: بانتظار أن يقبل مندوب الطلب ويحدد سعر المشتريات ورسوم التوصيل' : o.status === 'pending' ? 'السعر: بانتظار تحديد المتجر' : 'لا توجد مبالغ مستحقة'}</T>
          ) : (
            <>
          <View style={{ flexDirection: 'row' }}><T color={C.sub} style={{ flex: 1 }}>{isCustom ? 'المشتريات' : 'المجموع'}</T><T w="bold">{money(o.subtotal)}</T></View>
          {!!o.discount && <View style={{ flexDirection: 'row' }}><T color={C.green} style={{ flex: 1 }}>{o.couponCode === 'PREMIUM' ? 'خصم بريميم' : `خصم الكود ${o.couponCode}`}</T><T w="bold" color={C.green}>- {money(o.discount)}</T></View>}
          <View style={{ flexDirection: 'row' }}><T color={C.sub} style={{ flex: 1 }}>التوصيل{o.courierFee != null ? ' (بريميم)' : ''}</T><T w="bold" color={o.courierFee != null ? C.green : undefined}>{o.courierFee != null ? 'مجاني' : money(o.deliveryFee)}</T></View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T w="black" size={16} style={{ flex: 1 }}>الإجمالي</T>
            <T w="black" size={18} color={C.goldDeep}>{money(o.total)}</T>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="cash" size={15} color={C.green} /><T size={12} color={C.green} w="semi">الدفع كاش عند الاستلام</T></View>
            </>
          )}
        </Card>

        {/* actions */}
        <View style={{ gap: 10 }}>
          {me.role === 'supervisor' && !staffOpen && !dead && o.status !== 'delivered' && (
            <View style={{ flexDirection: 'row', gap: 8, backgroundColor: C.goldSoft, padding: 12, borderRadius: 14, alignItems: 'center' }}>
              <Icon name="time" size={18} color={C.goldDeep} />
              <T size={12} color={C.goldDeep} style={{ flex: 1 }}>الطلب ماشي طبيعي مع المتجر والمندوب. تقدر تتدخل لو المتجر رفضه أو ألغاه، أو ما ردّش عليه خلال 30 ثانية (المطاعم: عند الرفض أو الإلغاء فقط).</T>
            </View>
          )}
          {isStaff && <OrderStaffTools o={o} />}
          {isStaff && <OrderBellPanel o={o} />}
          {((me.role === 'provider' && o.providerOwnerId === me.id) || staffOpen) && (
            <>
              <QuoteButtons o={o} />
              <MakerOrderButtons o={o} />
              {o.status === 'pending' && (!isRequest || me.role === 'admin') && !isMakerTpl(o.providerType) && (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Btn title="قبول الطلب" icon="checkmark" variant="green" style={{ flex: 1 }} onPress={() => act('accept')} />
                  <Btn title="رفض" icon="close" variant="danger" style={{ flex: 1 }} onPress={() => confirmDialog({ title: 'رفض الطلب؟', message: 'سيتم إبلاغ العميل برفض الطلب', danger: true, confirmText: 'رفض', onConfirm: () => act('reject', 'تعذر على المتجر تنفيذ الطلب') })} />
                </View>
              )}
              {o.status === 'accepted' && !isCustom && <Btn title="الطلب جاهز للاستلام" icon="bag-check" onPress={() => act('ready')} />}
            </>
          )}
          {iAmCourier && !o.courierId && ['accepted', 'ready'].includes(o.status) && <Btn title="قبول التوصيل" icon="bicycle" onPress={() => act('courier_accept')} />}
          {((iAmCourier && mine) || adminErrand) && isCustom && ['accepted', 'ready', 'quoted'].includes(o.status) && o.errandQuote !== 'approved' && <ErrandQuoteButton o={o} />}
          {me.role === 'admin' && o.status === 'quoted' && <Btn title="وافق على الفاتورة بدل العميل" icon="checkmark-circle" variant="green" onPress={() => confirmDialog({ title: 'الموافقة بدل العميل؟', message: `الإجمالي ${money(o.total)}. هيكمل الطلب على إنه العميل وافق.`, confirmText: 'موافق', onConfirm: () => act('approve_quote') })} />}
          {iAmCourier && mine && <CourierFeeButton o={o} />}
          {iAmCourier && mine && <FeeWaitNote o={o} />}
          {((iAmCourier && mine) || me.role === 'admin') && (
            <>
              {['accepted', 'ready'].includes(o.status) && (!isCustom || o.errandQuote === 'approved') && (!o.feeByCourier || o.feeState === 'approved') && <Btn title={isCustom ? 'تم شراء الطلب' : 'استلمت الطلب'} icon="bag-handle" onPress={() => act('pickup')} />}
              {o.status === 'picked_up' && <Btn title="أنا في الطريق" icon="bicycle" onPress={() => act('go')} />}
              {o.status === 'on_the_way' && <Btn title="وصلت المكان" icon="location" variant="dark" onPress={() => act('arrive')} />}
              {o.status === 'arrived' && <Btn title="تم تسليم الطلب للعميل" icon="checkmark-done" variant="green" onPress={() => confirmDialog({ title: 'تأكيد التسليم', message: `هل استلمت ${money(o.total)} كاش من العميل؟`, confirmText: 'تم التسليم', onConfirm: () => act('deliver') })} />}
            </>
          )}
          {canChat && !isStaff && o.status !== 'delivered' && <OrderChatCard orderId={o.id} me={me} messages={db.messages} onOpen={() => navigation.navigate('Chat', { orderId: o.id, focus: true })} />}
          {canChat && isStaff && <Btn title="عرض المحادثة" icon="chatbubbles" variant="dark" onPress={() => navigation.navigate('Chat', { orderId: o.id })} />}
          {me.role === 'customer' && o.customerId === me.id && o.status === 'quoted' && (
            <Card style={{ gap: 10, borderWidth: 1.5, borderColor: C.gold, backgroundColor: C.goldSoft }}>
              <T w="black" size={15}>{isCustom ? 'المندوب حدد سعر طلبك' : 'المتجر حدد سعر طلبك'}: {money(o.total)}</T>
              <T size={12.5} color={C.dark3}>{isCustom ? `المشتريات ${money(o.subtotal)} + التوصيل ${money(o.deliveryFee)}. لو موافق المندوب هيشتري الطلب ويوصّله لك.` : `الإجمالي شامل التوصيل (${money(o.deliveryFee)}). لو موافق هيتجهز الطلب ويروح للمندوب.`}</T>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn title={isCustom ? 'موافق، اشترِ الطلب' : 'موافق، جهّز الطلب'} icon="checkmark" variant="green" style={{ flex: 2 }} onPress={() => act('approve_quote')} />
                <Btn title="رفض" icon="close" variant="danger" style={{ flex: 1 }} onPress={() => confirmDialog({ title: 'رفض الفاتورة؟', message: isCustom ? 'سيرجع الطلب للمناديب ليسعّره مندوب آخر.' : 'سيتم إلغاء الطلب.', danger: true, confirmText: 'رفض', onConfirm: () => act('decline_quote') })} />
              </View>
            </Card>
          )}
          {!!o.invoiceId && (me.role === 'customer' || me.role === 'admin' || me.role === 'provider') && (
            <Btn title="عرض الفاتورة" icon="document-text" variant="outline" onPress={() => navigation.navigate('Invoice', { id: o.invoiceId, providerId: me.role === 'provider' ? o.providerId : undefined })} />
          )}
          {((me.role === 'customer' && o.customerId === me.id && ['pending', 'quoted', 'accepted', 'ready'].includes(o.status)) || (staffOpen && !['delivered', 'cancelled', 'rejected', 'unavailable'].includes(o.status))) && (
            <Btn title="إلغاء الطلب" icon="close-circle" variant="danger" onPress={() => confirmDialog({ title: 'إلغاء الطلب؟', message: 'لا يمكن التراجع عن الإلغاء', danger: true, confirmText: 'إلغاء الطلب', onConfirm: () => act('cancel') })} />
          )}
          <Btn title="مشكلة في الطلب؟ تواصل مع الدعم" icon="logo-whatsapp" variant="soft" onPress={() => openWhats(db.settings.supportPhone || '01004379508', `مرحباً، أحتاج مساعدة بخصوص الطلب رقم ‎#${o.number}`)} />
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------------- Appointment detail ---------------- */
export function ApptDetailScreen({ navigation, route }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const a = db.appointments.find((x) => x.id === route.params.id);
  if (!a) return <View style={{ flex: 1 }}><Header title="الحجز" onBack={() => navigation.goBack()} /><Empty title="الحجز غير موجود" /></View>;
  if (a.lab) return <LabDetail navigation={navigation} a={a} />;
  const isOwner = (me.role === 'provider' && a.clinicOwnerId === me.id) || me.role === 'admin';
  const act = (x: 'confirm' | 'reject' | 'complete' | 'cancel', msg: string) => {
    apptAction(a.id, x);
    toast(msg);
  };
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={`حجز ‎#${a.number}`} subtitle={fmtDateTime(a.createdAt)} onBack={() => navigation.goBack()} right={<ApptPill s={a.status} />} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <Card style={{ alignItems: 'center', gap: 8, paddingVertical: 20 }}>
          <EmojiBubble emoji={SPEC_EMOJI[a.specialty] || '🩺'} size={72} bg="#EFE6FB" />
          <T w="black" size={18} align="center">{a.doctorName}</T>
          <T color={C.sub} align="center" size={13}>{a.specialty} • {a.clinicName}</T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <View style={{ backgroundColor: C.goldSoft, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Icon name="calendar" size={16} color={C.goldDeep} /><T w="bold" size={13}>{prettyIso(a.date)}</T>
            </View>
            <View style={{ backgroundColor: C.goldSoft, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Icon name="time" size={16} color={C.goldDeep} /><T w="bold" size={13}>{a.time}</T>
            </View>
          </View>
        </Card>
        <Card style={{ gap: 12 }}>
          <T w="black" size={15}>بيانات الحجز</T>
          <Row icon="person" label="المريض" value={a.patientName} />
          <Row icon="call" label="الهاتف" value={a.phone} />
          <Row icon="pulse" label="العيادة" value={a.clinicName} />
          <Row icon="location" label="العنوان" value={a.clinicAddress} />
          <Row icon="cash" label="رسوم الكشف" value={money(a.fee)} color={C.goldDeep} />
          {!!a.notes && <Row icon="create" label="ملاحظات" value={a.notes} />}
        </Card>
        {me.role === 'admin' && a.status === 'completed' && <CommissionTrail appointmentId={a.id} />}
        {a.status === 'pending' && me.role === 'customer' && !a.clinicSet && <T size={12.5} color={C.sub} align="center">بانتظار تأكيد العيادة، وستصلك فاتورة الحجز فور القبول.</T>}
        <View style={{ gap: 10 }}>
          {a.clinicSet && a.status === 'pending' && (me.role === 'customer' || isOwner) && <ClinicSetActions a={a} role={me.role === 'customer' ? 'customer' : 'provider'} />}
          {isOwner && a.status === 'pending' && !a.clinicSet && (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn title="قبول الحجز" icon="checkmark" variant="green" style={{ flex: 1 }} onPress={() => act('confirm', 'تم قبول الحجز وإنشاء الفاتورة ✅')} />
              <Btn title="رفض" icon="close" variant="danger" style={{ flex: 1 }} onPress={() => confirmDialog({ title: 'رفض الحجز؟', danger: true, confirmText: 'رفض', onConfirm: () => act('reject', 'تم رفض الحجز') })} />
            </View>
          )}
          {isOwner && a.status === 'confirmed' && <Btn title="تمت الزيارة" icon="checkmark-done" onPress={() => act('complete', 'تم تسجيل الزيارة')} />}
          {a.invoiceId && <Btn title="عرض فاتورة الحجز" icon="document-text" variant="dark" onPress={() => navigation.navigate('Invoice', { id: a.invoiceId })} />}
          {(me.id === a.customerId || me.role === 'admin') && ['pending', 'confirmed'].includes(a.status) && (
            <Btn title="إلغاء الحجز" icon="close-circle" variant="danger" onPress={() => confirmDialog({ title: 'إلغاء الحجز؟', danger: true, confirmText: 'إلغاء', onConfirm: () => act('cancel', 'تم إلغاء الحجز') })} />
          )}
          {me.role !== 'provider' && <Btn title="اتصال بالعيادة" icon="call" variant="soft" onPress={() => callPhone(db.providers.find((p) => p.id === a.providerId)?.phone || '')} />}
          {isOwner && <Btn title="اتصال بالمريض" icon="call" variant="soft" onPress={() => callPhone(a.phone)} />}
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------------- Invoice ---------------- */
export function InvoiceScreen({ navigation, route }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const inv = db.invoices.find((i) => i.id === route.params.id);
  const onlyProvider: string | undefined = route.params.providerId;
  if (!inv) return <View style={{ flex: 1 }}><Header title="الفاتورة" onBack={() => navigation.goBack()} /><Empty title="الفاتورة غير موجودة" /></View>;
  const parts = onlyProvider ? inv.parts.filter((p) => p.providerId === onlyProvider) : inv.parts;
  const total = inv.kind === 'booking' ? inv.total : parts.reduce((s, p) => s + p.subtotal - (p.discount || 0) + p.deliveryFee, 0);
  const appt = inv.appointmentId ? db.appointments.find((a) => a.id === inv.appointmentId) : null;

  const text = () => {
    const lines = [`🧾 فاتورة ${inv.number} — أطلب أبيس`, `العميل: ${inv.customerName}`, `الهاتف: ${inv.phone}`, `العنوان: ${inv.address}`, ''];
    if (inv.kind === 'booking') {
      lines.push(`العيادة: ${inv.clinicName}`, `الدكتور: ${inv.doctorName} (${inv.specialty})`, `الموعد: ${prettyIso(inv.date!)} - ${inv.time}`, `رسوم الكشف: ${money(inv.fee!)}`);
    } else {
      parts.forEach((p) => {
        lines.push(`🏪 ${p.providerName}`);
        if (p.customText) lines.push(`  • ${p.customText}`);
        if (p.requestText) lines.push(`  📝 ${p.requestText}`);
        if (p.readyDate) lines.push(`  📅 جاهز للتسليم: ${readyLabel(p.readyDate, p.readyTime)}`);
        p.items.forEach((i) => lines.push(`  • ${i.qty}× ${i.name} = ${money(i.price * i.qty)}`));
        if (p.discount) lines.push(`  ${p.couponCode === 'PREMIUM' ? 'خصم بريميم' : `خصم الكود ${p.couponCode}`}: -${money(p.discount)}`);
        lines.push(`  التوصيل: ${money(p.deliveryFee)}`, '');
      });
      lines.push(`الإجمالي: ${money(total)}`);
    }
    return lines.join('\n');
  };
  const share = async () => {
    try {
      await Share.share({ message: text() });
    } catch {
      toast('تعذرت المشاركة', 'err');
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={inv.kind === 'booking' ? 'فاتورة حجز' : 'فاتورة الطلب'} subtitle={inv.number} onBack={() => navigation.goBack()} right={<IconBtn icon="share-social" onPress={share} />} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Animated.View entering={Platform.OS === 'web' ? FadeInDown : undefined} style={{ backgroundColor: '#fff', borderRadius: 24, overflow: 'hidden', ...shadow, alignSelf: 'center', width: '100%', maxWidth: 560 }}>
          <LinearGradient colors={[C.dark, C.dark3]} style={{ padding: 18, alignItems: 'center', gap: 4 }}>
            <Logo width={190} />
            <T size={12} color="#C9D8D2" align="center">كل اللي محتاجه في أبيس.. لحد باب بيتك</T>
          </LinearGradient>
          <View style={{ height: 4, backgroundColor: C.gold }} />
          <View style={{ padding: 18, gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <T size={11.5} color={C.sub}>رقم الفاتورة</T>
                <T w="black" size={18}>{inv.number}</T>
              </View>
              <View>
                <T size={11.5} color={C.sub} align="left">التاريخ</T>
                <T w="bold" size={13} align="left">{fmtDateTime(inv.createdAt)}</T>
              </View>
            </View>

            <View style={{ backgroundColor: '#F6F7F3', borderRadius: 16, padding: 14, gap: 10 }}>
              <T w="black" size={13.5} color={C.goldDeep}>{inv.kind === 'booking' ? 'بيانات المريض' : 'بيانات العميل'}</T>
              <Row icon="person" label={inv.kind === 'booking' ? 'اسم المريض' : 'اسم العميل'} value={inv.customerName} />
              <Row icon="location" label="العنوان" value={inv.address} />
              <Row icon="call" label="رقم الهاتف" value={inv.phone} />
            </View>

            {inv.unavailable && (
              <View style={{ backgroundColor: C.redSoft, borderRadius: 16, padding: 14, gap: 4 }}>
                <T w="black" size={14.5} color={C.red}>الأصناف المطلوبة غير متوفرة حالياً</T>
                <T size={12.5} color={C.red}>{inv.note || 'نعتذر، لا يمكن تجهيز هذا الطلب الآن. لا توجد مبالغ مستحقة عليك.'}</T>
              </View>
            )}
            {inv.kind === 'booking' ? (
              <View style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: 16, padding: 14, gap: 10 }}>
                <T w="black" size={13.5} color={C.goldDeep}>تفاصيل الحجز</T>
                <Row icon="pulse" label="العيادة" value={inv.clinicName!} />
                <Row icon="person" label="الطبيب" value={`${inv.doctorName} — ${inv.specialty}`} />
                <Row icon="calendar" label="الموعد" value={`${prettyIso(inv.date!)} • ${inv.time}`} />
                {appt && <Row icon="flag" label="حالة الحجز" value={appt.status === 'completed' ? 'تمت الزيارة' : appt.status === 'confirmed' ? 'مؤكد' : appt.status === 'cancelled' ? 'ملغي' : appt.status} />}
                <View style={{ height: 1, backgroundColor: C.line }} />
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <T w="black" size={16} style={{ flex: 1 }}>رسوم الكشف</T>
                  <T w="black" size={19} color={C.goldDeep}>{money(inv.fee!)}</T>
                </View>
              </View>
            ) : (
              <>
                <T w="black" size={14.5}>الفاتورة مقسمة حسب مقدم الخدمة</T>
                {parts.map((p, idx) => {
                  const o = db.orders.find((x) => x.id === p.orderId);
                  const t = p.providerType === 'custom' ? null : TYPES[p.providerType];
                  return (
                    <View key={p.orderId} style={{ borderWidth: 1.5, borderColor: C.line, borderRadius: 16, overflow: 'hidden' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t ? t.soft : C.goldSoft, padding: 12 }}>
                        <T size={22}>{t ? t.emoji : '🎁'}</T>
                        <View style={{ flex: 1 }}>
                          <T w="bold" size={14}>{idx + 1}. {p.providerName}</T>
                          <T size={11.5} color={C.sub}>{t ? t.single : 'طلب خاص'}</T>
                        </View>
                        {o && <Pressable onPress={() => navigation.navigate('OrderDetail', { id: o.id })}><View><Pill label={ORDER_STATUS[o.status].label} color={ORDER_STATUS[o.status].color} soft="#fff" /></View></Pressable>}
                      </View>
                      <View style={{ padding: 12, gap: 8 }}>
                        {p.customText && <T size={13} color={C.dark3}>🎁 {p.customText}</T>}
                        {!!p.requestText && <T size={13} color={C.dark3}>📝 {p.requestText}</T>}
                        {!!p.readyDate && <T size={13} w="semi" color={C.goldDeep}>📅 جاهز للتسليم: {readyLabel(p.readyDate, p.readyTime)}</T>}
                        {p.items.map((i) => (
                          <View key={i.productId} style={{ flexDirection: 'row' }}>
                            <T size={13} style={{ flex: 1 }}>{i.qty}× {i.name}</T>
                            <T w="semi" size={13}>{money(i.price * i.qty)}</T>
                          </View>
                        ))}
                        <View style={{ height: 1, backgroundColor: C.line }} />
                        {p.providerType !== 'custom' && <View style={{ flexDirection: 'row' }}><T size={12.5} color={C.sub} style={{ flex: 1 }}>المجموع</T><T w="semi" size={12.5}>{money(p.subtotal)}</T></View>}
                        {!!p.discount && <View style={{ flexDirection: 'row' }}><T size={12.5} color={C.green} style={{ flex: 1 }}>{p.couponCode === 'PREMIUM' ? 'خصم بريميم' : `خصم الكود ${p.couponCode}`}</T><T w="semi" size={12.5} color={C.green}>- {money(p.discount)}</T></View>}
                        <View style={{ flexDirection: 'row' }}><T size={12.5} color={C.sub} style={{ flex: 1 }}>التوصيل</T><T w="semi" size={12.5}>{money(p.deliveryFee)}</T></View>
                        <View style={{ flexDirection: 'row' }}><T w="bold" size={13.5} style={{ flex: 1 }}>إجمالي {p.providerName}</T><T w="black" size={14}>{money(p.subtotal - (p.discount || 0) + p.deliveryFee)}</T></View>
                      </View>
                    </View>
                  );
                })}
                <View style={{ backgroundColor: C.dark, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center' }}>
                  <T w="black" size={16} color={C.gold} style={{ flex: 1 }}>الإجمالي المطلوب</T>
                  <T w="black" size={21} color={C.gold}>{money(total)}</T>
                </View>
              </>
            )}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.greenSoft, padding: 12, borderRadius: 14 }}>
              <Icon name="cash" size={18} color={C.green} />
              <T w="semi" size={12.5} color={C.green} style={{ flex: 1 }}>{inv.kind === 'booking' ? 'تُدفع رسوم الكشف في العيادة عند الزيارة' : 'طريقة الدفع: كاش عند الاستلام'}</T>
            </View>
            <View style={{ alignItems: 'center', gap: 2, paddingTop: 4 }}>
              <T w="bold" size={13} align="center">شكراً لاختيارك أطلب أبيس 💚</T>
              <T size={11.5} color={C.sub} align="center">الدعم الفني واتساب: 01004379508 — Eng/Ahmed El-hefnawi</T>
            </View>
          </View>
        </Animated.View>
        <View style={{ gap: 10, marginTop: 14, alignSelf: 'center', width: '100%', maxWidth: 560 }}>
          <Btn title="مشاركة الفاتورة" icon="share-social" onPress={share} />
          <Btn title="إرسال عبر واتساب" icon="logo-whatsapp" variant="green" onPress={() => openWhats(inv.phone, text())} />
          <Btn title="رجوع" variant="soft" onPress={() => (navigation.canGoBack() ? navigation.goBack() : null)} />
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------------- Chat ---------------- */
/** A small live chat inside the order screen: the last messages, a box to write in, and a button for the full conversation. */
function OrderChatCard({ orderId, me, messages, onOpen }: { orderId: string; me: any; messages: any[]; onOpen: () => void }) {
  const msgs = messages.filter((m) => m.orderId === orderId).sort((a, b) => a.createdAt - b.createdAt);
  const last = msgs.slice(-3);
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="chatbubbles" size={18} color={C.dark3} />
        <T w="black" size={14.5} style={{ flex: 1 }}>{me.role === 'customer' ? 'محادثة مع المتجر والمندوب' : me.role === 'provider' ? 'محادثة مع العميل' : 'محادثة العميل'}</T>
        <Pressable onPress={onOpen}><T w="bold" size={12} color={C.green}>فتح المحادثة كاملة</T></Pressable>
      </View>
      {last.length === 0 && <T size={12} color={C.sub}>اكتب رسالتك وستصل فوراً.</T>}
      {last.map((m) => (
        <View key={m.id} style={{ alignSelf: m.senderId === me.id ? 'flex-start' : 'flex-end', maxWidth: '85%', backgroundColor: m.senderRole === 'system' ? 'rgba(0,33,26,0.06)' : m.senderId === me.id ? C.goldSoft : '#F3F4EE', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7 }}>
          {m.senderId !== me.id && m.senderRole !== 'system' && <T w="bold" size={10.5} color={C.goldDeep}>{m.senderName}</T>}
          <T size={13}>{m.text}</T>
        </View>
      ))}
      {/* typing happens on the full chat screen, where the box always rises above the keyboard (a box inside this scrolling page was hidden behind it) */}
      <Pressable onPress={onOpen} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, backgroundColor: '#F3F4EE', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 11 }}><T size={13} color="#9AA8A2">اكتب رسالة...</T></View>
        <View style={{ backgroundColor: C.green, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' }}><Icon name="send" size={16} color="#fff" /></View>
      </Pressable>
    </Card>
  );
}

export function ChatScreen({ navigation, route }: any) {
  const { db } = useStore();
  const me = useMe()!;
  const insets = useSafeAreaInsets();
  const o = db.orders.find((x) => x.id === route.params.orderId);
  const [text, setText] = useState('');
  if (!o) return <Empty title="غير موجود" />;
  const msgs = db.messages.filter((m) => m.orderId === o.id).sort((a, b) => b.createdAt - a.createdAt);
  const other = me.role === 'courier' || me.role === 'provider' ? `${o.customerName} (العميل)` : me.role === 'customer' ? `${o.providerName || 'المتجر'}${o.courierName ? ` • ${o.courierName}` : ''}` : `${o.customerName} ↔ ${o.courierName || o.providerName || '—'}`;
  const canWrite = me.role !== 'admin' && me.role !== 'supervisor' && !['delivered', 'cancelled', 'rejected', 'unavailable'].includes(o.status);
  const quick = me.role === 'provider' ? ['تم استلام طلبك', 'الطلب جاري تجهيزه', 'المنتج غير متوفر، نستبدله بغيره؟'] : me.role === 'courier' ? ['أنا في الطريق إليك', 'وصلت أمام العنوان', 'ممكن توضح العنوان أكتر؟'] : ['أنا في انتظارك', 'العنوان بجوار المسجد', 'من فضلك اتصل بي عند الوصول'];

  const send = (t = text) => {
    if (!t.trim()) return;
    sendMessage(o.id, t, me);
    setText('');
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#ECEFE8' }}>
      <Header title={other} subtitle={`شات طلب ‎#${o.number}`} onBack={() => navigation.goBack()} right={me.role !== 'admin' && me.role !== 'supervisor' ? <IconBtn icon="call" onPress={() => callPhone(me.role === 'courier' || me.role === 'provider' ? o.phone : (db.users.find((u) => u.id === o.courierId)?.phone || db.providers.find((p) => p.id === o.providerId)?.phone || ''))} /> : undefined} />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <FlatList
          inverted
          data={msgs}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 14, gap: 8 }}
          ListEmptyComponent={<View style={{ transform: [{ scaleY: -1 }] }}><Empty icon="chatbubbles" title="ابدأ المحادثة" text="تواصل مباشرة مع الطرف الآخر بخصوص تفاصيل التوصيل" /></View>}
          renderItem={({ item: m }) => {
            if (m.senderRole === 'system')
              return (
                <View style={{ alignSelf: 'center', backgroundColor: 'rgba(0,33,26,0.08)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, maxWidth: '88%' }}>
                  <T size={11.5} color={C.dark3} align="center">{m.text}</T>
                </View>
              );
            const mineMsg = m.senderId === me.id;
            return (
              <View style={{ alignSelf: mineMsg ? 'flex-start' : 'flex-end', maxWidth: '80%' }}>
                <View style={{ backgroundColor: mineMsg ? C.gold : '#fff', borderRadius: 18, borderTopRightRadius: mineMsg ? 4 : 18, borderTopLeftRadius: mineMsg ? 18 : 4, paddingHorizontal: 14, paddingVertical: 9, ...shadow, shadowOpacity: 0.05 }}>
                  {!mineMsg && <T w="bold" size={10.5} color={C.goldDeep}>{m.senderName}</T>}
                  <T size={14} color={C.dark}>{m.text}</T>
                  <T size={9.5} color={mineMsg ? C.dark3 : C.sub} align="left" style={{ marginTop: 2 }}>{new Date(m.createdAt).getHours() % 12 || 12}:{String(new Date(m.createdAt).getMinutes()).padStart(2, '0')}</T>
                </View>
              </View>
            );
          }}
        />
        {canWrite ? (
          <View style={{ backgroundColor: '#fff', paddingTop: 8, paddingBottom: Math.max(insets.bottom, 10), paddingHorizontal: 12, gap: 8 }}>
            <FlatList horizontal data={quick} keyExtractor={(x) => x} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} renderItem={({ item }) => (
              <Pressable onPress={() => send(item)} style={{ backgroundColor: C.goldSoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14 }}><T size={12} w="semi" color={C.dark3}>{item}</T></Pressable>
            )} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput
                maxFontSizeMultiplier={1.1}
                value={text}
                onChangeText={setText}
                placeholder="اكتب رسالتك..."
                placeholderTextColor="#9AA8A2"
                onSubmitEditing={() => send()}
                returnKeyType="send"
                autoFocus={!!route.params.focus}
                style={[{ flex: 1, backgroundColor: '#F3F4EE', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, fontFamily: FONT.regular, fontSize: 14, textAlign: 'right' }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]}
              />
              <Pressable onPress={() => send()} style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: text.trim() ? C.dark : '#C9D1CC', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="send" size={19} color={C.gold} style={{ transform: [{ scaleX: -1 }] }} />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={{ backgroundColor: '#fff', padding: 14, paddingBottom: Math.max(insets.bottom, 14) }}>
            <T size={12.5} color={C.sub} align="center">{me.role === 'admin' ? 'وضع المراقبة — عرض فقط' : 'تم إغلاق المحادثة بعد انتهاء الطلب'}</T>
          </View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

/* ---------------- Support ---------------- */
/** The developer's identity, written once: the name above the number and the credit block both read it. */
const DEV = {
  name: 'ENG. AHMED EL-HEFNAWY',
  by: 'DESIGNED & DEVELOPED BY',
  ar: 'تصميم وتطوير وبرمجة المهندس أحمد الحفناوي',
  rights: 'All Rights Reserved 2026 ©',
};
const FAQ = [
  { q: 'كيف أتابع طلبي؟', a: 'من تبويب "طلباتي" اضغط على الطلب لمشاهدة حالته لحظة بلحظة، وتواصل مع المندوب عبر الشات الداخلي.' },
  { q: 'ما طرق الدفع المتاحة؟', a: 'الدفع كاش عند الاستلام للطلبات، وتُدفع رسوم الكشف في العيادة عند الزيارة.' },
  { q: 'كيف أحجز عند دكتور؟', a: 'من الرئيسية اختر "حجز العيادات" ثم الدكتور واليوم والميعاد. بعد تأكيد العيادة تصلك فاتورة الحجز.' },
  { q: 'كيف أنضم كمقدم خدمة أو مندوب؟', a: 'من شاشة البداية اختر "سجّل كمقدم خدمة" أو "انضم كمندوب" وستتم مراجعة طلبك من الإدارة.' },
];
export function SupportScreen({ navigation }: any) {
  const me = useMe();
  const { db } = useStore();
  const [open, setOpen] = useState(0);
  // the developer's identity, written once and read in both places on the card (the name above the number and the
  // credit block), so the two can never say different things
  // every support number shows its own name ONCE, then the number, then the buttons. The main number falls back to the
  // name saved for the line (the old support name), so the card never prints a name twice.
  const supportCardLines: { name: string; phone: string }[] = ((db.settings.supportLines?.length
    ? db.settings.supportLines
    : (db.settings.supportPhones?.length
      ? db.settings.supportPhones.map((p: string) => ({ name: '', phone: p }))
      : [{ name: '', phone: db.settings.supportPhone || '01004379508' }])) as { name: string; phone: string }[])
    .filter((l) => l.phone)
    .map((l, i) => {
      const saved = l.name || (i === 0 ? db.settings.supportName || '' : '');
      const generic = !saved || saved.trim() === 'الدعم الفني';
      return { phone: l.phone, name: i === 0 && generic ? DEV.name : saved };
    });
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="الدعم الفني" subtitle="نحن هنا لمساعدتك على مدار الساعة" onBack={navigation?.canGoBack?.() && navigation.getState?.().routes?.length > 1 ? () => navigation.goBack() : undefined} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {me && ['customer', 'provider', 'courier'].includes(me.role) && db.settings.features?.support !== false && <SupportChatCard />}
        <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 14 }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: '#25D366', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="logo-whatsapp" size={30} color="#fff" />
          </View>
          {supportCardLines.map((l, i) => (i === 0 ? (
            <View key={l.phone} style={{ alignSelf: 'stretch', alignItems: 'center', gap: 6, paddingTop: 2 }}>
              {!!l.name && <T w="black" size={12.5} color={C.goldDeep} align="center" style={{ letterSpacing: 1.2 }}>{l.name}</T>}
              <T w="black" size={18} color={C.goldDeep} align="center">{l.phone}</T>
              <Btn title="ابدأ محادثة واتساب" icon="logo-whatsapp" variant="green" full style={{ paddingVertical: 14, borderRadius: 14 }} onPress={() => openWhats(l.phone, `مرحباً، أحتاج مساعدة في تطبيق أطلب أبيس${me ? ` (${me.name})` : ''}`)} />
            </View>
          ) : (
            /* an extra number is one compact row: its name and number, and a small WhatsApp action */
            <View key={l.phone} style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 8, marginTop: 8, borderTopWidth: 1, borderTopColor: C.line }}>
              <View style={{ flex: 1 }}>
                {!!l.name && <T w="bold" size={12} color={C.dark}>{l.name}</T>}
                <T w="black" size={13.5} color={C.goldDeep}>{l.phone}</T>
              </View>
              <Pressable onPress={() => openWhats(l.phone, `مرحباً، أحتاج مساعدة في تطبيق أطلب أبيس${me ? ` (${me.name})` : ''}`)} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#25D366', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="logo-whatsapp" size={19} color="#fff" />
              </Pressable>
            </View>
          )))}
          {/* his credit line, in his own words and styling: part of the card, after a hairline */}
          <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 3, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line }}>
            <T size={9} color={C.sub} align="center" style={{ letterSpacing: 1.6 }}>{DEV.by}</T>
            <T w="black" size={12.5} color={C.goldDeep} align="center" style={{ letterSpacing: 1.2 }}>{DEV.name}</T>
            <T size={11.5} color={C.sub} align="center">{DEV.ar}</T>
            <T size={9} color={C.sub} align="center">{DEV.rights}</T>
          </View>
        </Card>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {[{ i: 'cash', t: 'دفع كاش عند الاستلام' }, { i: 'flash', t: 'توصيل سريع' }, { i: 'location', t: 'متابعة لحظية' }, { i: 'headset', t: 'دعم على مدار الساعة' }].map((f) => (
            <View key={f.t} style={{ flex: 1, alignItems: 'center', gap: 6, backgroundColor: C.dark, borderRadius: 16, padding: 10 }}>
              <Icon name={f.i} size={22} color={C.gold} />
              <T w="semi" size={10.5} color="#fff" align="center">{f.t}</T>
            </View>
          ))}
        </View>
        <SectionTitle title="أسئلة شائعة" />
        {FAQ.map((f, i) => (
          <Card key={f.q} onPress={() => setOpen(open === i ? -1 : i)} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <T w="bold" size={14} style={{ flex: 1 }}>{f.q}</T>
              <Icon name={open === i ? 'chevron-up' : 'chevron-down'} size={18} color={C.sub} />
            </View>
            {open === i && <T size={13} color={C.sub}>{f.a}</T>}
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

/* ---------------- Profile (all roles) ---------------- */
export function ProfileScreen({ navigation, extra, title = 'حسابي' }: { navigation: any; extra?: React.ReactNode; title?: string }) {
  const me = useMe()!;
  const canInstall = useInstallVisible();
  const wideWeb = useWide();
  const installVisible = canInstall && !wideWeb; // on a computer the side menu has the button
  const install = useInstall();
  const { db } = useStore();
  const [edit, setEdit] = useState(false);
  const [pw, setPw] = useState(false);
  const [cpn, setCpn] = useState(false);
  const [sup, setSup] = useState(false);
  const supportLines: { name: string; phone: string }[] = (db.settings.supportLines?.length ? db.settings.supportLines : (db.settings.supportPhones?.length ? db.settings.supportPhones.map((p) => ({ name: '', phone: p })) : [{ name: db.settings.supportName || '', phone: db.settings.supportPhone || '01004379508' }])).filter((l) => l.phone);
  const supportNums: string[] = supportLines.map((l) => l.phone);
  const [name, setName] = useState(me.name);
  const [address, setAddress] = useState(me.address);
  const [regionId, setRegionId] = useState(me.regionId || '');
  const [phone2, setPhone2] = useState(me.phone2 || '');
  const [o, setO] = useState('');
  const [n, setN] = useState('');
  const roleLabel = { customer: 'عميل', provider: 'مقدم خدمة', courier: 'مندوب توصيل', admin: 'مدير التطبيق', supervisor: 'مشرف' }[me.role];

  const Item = ({ icon, label, onPress, danger, sub }: { icon: string; label: string; onPress: () => void; danger?: boolean; sub?: string }) => (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13 }}>
      <IconBubble icon={icon} color={danger ? C.red : C.dark3} bg={danger ? C.redSoft : C.greenSoft} size={38} />
      <View style={{ flex: 1 }}>
        <T w="semi" size={14.5} color={danger ? C.red : C.text}>{label}</T>
        {!!sub && <T size={11.5} color={C.sub}>{sub}</T>}
      </View>
      <Icon name="chevron-back" size={17} color={C.sub} />
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={title}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 }}>
          <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'rgba(255,255,255,0.25)' }}>
            <T w="black" size={28} color={C.dark} align="center">{me.name.trim()[0]}</T>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <T w="black" size={18} color="#fff">{me.name}</T>
            <T size={13} color="#C9D8D2">{me.phone}</T>
            <View style={{ flexDirection: 'row' }}><Pill label={roleLabel} color={C.dark} soft={C.gold} /></View>
          </View>
        </View>
      </Header>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 100 }}>
        {extra}
        {(me.role === 'customer' || me.role === 'provider') && <MyLocationCard kind={me.role === 'provider' ? 'shop' : 'customer'} />}
        <PushCard />
        <Card style={{ paddingVertical: 4 }}>
          <Item icon="create" label="تعديل البيانات الشخصية" sub={me.address || 'أضف عنوانك'} onPress={() => { setName(me.name); setAddress(me.address); setRegionId(me.regionId || ''); setPhone2(me.phone2 || ''); setEdit(true); }} />
          <View style={{ height: 1, backgroundColor: C.line }} />
          <Item icon="key" label="تغيير كلمة المرور" onPress={() => setPw(true)} />
          <View style={{ height: 1, backgroundColor: C.line }} />
          {me.role === 'customer' && !!db.settings.features?.premium && <><Item icon="star" label="أبيس بريميم" onPress={() => navigation.navigate('Premium')} /><View style={{ height: 1, backgroundColor: C.line }} /></>}
          {me.role === 'customer' && <><Item icon="ticket" label="أكواد الخصم الخاصة بي" onPress={() => setCpn(true)} /><View style={{ height: 1, backgroundColor: C.line }} /></>}
          {(me.role === 'provider' || me.role === 'courier') && <><Item icon="swap-horizontal" label="اتحول لعميل" sub="اطلب من أي متجر بنفس حسابك" onPress={async () => { const r = await switchMode('customer'); if (!r.ok) toast(r.error, 'err'); }} /><View style={{ height: 1, backgroundColor: C.line }} /></>}
          {me.role === 'customer' && !!me.baseRole && <><Item icon="swap-horizontal" label={me.baseRole === 'courier' ? 'ارجع لحسابي كمندوب' : 'ارجع لحسابي كمقدم خدمة'} sub={me.baseRole === 'courier' ? 'ارجع لشغل التوصيل' : 'متجرك وطلباته زي ما هي'} onPress={async () => { const r = await switchMode('main'); if (!r.ok) toast(r.error, 'err'); }} /><View style={{ height: 1, backgroundColor: C.line }} /></>}
          {installVisible && <><Item icon="phone-portrait" label="تثبيت على الشاشة الرئيسية" sub="يفتح زي التطبيق وخفيف (للويب فقط)" onPress={install.press} /><View style={{ height: 1, backgroundColor: C.line }} />{install.sheet}</>}
          <Item icon="logo-whatsapp" label="الدعم الفني واتساب" sub={supportNums.join(' • ')} onPress={() => supportNums.length > 1 ? setSup(true) : openWhats(supportNums[0] || '01004379508', `مرحباً، أنا ${me.name}`)} />
          <View style={{ height: 1, backgroundColor: C.line }} />
          <Item icon="log-out" label="تسجيل الخروج" danger onPress={() => confirmDialog({ title: 'تسجيل الخروج', message: 'هل تريد تسجيل الخروج من حسابك؟', confirmText: 'خروج', danger: true, onConfirm: logout })} />
        </Card>
        <MyCouponsSheet visible={cpn} onClose={() => setCpn(false)} />
        <Sheet visible={sup} onClose={() => setSup(false)} title="الدعم الفني">
          <T size={12.5} color={C.sub}>اختار الرقم اللي تحب تكلم منه الدعم على واتساب.</T>
          {supportLines.map((l) => (
            <Btn key={l.phone} title={l.name ? `${l.name} — ${l.phone}` : l.phone} icon="logo-whatsapp" variant="green" full onPress={() => { setSup(false); openWhats(l.phone, `مرحباً، أنا ${me.name}`); }} />
          ))}
        </Sheet>
        <View style={{ alignItems: 'center', gap: 4, marginTop: 6 }}>
          <Logo width={120} />
          <T size={11} color={C.sub} align="center">أطلب أبيس • الإصدار {APP_VERSION} • نسخة 4</T>
        </View>
      </ScrollView>

      <Sheet visible={edit} onClose={() => setEdit(false)} title="تعديل البيانات">
        <Field label="الاسم" icon="person" value={name} onChangeText={setName} />
        {me.role === 'customer' && <RegionPicker value={regionId} onChange={setRegionId} label="اسم المنطقة" />}
        <Field label="العنوان التفصيلي" icon="location" value={address} onChangeText={setAddress} multiline />
        {me.role === 'customer' && <Field label="رقم هاتف آخر (اختياري)" icon="call" value={phone2} onChangeText={setPhone2} keyboardType="phone-pad" placeholder="رقم احتياطي لو الأول مردش" />}
        <Btn title="حفظ" icon="checkmark" onPress={async () => {
          if (name.trim().length < 3) return toast('اكتب الاسم بالكامل', 'err');
          const r = await updateProfile({ name: name.trim(), address: address.trim(), ...(me.role === 'customer' && regionId ? { regionId } : {}), ...(me.role === 'customer' ? { phone2: phone2.trim() || null } : {}) });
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
    </View>
  );
}
