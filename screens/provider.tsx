import React, { useState } from 'react';
import { View, FlatList, ScrollView, Pressable } from 'react-native';
import { C, shadow } from '../lib/theme';
import {
  T, Icon, Toggle, Card, Btn, Header, Empty, Segmented, Stat, Appear, EmojiBubble, Sheet, Field, Chip, Pill, IconBubble, toast, confirmDialog, SectionTitle, IconBtn, openWhats,
} from '../components/ui';
import { OrderCard, ApptCard } from '../components/Cards';
import { OrderRow } from '../components/OrderRow';
import { MenuManager } from '../components/Menu';
import { ClinicSetActions, ClinicModeCard } from '../components/ClinicSchedule';
import { ShopChatInbox } from '../components/Chat';
import { ClinicRxButton, ClinicRxSheet, PharmacyRxInbox } from '../components/Rx';
import { LabCardActions } from '../components/Lab';
import { QuoteButtons, MakerOrderButtons } from '../components/Quote';
import { ProviderLogo, ProductThumb, ProductPicture, LogoPicker } from '../components/Brand';
import { ProviderFinanceCard, ProviderDaysCard } from '../components/Finance';
import { useRC } from './customer';
import { ProfileScreen } from './shared';
import { useStore, useMe, orderAction, apptAction, saveProduct, deleteProduct, updateProvider, availableCouriers, refresh } from '../lib/store';
import { TYPES, money, fmtDateTime, isToday, isoDay, SPECIALTIES, ALL_SLOTS, SPEC_EMOJI, isBooking, isMakerTpl, etaParts } from '../lib/format';
import { Product, Provider } from '../lib/types';

const useMyProvider = () => {
  const me = useMe()!;
  const { db } = useStore();
  const mine = db.providers.filter((p) => p.ownerId === me.id);
  // a lab that belongs to a clinic shares its owner: the clinic's own screens always open on the clinic, never on its lab
  // the shop can be missing for a moment (the catalog is still loading) or for good (the shop is not active):
  // the screens below show that clearly instead of crashing
  return { me, db, prov: (mine.find((p) => !p.parentId) || mine[0]) as Provider | undefined };
};

const SHOP_STATE: Record<string, { title: string; body: string; icon: string; color: string }> = {
  pending: { title: 'متجرك قيد المراجعة', body: 'طلبك وصلنا وهو تحت المراجعة. أول ما يتم التفعيل، متجرك يظهر للعملاء وتوصلك الطلبات هنا.', icon: 'hourglass', color: C.goldDeep },
  rejected: { title: 'طلب المتجر مرفوض', body: 'مش قادرين نفعّل المتجر بالبيانات الحالية. تواصل مع الدعم عشان نراجع البيانات ونكمّل.', icon: 'close-circle', color: C.red },
  suspended: { title: 'متجرك موقوف', body: 'المتجر موقوف دلوقتي ومش ظاهر للعملاء. تواصل مع الدعم عشان تعرف السبب ونرجّعه.', icon: 'pause-circle', color: C.red },
};

/** a clear screen for a shop that is not active yet (or not loaded yet) instead of a crash */
export function ShopStateScreen({ me, db, prov }: { me: any; db: any; prov?: Provider }) {
  const st = prov ? SHOP_STATE[prov.status] : undefined;
  const title = st ? st.title : prov ? 'متجرك مش مفعّل' : 'بنجهّز بيانات متجرك…';
  const body = st ? st.body : prov ? 'المتجر مش نشط دلوقتي. تواصل مع الدعم عشان نفعّله.' : 'لحظات ويظهر متجرك هنا. لو الشاشة دي فضلت، اضغط تحديث.';
  const icon = st ? st.icon : prov ? 'alert-circle' : 'sync';
  const color = st ? st.color : C.green;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="متجري" />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 }}>
        <View style={{ width: 74, height: 74, borderRadius: 24, backgroundColor: color + '1A', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={34} color={color} />
        </View>
        <T w="black" size={17} align="center" color={C.text}>{title}</T>
        <T size={12.5} color={C.sub} align="center">{body}</T>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
          <Btn variant="green" icon="refresh" title="تحديث" onPress={() => { refresh(); }} />
          <Btn variant="soft" icon="headset" title="الدعم" onPress={() => openWhats(db.settings.supportPhone || '01004379508', 'مرحباً، بخصوص تفعيل المتجر')} />
        </View>
        {!!prov && <T size={10.5} color={C.sub} align="center" style={{ marginTop: 4 }}>اسم المتجر: {prov.name} • الحالة: {prov.status === 'pending' ? 'قيد المراجعة' : prov.status === 'suspended' ? 'موقوف' : prov.status}</T>}
      </View>
    </View>
  );
}

