import React, { useState } from 'react';
import { View, FlatList, ScrollView, Pressable } from 'react-native';
import { C, shadow } from '../lib/theme';
import {
  T, Icon, Toggle, Card, Btn, Header, Empty, Segmented, Stat, Appear, EmojiBubble, Sheet, Field, Chip, Pill, IconBubble, toast, confirmDialog, SectionTitle, IconBtn,
} from '../components/ui';
import { OrderCard, ApptCard } from '../components/Cards';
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
import { useStore, useMe, orderAction, apptAction, saveProduct, deleteProduct, updateProvider, availableCouriers, syncRemote } from '../lib/store';
import { TYPES, money, fmtDateTime, isToday, isoDay, SPECIALTIES, ALL_SLOTS, SPEC_EMOJI, isBooking, isMakerTpl, etaParts } from '../lib/format';
import { Product, Provider } from '../lib/types';
import { apiProviderLab } from '../lib/api';

const useMyProvider = () => {
  const me = useMe()!;
  const { db } = useStore();
  const mine = db.providers.filter((p) => p.ownerId === me.id);
  // a lab that belongs to a clinic shares its owner: the clinic's own screens always open on the clinic, never on its lab
  return { me, db, prov: (mine.find((p) => !p.parentId) || mine[0])! };
};

