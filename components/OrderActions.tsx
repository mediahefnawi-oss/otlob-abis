import React from 'react';
import { View, Pressable } from 'react-native';
import { C } from '../lib/theme';
import { T, Icon, Card, Btn, toast, confirmDialog, openWhats } from './ui';
import { needsStaff, isMakerTpl, money } from '../lib/format';
import { useStore, orderAction } from '../lib/store';
import { CourierFeeButton, FeeWaitNote } from './Delivery';
import { QuoteButtons, MakerOrderButtons, ErrandQuoteButton } from './Quote';
import { OrderStaffTools } from './StaffTools';
import { OrderBellPanel } from './Bell';

export function OrderChatCard({ orderId, me, messages, onOpen }: { orderId: string; me: any; messages: any[]; onOpen: () => void }) {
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

/**
 * Every button that changes an order (shop, courier, staff), in one place so the classic order screen
 * and the new courier/provider screens run exactly the same actions — a new look must never mean new behaviour.
 */
export function OrderActionsBlock({ o, me, navigation }: { o: any; me: any; navigation: any }) {
  const { db } = useStore();
  const act = (a: Parameters<typeof orderAction>[1], reason?: string) => {
    const r = orderAction(o.id, a, me, reason);
    if (!r.ok) toast(r.error, 'err');
    else toast('تم تحديث حالة الطلب');
  };
  const isRequest = !!o.request;
  const isCustom = o.providerType === 'custom';
  const dead = ['rejected', 'cancelled', 'unavailable'].includes(o.status);
  const isStaff = me.role === 'admin' || me.role === 'supervisor';
  const adminErrand = me.role === 'admin' && isCustom;
  const staffOpen = me.role === 'admin' || (me.role === 'supervisor' && needsStaff(o));
  const isShopOwner = me.role === 'provider' && !!o.providerOwnerId && o.providerOwnerId === me.id;
  const iAmCourier = me.role === 'courier';
  const mine = o.courierId === me.id;
  const canChat = !dead && (isStaff || me.id === o.customerId || mine || isShopOwner);
  return (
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
          {adminErrand && o.status === 'quoted' && <Btn title="وافق على الفاتورة بدل العميل" icon="checkmark-circle" variant="green" onPress={() => confirmDialog({ title: 'الموافقة بدل العميل؟', message: `الإجمالي ${money(o.total)}. هيكمل الطلب على إنه العميل وافق.`, confirmText: 'موافق', onConfirm: () => act('approve_quote') })} />}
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
  );
}