/* ---------------- Orders / appointments ---------------- */
export function ProviderOrdersScreen({ navigation }: any) {
  const rc = useRC();
  const { me, db, prov } = useMyProvider();
  // a shop that is not active can still read its orders, but it cannot act on them
  const inactive = !!prov && prov.status !== 'active';
  const st = prov ? (SHOP_STATE[prov.status] || { title: 'متجرك مش مفعّل', body: 'المتجر مش نشط دلوقتي. تواصل مع الدعم عشان نفعّله.', icon: 'alert-circle', color: C.green }) : { title: '', body: '', icon: 'alert-circle', color: C.green };
  const isClinic = isBooking(prov.type);
  const [seg, setSeg] = useState(isClinic ? 'pending' : 'new');
  const [rxFor, setRxFor] = useState<any>(null);
  const couriers = db.couriersOnline ?? availableCouriers(db).length;

  const orders = db.orders.filter((o) => o.providerId === prov.id).sort((a, b) => b.createdAt - a.createdAt);
  const compact = (((db.settings as any).panels || {}).provider || 'compact') === 'compact';
  const appts = db.appointments.filter((a) => a.providerId === prov.id).sort((a, b) => b.createdAt - a.createdAt);

  const groups: Record<string, (o: any) => boolean> = {
    // a new order goes straight to preparing (and to the couriers): there is no approval step any more
    new: (o) => ['pending', 'accepted'].includes(o.status),
    active: (o) => ['quoted', 'ready', 'picked_up', 'on_the_way', 'arrived'].includes(o.status),
    done: (o) => o.status === 'delivered',
    dead: (o) => ['rejected', 'cancelled', 'unavailable'].includes(o.status),
  };
  const agroups: Record<string, (a: any) => boolean> = {
    pending: (a) => a.status === 'pending',
    confirmed: (a) => a.status === 'confirmed',
    completed: (a) => a.status === 'completed',
    dead: (a) => ['rejected', 'cancelled'].includes(a.status),
  };

  const todayRev = orders.filter((o) => o.status === 'delivered' && isToday(o.updatedAt)).reduce((s, o) => s + o.subtotal, 0);
  const todayAppts = appts.filter((a) => a.status !== 'rejected' && a.status !== 'cancelled' && a.date === isoDay(new Date())).length;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={prov.name} subtitle={isClinic ? 'إدارة الحجوزات' : 'إدارة الطلبات'}
        right={
          <View style={{ alignItems: 'center', gap: 2 }}>
            <Toggle dark value={prov.open} onValueChange={(v) => { updateProvider(prov.id, { open: v }); toast(v ? 'تم فتح المتجر لاستقبال الطلبات' : 'تم إغلاق المتجر'); }} />
            <T size={10} w="bold" color={prov.open ? C.gold : '#9FB5AC'} align="center">{prov.open ? 'مفتوح' : 'مغلق'}</T>
          </View>
        }
      >
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          {isClinic ? (
            <>
              <MiniStat icon="time" label="بانتظار الرد" value={appts.filter(agroups.pending).length} />
              <MiniStat icon="calendar" label="حجوزات اليوم" value={todayAppts} />
              <MiniStat icon="checkmark-done" label="مكتملة" value={appts.filter(agroups.completed).length} />
            </>
          ) : (
            <>
              <MiniStat icon="notifications" label="طلبات للتحضير" value={orders.filter(groups.new).length} />
              <MiniStat icon="cash" label="مبيعات اليوم" value={money(todayRev)} />
              <MiniStat icon="bicycle" label="مناديب متاحون" value={couriers} />
            </>
          )}
        </View>
      </Header>
      {inactive && (
        <View style={{ margin: 16, marginBottom: 0, backgroundColor: st.color + '14', borderRadius: 16, padding: 12, flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Icon name={st.icon} size={20} color={st.color} />
          <View style={{ flex: 1, gap: 2 }}>
            <T size={12.5} w="black" color={st.color}>{st.title}</T>
            <T size={10.5} color={C.sub}>{st.body}</T>
          </View>
        </View>
      )}
      <View style={{ padding: 16, paddingBottom: 4 }}>
        {isClinic ? (
          <Segmented value={seg} onChange={setSeg} options={[
            { key: 'pending', label: 'جديدة', count: appts.filter(agroups.pending).length },
            { key: 'confirmed', label: 'مؤكدة' },
            { key: 'completed', label: 'مكتملة' },
            { key: 'dead', label: 'ملغية' },
          ]} />
        ) : (
          <Segmented value={seg} onChange={setSeg} options={[
            { key: 'new', label: 'جديدة', count: orders.filter(groups.new).length },
            { key: 'active', label: 'قيد التنفيذ' },
            { key: 'done', label: 'مكتملة' },
            { key: 'dead', label: 'ملغية' },
          ]} />
        )}
      </View>
      {isClinic ? (
        <FlatList
          data={appts.filter(agroups[seg])}
          keyExtractor={(a) => a.id}
          refreshControl={rc}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          ListEmptyComponent={<Empty icon="calendar" title="لا توجد حجوزات هنا" text="ستظهر طلبات الحجز الجديدة من العملاء في هذه الشاشة" />}
          renderItem={({ item, index }) => (
            <Appear i={index}>
              <ApptCard a={item} perspective="provider" onPress={() => navigation.navigate('ApptDetail', { id: item.id })}>
                {item.lab ? <LabCardActions a={item} navigation={navigation} role="provider" /> : null}
                {item.clinicSet ? <ClinicSetActions a={item} role="provider" /> : null}
                <ClinicRxButton a={item} />
                {!item.lab && !item.clinicSet && item.status === 'pending' && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn small variant="green" icon="checkmark" title="قبول وإصدار الفاتورة" style={{ flex: 2 }} onPress={() => { apptAction(item.id, 'confirm'); toast('تم قبول الحجز وإنشاء الفاتورة ✅'); }} />
                    <Btn small variant="danger" icon="close" title="رفض" style={{ flex: 1 }} onPress={() => { apptAction(item.id, 'reject'); toast('تم رفض الحجز'); }} />
                  </View>
                )}
                {!item.lab && item.status === 'confirmed' && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn small variant="soft" icon="document-text" title="الفاتورة" style={{ flex: 1 }} onPress={() => navigation.navigate('Invoice', { id: item.invoiceId })} />
                    <Btn small variant="dark" icon="checkmark-done" title="تمت الزيارة" style={{ flex: 1 }} onPress={() => { apptAction(item.id, 'complete'); toast('تم تسجيل الزيارة'); if (db.settings.features?.rx && !item.lab) setRxFor(item); }} />
                  </View>
                )}
              </ApptCard>
            </Appear>
          )}
        />
      ) : (
        <FlatList
          data={orders.filter(groups[seg])}
          keyExtractor={(o) => o.id}
          refreshControl={rc}
          contentContainerStyle={{ padding: compact ? 12 : 16, gap: compact ? 7 : 12 }}
          ListHeaderComponent={prov.type === 'pharmacy' ? <PharmacyRxInbox compact /> : null}
          ListEmptyComponent={<Empty icon="receipt" title="لا توجد طلبات هنا" text="ستظهر الطلبات الجديدة فور وصولها من العملاء" />}
          renderItem={({ item, index }) => compact ? (
            <Appear i={Math.min(index, 8)}>
              <OrderRow
                o={item}
                perspective="provider"
                onPress={() => navigation.navigate('OrderDetail', { id: item.id })}
                right={!inactive && item.status === 'pending' && !item.request && !isMakerTpl(item.providerType)
                  ? <Btn size="sm" variant="green" title="قبول" onPress={() => { orderAction(item.id, 'accept', me); toast('تم قبول الطلب'); }} />
                  : <Btn size="sm" variant="soft" title="تفاصيل" onPress={() => navigation.navigate('OrderDetail', { id: item.id })} />}
              />
            </Appear>
          ) : (
            <Appear i={index}>
              <OrderCard o={item} perspective="provider" onPress={() => navigation.navigate('OrderDetail', { id: item.id })}>
                <QuoteButtons o={item} />
                <MakerOrderButtons o={item} />
                {!inactive && item.status === 'pending' && !item.request && !isMakerTpl(item.providerType) && (
                  <View style={{ gap: 8 }}>
                    <Btn size="lg" variant="green" icon="checkmark-circle" title="قبول الطلب" onPress={() => { orderAction(item.id, 'accept', me); toast('تم قبول الطلب'); }} />
                    <Btn size="sm" variant="soft" icon="close" title="رفض الطلب" onPress={() => confirmDialog({ title: 'رفض الطلب؟', danger: true, confirmText: 'رفض', onConfirm: () => { orderAction(item.id, 'reject', me, 'تعذر على المتجر تنفيذ الطلب'); toast('تم رفض الطلب'); } })} />
                  </View>
                )}
                {!inactive && item.status === 'accepted' && (
                  <View style={{ gap: 8 }}>
                    <Btn size="lg" variant="green" icon="bag-check" title="الطلب جاهز للاستلام" onPress={() => { orderAction(item.id, 'ready', me); toast('تم إبلاغ المندوب بجاهزية الطلب'); }} />
                    <Btn size="sm" variant="soft" icon="close" title="اعتذار عن الطلب" onPress={() => confirmDialog({ title: 'الاعتذار عن الطلب؟', message: 'سيتم إلغاء الطلب وإبلاغ العميل.', danger: true, confirmText: 'اعتذار', onConfirm: () => { orderAction(item.id, 'cancel', me); toast('تم إلغاء الطلب'); } })} />
                  </View>
                )}
              </OrderCard>
            </Appear>
          )}
        />
      )}
      {rxFor && <ClinicRxSheet a={rxFor} visible onClose={() => setRxFor(null)} />}
    </View>
  );
}