/* ---------------- Orders / appointments ---------------- */
export function ProviderOrdersScreen({ navigation }: any) {
  const rc = useRC();
  const { me, db, prov } = useMyProvider();
  const isClinic = isBooking(prov.type);
  const [seg, setSeg] = useState(isClinic ? 'pending' : 'new');
  const [rxFor, setRxFor] = useState<any>(null);
  const couriers = db.couriersOnline ?? availableCouriers(db).length;

  const orders = db.orders.filter((o) => o.providerId === prov.id).sort((a, b) => b.createdAt - a.createdAt);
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
          contentContainerStyle={{ padding: 16, gap: 12 }}
          ListHeaderComponent={prov.type === 'pharmacy' ? <PharmacyRxInbox compact /> : null}
          ListEmptyComponent={<Empty icon="receipt" title="لا توجد طلبات هنا" text="ستظهر الطلبات الجديدة فور وصولها من العملاء" />}
          renderItem={({ item, index }) => (
            <Appear i={index}>
              <OrderCard o={item} perspective="provider" onPress={() => navigation.navigate('OrderDetail', { id: item.id })}>
                <QuoteButtons o={item} />
                <MakerOrderButtons o={item} />
                {item.status === 'pending' && !item.request && !isMakerTpl(item.providerType) && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn small variant="green" icon="checkmark" title="قبول الطلب" style={{ flex: 2 }} onPress={() => { orderAction(item.id, 'accept', me); toast('تم قبول الطلب'); }} />
                    <Btn small variant="danger" icon="close" title="رفض" style={{ flex: 1 }} onPress={() => confirmDialog({ title: 'رفض الطلب؟', danger: true, confirmText: 'رفض', onConfirm: () => { orderAction(item.id, 'reject', me, 'تعذر على المتجر تنفيذ الطلب'); toast('تم رفض الطلب'); } })} />
                  </View>
                )}
                {item.status === 'accepted' && (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Btn small icon="bag-check" title="الطلب جاهز للاستلام" style={{ flex: 2 }} onPress={() => { orderAction(item.id, 'ready', me); toast('تم إبلاغ المندوب بجاهزية الطلب'); }} />
                    <Btn small variant="danger" icon="close" title="اعتذار" style={{ flex: 1 }} onPress={() => confirmDialog({ title: 'الاعتذار عن الطلب؟', message: 'سيتم إلغاء الطلب وإبلاغ العميل.', danger: true, confirmText: 'اعتذار', onConfirm: () => { orderAction(item.id, 'cancel', me); toast('تم إلغاء الطلب'); } })} />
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

/** «إضافة معمل» on the clinic's doctors screen: the clinic's own lab (a real lab provider) with its tests and prices. */
function ClinicLabPanel({ prov }: { prov: Provider }) {
  const { db } = useStore();
  const lab = db.providers.find((x) => x.parentId === prov.id && x.type === 'lab' && x.status === 'active');
  const tests = lab ? db.products.filter((p) => p.providerId === lab.id) : [];
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [rows, setRows] = useState<{ name: string; price: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const openSheet = () => {
    setName(lab ? lab.name : '');
    setRows(tests.length ? tests.map((t) => ({ name: t.name, price: String(t.price) })) : [{ name: '', price: '' }]);
    setOpen(true);
  };
  const setRow = (i: number, k: 'name' | 'price', v: string) => setRows((r) => r.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const save = async () => {
    if (name.trim().length < 2) return toast('اكتب اسم المعمل', 'err');
    const clean = rows.map((r) => ({ name: r.name.trim(), price: Number(r.price) })).filter((r) => r.name.length >= 2 && Number.isFinite(r.price) && r.price >= 0);
    if (!clean.length) return toast('ضيف تحليل واحد على الأقل باسمه وسعره', 'err');
    setBusy(true);
    try {
      const r = await apiProviderLab(prov.id, { enabled: true, name: name.trim(), phone: prov.phone, address: prov.address });
      const labId = r.lab && r.lab.id;
      if (labId) {
        for (const t of tests) if (!clean.some((c) => c.name === t.name)) await deleteProduct(t.id);
        for (const c of clean) {
          const ex = tests.find((t) => t.name === c.name);
          await saveProduct({ ...(ex ? { id: ex.id } : {}), providerId: labId, kind: 'item', name: c.name, price: c.price, category: 'تحاليل', emoji: '🧪', desc: '', available: true });
        }
      }
      toast('تم حفظ المعمل والتحاليل ✅');
      setOpen(false);
      await syncRemote(false);
    } catch (e: any) { toast((e && e.message) || 'تعذر الحفظ', 'err'); }
    setBusy(false);
  };
  const removeLab = () => confirmDialog({ title: 'مسح المعمل؟', message: 'هيتشال من صفحة العيادة خلاص', danger: true, confirmText: 'مسح المعمل', onConfirm: async () => {
    try { await apiProviderLab(prov.id, { enabled: false }); toast('تم مسح المعمل'); await syncRemote(false); } catch (e: any) { toast((e && e.message) || 'تعذر المسح', 'err'); }
  } });
  return (
    <>
      <Card style={{ gap: 10, marginBottom: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon name="flask" size={22} color={C.green} />
          <View style={{ flex: 1 }}>
            <T w="black" size={14}>{lab ? lab.name : 'معمل العيادة'}</T>
            <T size={11.5} color={C.sub}>{lab ? `${tests.length} تحليل — بيظهر جوه صفحة العيادة` : 'ضيف معمل تابع للعيادة وتحاليله بأسعارها'}</T>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn small variant={lab ? 'soft' : 'dark'} icon={lab ? 'create' : 'add'} title={lab ? 'تعديل المعمل والتحاليل' : 'إضافة معمل'} style={{ flex: 1 }} onPress={openSheet} />
          {!!lab && <Btn small variant="danger" icon="trash" title="مسح" style={{ flex: 0.5 }} onPress={removeLab} />}
        </View>
      </Card>
      <Sheet visible={open} onClose={() => setOpen(false)} title={lab ? 'تعديل المعمل' : 'إضافة معمل'}>
        <Field label="اسم المعمل" value={name} onChangeText={setName} icon="flask" placeholder="مثال: معمل العيادة" />
        <View style={{ gap: 8 }}>
          <T w="semi" size={13} color={C.dark3}>التحاليل والأسعار</T>
          {rows.map((r, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
              <View style={{ flex: 2 }}><Field label={i === 0 ? 'اسم التحليل' : ''} value={r.name} onChangeText={(v) => setRow(i, 'name', v)} placeholder="صورة دم كاملة" /></View>
              <View style={{ flex: 1 }}><Field label={i === 0 ? 'السعر' : ''} value={r.price} onChangeText={(v) => setRow(i, 'price', v)} keyboardType="numeric" placeholder="120" /></View>
              <IconBtn icon="trash" bg="#FDE8E8" color={C.red} onPress={() => setRows((x) => (x.length > 1 ? x.filter((_, j) => j !== i) : [{ name: '', price: '' }]))} />
            </View>
          ))}
          <Btn small variant="soft" icon="add" title="تحليل آخر" onPress={() => setRows((x) => [...x, { name: '', price: '' }])} />
        </View>
        <Btn title="حفظ المعمل" icon="checkmark" loading={busy} onPress={save} />
      </Sheet>
    </>
  );
}

export function ProviderCatalogScreen() {
  const rc = useRC();
  const { db, prov } = useMyProvider();
  const isClinic = isBooking(prov.type);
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
        ListHeaderComponent={isClinic ? <ClinicLabPanel prov={prov} /> : null}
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
  const isClinic = isBooking(prov.type);
  const list = db.invoices
    .filter((i) => (i.kind === 'booking' ? i.ownerId === me.id : i.parts.some((p) => p.providerId === prov.id)))
    .sort((a, b) => b.createdAt - a.createdAt);
  const amount = (i: (typeof list)[0]) => (i.kind === 'booking' ? i.total : i.parts.filter((p) => p.providerId === prov.id).reduce((s, p) => s + p.subtotal + p.deliveryFee, 0));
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
  const { prov, db } = useMyProvider();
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