const MiniStat = ({ icon, label, value }: { icon: string; label: string; value: string | number }) => (
  <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 16, padding: 10, gap: 3 }}>
    <Icon name={icon} size={16} color={C.gold} />
    <T w="black" size={15} color="#fff" numberOfLines={1}>{value}</T>
    <T size={10.5} color="#C9D8D2" numberOfLines={1}>{label}</T>
  </View>
);

/* ---------------- Catalog ---------------- */
const EMOJIS = ['🍔', '🍕', '🍗', '🥗', '🍟', '🥤', '🍰', '🥖', '🍅', '🥛', '🧴', '💊', '🩹', '🌡️', '🛒'];

/** The shop's sizes (each with its own price) and the extra choices a customer can tick, edited inline. */
type ChoiceRow = { label: string; price: string };
function ChoicesEditor({ title, hint, rows, onChange, priceOptional }: { title: string; hint: string; rows: ChoiceRow[]; onChange: (r: ChoiceRow[]) => void; priceOptional?: boolean }) {
  const set = (i: number, patch: Partial<ChoiceRow>) => onChange(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  return (
    <View style={{ gap: 8 }}>
      <T w="semi" size={13} color={C.dark3}>{title}</T>
      <T size={11.5} color={C.sub}>{hint}</T>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1 }}><Field value={r.label} onChangeText={(v) => set(i, { label: v })} placeholder={priceOptional ? 'اسم الإضافة (نوتيلا)' : 'اسم الحجم (180 جرام)'} /></View>
          <View style={{ width: 92 }}><Field value={r.price} onChangeText={(v) => set(i, { price: v })} keyboardType="numeric" placeholder={priceOptional ? 'سعر إضافي' : 'السعر'} /></View>
          <Pressable onPress={() => onChange(rows.filter((_, k) => k !== i))} style={{ padding: 8 }}>
            <Icon name="close-circle" size={20} color={C.red} />
          </Pressable>
        </View>
      ))}
      <Btn small variant="soft" icon="add" title={priceOptional ? 'إضافة اختيار' : 'إضافة حجم'} onPress={() => onChange([...rows, { label: '', price: '' }])} />
    </View>
  );
}

export function ProviderCatalogScreen() {
  const rc = useRC();
  const { me, db, prov } = useMyProvider();
  const isClinic = isBooking(prov?.type);
  const items = db.products.filter((p) => p.providerId === prov.id);
  const [sheet, setSheet] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('');
  const [emoji, setEmoji] = useState('🍔');
  const [desc, setDesc] = useState('');
  const [sizes, setSizes] = useState<ChoiceRow[]>([]);
  const [choices, setChoices] = useState<ChoiceRow[]>([]);
  const [slots, setSlots] = useState<string[]>([]);
  const [img, setImg] = useState<string | null | undefined>(undefined);

  const openNew = () => {
    setEditing(null); setName(''); setPrice(''); setCategory(isClinic ? prov.specialty || 'باطنة' : ''); setEmoji(TYPES[prov.type].emoji); setDesc(''); setImg(undefined); setSizes([]); setChoices([]); setSlots(['10:00', '10:30', '11:00', '17:00', '17:30', '18:00']);
    setSheet(true);
  };
  const openEdit = (p: Product) => {
    setEditing(p); setName(p.name); setPrice(String(p.price)); setCategory(p.category); setEmoji(p.emoji); setDesc(p.desc); setImg(undefined); setSlots(p.slots || []);
    setSizes((p.sizes || []).map((z) => ({ label: z.label, price: z.price == null ? '' : String(z.price) })));
    setChoices((p.options || []).map((z) => ({ label: z.label, price: z.price ? String(z.price) : '' })));
    setSheet(true);
  };
  const save = () => {
    const pr = Number(price);
    if (name.trim().length < 2) return toast('اكتب الاسم', 'err');
    const cleanSizes = sizes.filter((z) => z.label.trim()).map((z) => ({ label: z.label.trim(), price: z.price.trim() === '' ? null : Number(z.price) }));
    const cleanChoices = choices.filter((z) => z.label.trim()).map((z) => ({ label: z.label.trim(), price: z.price.trim() === '' ? 0 : Number(z.price) }));
    if (cleanSizes.some((z) => z.price != null && (!Number.isFinite(z.price) || z.price < 0))) return toast('سعر الحجم غير صحيح', 'err');
    if (cleanChoices.some((z) => !Number.isFinite(z.price) || z.price < 0)) return toast('سعر الاختيار غير صحيح', 'err');
    if (new Set(cleanSizes.map((z) => z.label)).size !== cleanSizes.length) return toast('في حجم متكرر', 'err');
    if (new Set(cleanChoices.map((z) => z.label)).size !== cleanChoices.length) return toast('في اختيار متكرر', 'err');
    const basePrice = cleanSizes.length ? Math.min(...cleanSizes.filter((z) => z.price != null).map((z) => z.price as number), Infinity) : pr;
    if (!Number.isFinite(basePrice) || basePrice < 0) return toast('اكتب سعراً صحيحاً', 'err');
    if (!cleanSizes.length && (!pr || pr < 0)) return toast('اكتب سعراً صحيحاً', 'err');
    if (isClinic && slots.length === 0) return toast('اختر مواعيد الكشف', 'err');
    saveProduct({
      id: editing?.id, providerId: prov.id, kind: isClinic ? 'doctor' : 'item', name: name.trim(), price: Number.isFinite(basePrice) ? basePrice : pr,
      ...(cleanSizes.length ? { sizes: cleanSizes } : {}), ...(cleanChoices.length ? { options: cleanChoices } : {}),
      emoji: isClinic ? '👨‍⚕️' : emoji, category: category.trim() || (isClinic ? 'عام' : 'عام'), desc: desc.trim(),
      available: editing ? editing.available : true, slots: isClinic ? [...slots].sort() : undefined,
    }, isClinic ? undefined : img);
    setSheet(false);
    toast(editing ? 'تم تحديث البيانات' : isClinic ? 'تمت إضافة الطبيب' : 'تمت إضافة المنتج');
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title={isClinic ? 'الأطباء والمواعيد' : 'المنتجات والقائمة'} subtitle={`${items.length} ${isClinic ? 'طبيب' : 'منتج'}`} right={<IconBtn icon="add" bg={C.gold} color={C.dark} onPress={openNew} />} />
      <FlatList
        data={items}
        keyExtractor={(p) => p.id}
        refreshControl={rc}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        ListEmptyComponent={<Empty icon="pricetags" title={isClinic ? 'أضف أول طبيب' : 'أضف أول منتج'} text="اضغط على زر + لإضافة عناصر تظهر للعملاء مباشرة" />}
        renderItem={({ item, index }) => (
          <Appear i={index}>
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {isClinic ? <EmojiBubble emoji={SPEC_EMOJI[item.category] || '👨‍⚕️'} size={52} bg={TYPES[prov.type].soft} /> : <ProductThumb p={item} size={52} bg={TYPES[prov.type].soft} />}
                <View style={{ flex: 1 }}>
                  <T w="bold" size={14.5}>{item.name}</T>
                  <T size={12} color={C.sub}>{item.category}{isClinic ? ` • ${item.slots?.length || 0} موعد` : ''}</T>
                  <T w="black" size={13.5} color={C.goldDeep}>{money(item.price)}</T>
                </View>
                <View style={{ alignItems: 'center' }}>
                  <Toggle value={item.available} onValueChange={(v) => saveProduct({ ...item, available: v })} />
                  <T size={10} color={C.sub}>{item.available ? 'متاح' : 'غير متاح'}</T>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Btn small variant="soft" icon="create" title="تعديل" style={{ flex: 1 }} onPress={() => openEdit(item)} />
                <Btn small variant="soft" icon="trash" title="حذف" style={{ flex: 1 }} onPress={() => confirmDialog({ title: 'حذف العنصر؟', message: item.name, danger: true, confirmText: 'حذف', onConfirm: () => { deleteProduct(item.id); toast('تم الحذف'); } })} />
              </View>
            </Card>
          </Appear>
        )}
      />
      <Sheet visible={sheet} onClose={() => setSheet(false)} title={editing ? 'تعديل' : isClinic ? 'إضافة طبيب' : 'إضافة منتج'}>
        <Field label={isClinic ? 'اسم الطبيب' : 'اسم المنتج'} value={name} onChangeText={setName} icon="pricetag" />
        <Field label={isClinic ? 'رسوم الكشف (ج.م)' : 'السعر (ج.م)'} value={price} onChangeText={setPrice} keyboardType="numeric" icon="cash" />
        {isClinic ? (
          <View style={{ gap: 6 }}>
            <Field label="تخصص الطبيب (اكتبه بنفسك)" icon="pulse" value={category} onChangeText={setCategory} placeholder="مثال: باطنة، أسنان، مخ وأعصاب…" />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {SPECIALTIES.map((s) => <Chip key={s} label={s} active={category === s} onPress={() => setCategory(s)} />)}
            </View>
          </View>
        ) : (
          <>
            <ProductPicture value={img} existing={editing} onChange={(v) => setImg(v)} />
            <Field label="القسم" value={category} onChangeText={setCategory} icon="folder" placeholder="مثال: برجر، مشروبات، أدوية" />
            <View style={{ gap: 6 }}>
              <T w="semi" size={13} color={C.dark3}>الأيقونة</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {EMOJIS.map((e) => (
                  <Pressable key={e} onPress={() => setEmoji(e)} style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: emoji === e ? C.goldSoft : '#F3F4EE', borderWidth: 2, borderColor: emoji === e ? C.gold : 'transparent' }}>
                    <T size={22} align="center">{e}</T>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )}
        <Field label="وصف" value={desc} onChangeText={setDesc} icon="document-text" />
        {!isClinic && (
          <>
            <ChoicesEditor title="الأحجام (اختياري)" hint="لو للصنف أكتر من حجم: اكتب اسم كل حجم وسعره، والعميل هيختار واحد. سعر الصنف في القايمة بيبقى أرخص حجم." rows={sizes} onChange={setSizes} />
            <ChoicesEditor title="إضافات واختيارات (اختياري)" hint="اختيارات العميل يعلّمها بفلوس زيادة، أو بـ0 لو مجانية." rows={choices} onChange={setChoices} priceOptional />
          </>
        )}
        {isClinic && (
          <View style={{ gap: 6 }}>
            <T w="semi" size={13} color={C.dark3}>مواعيد الكشف المتاحة</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ALL_SLOTS.map((s) => <Chip key={s} label={s} active={slots.includes(s)} onPress={() => setSlots((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))} />)}
            </View>
          </View>
        )}
        <Btn title="حفظ" icon="checkmark" onPress={save} />
      </Sheet>
    </View>
  );
}

/* ---------------- Invoices ---------------- */
export function ProviderInvoicesScreen({ navigation }: any) {
  const rc = useRC();
  const { me, db, prov } = useMyProvider();
  const isClinic = isBooking(prov?.type);
  const list = db.invoices
    .filter((i) => (i.kind === 'booking' ? i.ownerId === me.id : i.parts.some((p) => p.providerId === prov?.id)))
    .sort((a, b) => b.createdAt - a.createdAt);
  const amount = (i: (typeof list)[0]) => (i.kind === 'booking' ? i.total : i.parts.filter((p) => p.providerId === prov?.id).reduce((s, p) => s + p.subtotal + p.deliveryFee, 0));
  const total = list.reduce((s, i) => s + amount(i), 0);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="الفواتير" subtitle={isClinic ? 'فواتير الحجوزات المؤكدة' : 'فواتير الطلبات'}>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <MiniStat icon="document-text" label="عدد الفواتير" value={list.length} />
          <MiniStat icon="cash" label="إجمالي الفواتير" value={money(total)} />
        </View>
      </Header>
      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        refreshControl={rc}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        ListEmptyComponent={<Empty icon="document-text" title="لا توجد فواتير" text={isClinic ? 'تصدر فاتورة الحجز تلقائياً عند قبولك لأي حجز' : 'ستظهر فواتير الطلبات هنا'} />}
        renderItem={({ item, index }) => (
          <Appear i={index}>
            <Card onPress={() => navigation.navigate('Invoice', { id: item.id, providerId: prov.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <IconBubble icon="document-text" color={C.goldDeep} bg={C.goldSoft} />
              <View style={{ flex: 1 }}>
                <T w="bold" size={14.5}>{item.number}</T>
                <T size={12} color={C.sub}>{item.customerName} • {fmtDateTime(item.createdAt)}</T>
                {item.kind === 'booking' && <T size={11.5} color={C.sub}>{item.doctorName}</T>}
              </View>
              <T w="black" size={15}>{money(amount(item))}</T>
            </Card>
          </Appear>
        )}
      />
    </View>
  );
}

/* ---------------- Profile ---------------- */
export function ProviderProfileScreen({ navigation }: any) {
  const { me, prov, db } = useMyProvider();
  const [sheet, setSheet] = useState(false);
  const [name, setName] = useState(prov.name);
  const [desc, setDesc] = useState(prov.desc);
  const [address, setAddress] = useState(prov.address);
  const [fee, setFee] = useState(String(prov.deliveryFee));
  const [etaFrom, setEtaFrom] = useState('');
  const [etaTo, setEtaTo] = useState('');
  const t = TYPES[prov.type];
  const orders = db.orders.filter((o) => o.providerId === prov.id && o.status === 'delivered');
  const extra = (
    <>
      <ClinicModeCard prov={prov} />
      <ShopChatInbox />
      {db.settings.features?.menu && <MenuManager providerId={prov.id} />}
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <ProviderLogo p={prov} size={56} />
          <View style={{ flex: 1 }}>
            <T w="black" size={16}>{prov.name}</T>
            <T size={12} color={C.sub}>{t.single}{prov.specialty ? ` • ${prov.specialty}` : ''}</T>
          </View>
          <IconBtn icon="create" bg="#EEF1EC" color={C.text} onPress={() => { const [ef, et] = etaParts(prov.eta); setName(prov.name); setDesc(prov.desc); setAddress(prov.address); setFee(String(prov.deliveryFee)); setEtaFrom(ef); setEtaTo(et); setSheet(true); }} />
        </View>
        <T size={12.5} color={C.sub}>{prov.desc}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="location" size={15} color={C.goldDeep} /><T size={12.5}>{prov.address}</T></View>
        <View style={{ height: 1, backgroundColor: C.line }} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}>
            <T w="bold" size={14}>{prov.open ? 'مفتوح لاستقبال الطلبات' : 'مغلق حالياً'}</T>
            <T size={11.5} color={C.sub}>يظهر للعملاء حسب هذه الحالة</T>
          </View>
          <Toggle value={prov.open} onValueChange={(v) => updateProvider(prov.id, { open: v })} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Stat icon="checkmark-done" label="طلبات مكتملة" value={orders.length} />
          <Stat icon="star" label="التقييم" value={prov.rating ? prov.rating.toFixed(1) : '—'} color={C.goldDeep} soft={C.goldSoft} />
        </View>
      </Card>
      <ProviderFinanceCard providerId={prov.id} />
      <ProviderDaysCard providerId={prov.id} />
      <Sheet visible={sheet} onClose={() => setSheet(false)} title="بيانات النشاط">
        <LogoPicker p={prov} />
        <Field label="اسم النشاط" value={name} onChangeText={setName} icon="storefront" />
        <Field label="الوصف" value={desc} onChangeText={setDesc} icon="document-text" />
        <Field label="العنوان" value={address} onChangeText={setAddress} icon="location" />
        <View style={{ gap: 8 }}>
          <T w="semi" size={13} color={C.dark3}>وقت التوصيل (بالدقائق)</T>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label="من" value={etaFrom} onChangeText={setEtaFrom} keyboardType="number-pad" placeholder="25" /></View>
            <View style={{ flex: 1 }}><Field label="إلى" value={etaTo} onChangeText={setEtaTo} keyboardType="number-pad" placeholder="40" /></View>
          </View>
          <T size={11.5} color={C.sub}>الوقت اللي تكتبه هنا هو اللي بيظهر للعميل على كارت المحل وفي صفحته. سيب الخانتين فاضيين لو مش عايز تعرض وقت — مش بنحط رقم من عندنا.</T>
        </View>
        <Btn title="حفظ" icon="checkmark" onPress={() => {
          if (name.trim().length < 2) return toast('اكتب الاسم', 'err');
          const f = parseInt(etaFrom.trim(), 10); const t2 = parseInt(etaTo.trim(), 10);
          const any = etaFrom.trim() !== '' || etaTo.trim() !== '';
          if (any) {
            if (!Number.isFinite(f) || !Number.isFinite(t2)) return toast('وقت التوصيل: اكتب رقمين بالدقائق', 'err');
            if (f < 5 || t2 > 600) return toast('وقت التوصيل من 5 لـ 600 دقيقة', 'err');
            if (f >= t2) return toast('«من» لازم تكون أقل من «إلى»', 'err');
          }
          updateProvider(prov.id, { name: name.trim(), desc: desc.trim(), address: address.trim(), eta: any ? `${f}-${t2}` : '' });
          setSheet(false);
          toast('تم حفظ بيانات النشاط');
        }} />
      </Sheet>
    </>
  );
  return <ProfileScreen navigation={navigation} extra={extra} title="حساب النشاط" />;
}
