import React, { useEffect, useRef, useState } from 'react';
import { View, Platform, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold,
} from '@expo-google-fonts/cairo';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { C } from './lib/theme';
import { initStore, useStore, useMe, useAppGate, availableCouriers, setStoreErrorHandler, setStoreNoticeHandler, enterGuest, exitGuest, isGuestId } from './lib/store';
import { GuestLoginSheet, GuestAccountScreen, GuestBlockScreen } from './components/GuestGate';
import { Overlays, Logo, toast } from './components/ui';
import { SoundGate } from './components/SoundGate';
import { BroadcastInbox } from './components/BroadcastInbox';
import { LocationGate } from './components/LocationGate';
import { SyncBanner } from './components/SyncBanner';
import { OrderAlarmBar } from './components/OrderAlarmBar';
import { UpdateBanner } from './components/UpdateBanner';
import { InstallBanner } from './components/InstallBanner';
import { navigationRef } from './lib/nav';
import { pathFor, matchPath, currentPath, takePendingLink } from './lib/hashRoutes';
import { RxAutoOpen } from './components/Rx';
import { BellRinger } from './components/Bell';
import { SideNav } from './components/SideNav';
import { MascotGuide } from './components/Mascot';
import { MascotOverlay } from './components/MascotHome';
import { useWide, useNav } from './lib/wide';
import { setUiScale, setScaleConfig } from './lib/scale';
import { TabHost, TabDef } from './components/Tabs';
import { isHomeTheme, previewTheme } from './components/HomeThemes';
import { setRouteName } from './lib/screenShape';
import { FavoritesRow } from './components/Favorites';
import { WelcomeScreen, LoginScreen, RegisterScreen, PendingScreen, MaintenanceScreen } from './screens/auth';
import {
  HomeScreen, HomeEditScreen, CategoryScreen, ProviderScreen, CartScreen, CustomOrderScreen, RequestOrderScreen, LabRequestScreen, BookingScreen, CustomerOrdersScreen,
} from './screens/customer';
import { OrderDetailScreen, ApptDetailScreen, InvoiceScreen, ChatScreen, SupportScreen, ProfileScreen } from './screens/shared';
import { CategoriesScreen, AllProvidersScreen } from './screens/browse';
import { NotificationsScreen } from './screens/notifications';
import { opsNewOn } from './lib/ops';
import { useSupportUnread } from './components/SupportChat';
import { useCourierTracking } from './components/Location';
import { inStaffQueue, isBooking, isLab, isRequestOnly } from './lib/format';
import { ErrorBoundary, rememberCrash } from './components/ErrorBoundary';
import { reportError } from './lib/report';


// screens that a customer never needs at boot (owner, shop, courier, billing, rides) live in their own
// file and load only when somebody opens them: the first screen stays light on a slow phone
const lazyScreen = (loader: () => Promise<any>, name: string) =>
  wrapLazy(React.lazy(() => loader().then((m: any) => ({ default: m[name] }))));
function wrapLazy(L: any) {
  return function LazyScreen(props: any) {
    return (
      <React.Suspense fallback={<View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.gold} /></View>}>
        <L {...props} />
      </React.Suspense>
    );
  };
}

const AdminDashboardScreen = lazyScreen(() => import('./screens/admin'), 'AdminDashboardScreen');
const AdminProvidersScreen = lazyScreen(() => import('./screens/admin'), 'AdminProvidersScreen');
const AdminCouriersScreen = lazyScreen(() => import('./screens/admin'), 'AdminCouriersScreen');
const AdminOrdersScreen = lazyScreen(() => import('./screens/admin'), 'AdminOrdersScreen');
const AdminDetailScreen = lazyScreen(() => import('./screens/admin'), 'AdminDetailScreen');
const AdminSettingsScreen = lazyScreen(() => import('./screens/admin'), 'AdminSettingsScreen');
const AdminCustomersScreen = lazyScreen(() => import('./screens/admin'), 'AdminCustomersScreen');
const AdminCustomerScreen = lazyScreen(() => import('./screens/admin'), 'AdminCustomerScreen');
const AdminSupervisorsScreen = lazyScreen(() => import('./screens/admin'), 'AdminSupervisorsScreen');
const AdminManagersScreen = lazyScreen(() => import('./screens/admin'), 'AdminManagersScreen');
const AdminSupportScreen = lazyScreen(() => import('./screens/admin'), 'AdminSupportScreen');
const SupervisorOrdersScreen = lazyScreen(() => import('./screens/admin'), 'SupervisorOrdersScreen');
const AdminMarketScreen = lazyScreen(() => import('./screens/adminExtra'), 'AdminMarketScreen');
const AdminRidesScreen = lazyScreen(() => import('./screens/adminExtra'), 'AdminRidesScreen');
const AdminRideDetailScreen = lazyScreen(() => import('./screens/adminExtra'), 'AdminRideDetailScreen');
const AdminCaptainScreen = lazyScreen(() => import('./screens/adminExtra'), 'AdminCaptainScreen');
const AdminBroadcastScreen = lazyScreen(() => import('./screens/adminExtra'), 'AdminBroadcastScreen');
const AdminSupportBroadcastScreen = lazyScreen(() => import('./screens/adminExtra'), 'AdminSupportBroadcastScreen');
const AdminGatesScreen = lazyScreen(() => import('./screens/adminControl'), 'AdminGatesScreen');
const DispatchScreen = lazyScreen(() => import('./screens/adminControl'), 'DispatchScreen');
const BillingHomeScreen = lazyScreen(() => import('./screens/billing'), 'BillingHomeScreen');
const InvoiceFormScreen = lazyScreen(() => import('./screens/billing'), 'InvoiceFormScreen');
const InvoiceDetailScreen = lazyScreen(() => import('./screens/billing'), 'InvoiceDetailScreen');
const InvoiceDesignScreen = lazyScreen(() => import('./screens/billing'), 'InvoiceDesignScreen');
const RideHomeScreen = lazyScreen(() => import('./screens/rides'), 'RideHomeScreen');
const CaptainScreen = lazyScreen(() => import('./screens/rides'), 'CaptainScreen');
const TripsScreen = lazyScreen(() => import('./screens/trips'), 'TripsScreen');
const CaptainTripsScreen = lazyScreen(() => import('./screens/trips'), 'CaptainTripsScreen');
const ProviderOrdersScreen = lazyScreen(() => import('./screens/provider'), 'ProviderOrdersScreen');
const ShopStateScreen = lazyScreen(() => import('./screens/provider'), 'ShopStateScreen');
const ProviderCatalogScreen = lazyScreen(() => import('./screens/provider'), 'ProviderCatalogScreen');
const ProviderInvoicesScreen = lazyScreen(() => import('./screens/provider'), 'ProviderInvoicesScreen');
const ProviderProfileScreen = lazyScreen(() => import('./screens/provider'), 'ProviderProfileScreen');
const CourierWorkScreen = lazyScreen(() => import('./screens/courier'), 'CourierWorkScreen');
const CourierStateScreen = lazyScreen(() => import('./screens/courier'), 'CourierStateScreen');
const CourierOrdersScreen = lazyScreen(() => import('./screens/courier'), 'CourierOrdersScreen');
const CourierProfileScreen = lazyScreen(() => import('./screens/courier'), 'CourierProfileScreen');
const GroupCartScreen = lazyScreen(() => import('./screens/extra'), 'GroupCartScreen');
const MarketScreen = lazyScreen(() => import('./screens/extra'), 'MarketScreen');
const OpsEarnings = lazyScreen(() => import('./components/OpsScreens'), 'OpsEarnings');
const OpsAccount = lazyScreen(() => import('./components/OpsScreens'), 'OpsAccount');
const OpsProviderHome = lazyScreen(() => import('./components/OpsScreens'), 'OpsProviderHome');
const OpsProviderOrders = lazyScreen(() => import('./components/OpsScreens'), 'OpsProviderOrders');
const OpsProviderAccount = lazyScreen(() => import('./components/OpsScreens'), 'OpsProviderAccount');
const AdminFinanceScreen = lazyScreen(() => import('./components/Finance'), 'AdminFinanceScreen');
const CourierAccountsScreen = lazyScreen(() => import('./components/Finance'), 'CourierAccountsScreen');
const AdminOffersScreen = lazyScreen(() => import('./components/Offers'), 'AdminOffersScreen');
const AdminCouponsScreen = lazyScreen(() => import('./components/Coupons'), 'AdminCouponsScreen');
const AdminFeaturesScreen = lazyScreen(() => import('./components/Features'), 'AdminFeaturesScreen');
const PremiumScreen = lazyScreen(() => import('./components/Premium'), 'PremiumScreen');
const AdminLogScreen = lazyScreen(() => import('./components/AdminLog'), 'AdminLogScreen');
const AdminRatingsScreen = lazyScreen(() => import('./components/Ratings'), 'AdminRatingsScreen');
const AdminErrorsScreen = lazyScreen(() => import('./components/AdminErrors'), 'AdminErrorsScreen');
const AdminTripsLimitScreen = lazyScreen(() => import('./components/AdminTripsLimit'), 'AdminTripsLimitScreen');
const AdminCourierVehiclesScreen = lazyScreen(() => import('./components/AdminCourierVehicles'), 'AdminCourierVehiclesScreen');
const CouriersMapScreen = lazyScreen(() => import('./components/Location'), 'CouriersMapScreen');
const SupportInbox = lazyScreen(() => import('./components/SupportChat'), 'SupportInbox');

// the phone app must not close because of one failing action: show a message instead (a crash in a screen is caught by ErrorBoundary)
if (Platform.OS !== 'web') {
  const EU = (globalThis as any).ErrorUtils;
  if (EU && EU.setGlobalHandler) EU.setGlobalHandler((e: any) => { rememberCrash(e); reportError('global', e); try { toast('حصل خطأ غير متوقع، حاول مرة أخرى', 'err'); } catch {} });
}

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('error', (ev: any) => reportError('web', (ev && ev.error) || { message: `${(ev && ev.message) || 'script error'} @ ${(ev && ev.filename) || ''}:${(ev && ev.lineno) || 0}:${(ev && ev.colno) || 0}`, stack: '' }));
  window.addEventListener('unhandledrejection', (ev: any) => reportError('web-promise', ev && ev.reason));
}

setStoreErrorHandler((msg) => toast(msg, 'err'));
setStoreNoticeHandler((msg) => toast(msg, 'ok'));




const Stack = createNativeStackNavigator();

const navTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, primary: C.gold } };

function Main({ navigation }: any) {
  const me = useMe()!;
  const { db, cart } = useStore();
  useCourierTracking(me.role === 'courier', db.settings.map?.enabled !== false && (!!me.available || db.orders.some((o) => o.courierId === me.id && ['accepted', 'ready', 'picked_up', 'on_the_way', 'arrived'].includes(o.status))));
  // the system gave this courier an order: open it for him right away (opening it confirms it, see ackOrder)
  const gift = me.role === 'courier' ? db.orders.find((o) => o.courierId === me.id && o.autoPending) : undefined;
  useEffect(() => {
    if (!gift) return;
    toast('طلب جديد معيّن لك 🛵', 'ok');
    if (navigationRef.isReady()) navigationRef.navigate('OrderDetail', { id: gift.id });
  }, [gift?.id]);
  // an order that lands on this courier by any road (he took it, or the owner / a supervisor assigned it to him): open its page right away, once.
  const myLive = me.role === 'courier' ? db.orders.filter((o) => o.courierId === me.id && ['accepted', 'quoted', 'ready', 'picked_up', 'on_the_way', 'arrived'].includes(o.status)).map((o) => o.id).sort().join(',') : '';
  const seenMine = useRef<Set<string>>(new Set());
  const armed = useRef(false);
  useEffect(() => { const t = setTimeout(() => { armed.current = true; }, 6000); return () => clearTimeout(t); }, [me.id]); // the first seconds only list what he already had
  useEffect(() => {
    if (me.role !== 'courier') return;
    const ids = myLive ? myLive.split(',') : [];
    const fresh = ids.filter((id) => !seenMine.current.has(id));
    ids.forEach((id) => seenMine.current.add(id));
    if (!armed.current || !fresh.length || gift) return;
    toast('طلب جديد معيّن لك 🛵', 'ok');
    if (navigationRef.isReady()) navigationRef.navigate('OrderDetail', { id: fresh[0] });
  }, [myLive, me.id]);
  // a notification tapped on the web opens /?order=<id>: show that order, then drop the parameter
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const m = /[?&]order=([0-9]+)/.exec(window.location.search || '');
    if (!m) return;
    const id = m[1];
    const t = setTimeout(() => { if (navigationRef.isReady()) navigationRef.navigate('OrderDetail', { id }); }, 800);
    try { window.history.replaceState(null, '', window.location.pathname + window.location.hash); } catch { /* ignore */ }
    return () => clearTimeout(t);
  }, [me.id]);
  const supUnread = useSupportUnread(me.role !== 'admin' && (me.role !== 'supervisor' || !!me.supportChat));

  let tabs: TabDef[] = [];
  if (me.role === 'customer') {
    const active = db.orders.filter((o) => o.customerId === me.id && ['pending', 'quoted', 'accepted', 'ready', 'picked_up', 'on_the_way', 'arrived'].includes(o.status)).length;
    // السلة في نص شريط العميل في كل الأشكال (المالك: السلة مش اختيارية في تطبيق توصيل)
    const cartCount = cart.reduce((s2, l) => s2 + l.qty, 0);
    tabs = isGuestId(me.id) ? [
      { key: 'home', label: 'الرئيسية', icon: 'home', render: () => <HomeScreen navigation={navigation} /> },
      { key: 'orders', label: 'طلباتي', icon: 'receipt', render: () => <GuestAccountScreen navigation={navigation} title="طلباتي" /> },
      { key: 'cart', label: 'السلة', icon: 'cart', badge: cartCount, render: () => <GuestAccountScreen navigation={navigation} title="السلة" /> },
      { key: 'support', label: 'الدعم', icon: 'headset', render: () => <GuestAccountScreen navigation={navigation} title="الدعم" /> },
      { key: 'profile', label: 'حسابي', icon: 'person', render: () => <GuestAccountScreen navigation={navigation} /> },
    ] : [
      { key: 'home', label: 'الرئيسية', icon: 'home', render: () => <HomeScreen navigation={navigation} /> },
      { key: 'orders', label: 'طلباتي', icon: 'receipt', badge: active, render: () => <CustomerOrdersScreen navigation={navigation} /> },
      { key: 'cart', label: 'السلة', icon: 'cart', badge: cartCount, render: () => <CartScreen navigation={navigation} /> },
      { key: 'support', label: 'الدعم', icon: 'headset', badge: supUnread, render: () => <SupportScreen navigation={{ canGoBack: () => false }} /> },
      { key: 'profile', label: 'حسابي', icon: 'person', render: () => <ProfileScreen navigation={navigation} /> },
    ];
    // the owner's home themes carry a five-item bar with the cart in the middle, exactly as he approved the design
    if (isGuestId(me.id) && isHomeTheme(previewTheme() || (db.settings as any).homeTheme)) {
      tabs = [
        { key: 'home', label: 'الرئيسية', icon: 'home', render: () => <HomeScreen navigation={navigation} /> },
        { key: 'orders', label: 'طلباتي', icon: 'receipt', render: () => <GuestAccountScreen navigation={navigation} title="طلباتي" /> },
        { key: 'cart', label: 'السلة', icon: 'cart', render: () => <GuestAccountScreen navigation={navigation} title="السلة" /> },
        { key: 'favorites', label: 'المفضلة', icon: 'heart', render: () => <GuestAccountScreen navigation={navigation} title="المفضلة" /> },
        { key: 'profile', label: 'حسابي', icon: 'person', render: () => <GuestAccountScreen navigation={navigation} /> },
      ];
    }
    if (isHomeTheme(previewTheme() || (db.settings as any).homeTheme)) {
      const cc = cart.reduce((s2, l) => s2 + l.qty, 0);
      tabs = [
        { key: 'home', label: 'الرئيسية', icon: 'home', render: () => <HomeScreen navigation={navigation} /> },
        { key: 'orders', label: 'طلباتي', icon: 'receipt', badge: active, render: () => <CustomerOrdersScreen navigation={navigation} /> },
        { key: 'cart', label: 'السلة', icon: 'cart', badge: cc, render: () => <CartScreen navigation={navigation} /> },
        { key: 'favorites', label: 'المفضلة', icon: 'heart', render: () => <View style={{ flex: 1 }}><FavoritesRow /></View> },
        { key: 'profile', label: 'حسابي', icon: 'person', render: () => <ProfileScreen navigation={navigation} /> },
      ];
    }
  } else if (me.role === 'provider') {
    // a lab shares its clinic owner: the provider tabs always describe the clinic, not its lab
    const prov = db.providers.find((p) => p.ownerId === me.id && !p.parentId) || db.providers.find((p) => p.ownerId === me.id);
    if (!prov) {
      tabs = [{ key: 'state', label: 'متجري', icon: 'storefront', render: () => <ShopStateScreen me={me} db={db} /> }];
    } else {
    const pending = prov ? (isBooking(prov.type) ? db.appointments.filter((a) => a.providerId === prov.id && (a.lab ? a.lab.stage === 'new' || a.lab.stage === 'confirmed' : a.status === 'pending')).length : db.orders.filter((o) => o.providerId === prov.id && ['pending', 'accepted'].includes(o.status)).length) : 0;
    const clinic = isBooking(prov?.type);
    const noCatalog = (isRequestOnly(prov?.type) && prov?.orderMode !== 'cart') || isLab(prov?.type); // these have no menu: written requests only / a medical lab
    // the owner's «opsNew» switch gives the shop the approved mockup bar: الرئيسية / الطلبات / المبيعات / الحساب,
    // and keeps the daily tools (products, invoices, support, shop settings) one tap away from the home screen.
    tabs = opsNewOn(db.settings.features) ? [
      { key: 'home', label: 'الرئيسية', icon: 'home', render: (go) => <OpsProviderHome navigation={navigation} go={go} /> },
      { key: 'orders', label: clinic ? 'الحجوزات' : 'الطلبات', icon: clinic ? 'calendar' : 'receipt', badge: pending, render: (go) => <OpsProviderOrders navigation={navigation} go={go} /> },
      { key: 'sales', label: 'المبيعات', icon: 'wallet', render: () => <OpsEarnings role="provider" /> },
      { key: 'profile', label: 'الحساب', icon: 'person', render: (go) => <OpsProviderAccount navigation={navigation} go={go} /> },
      { key: 'catalog', hidden: true, label: clinic ? 'الأطباء' : 'المنتجات', icon: 'pricetags', render: () => <ProviderCatalogScreen /> },
      { key: 'invoices', hidden: true, label: 'الفواتير', icon: 'document-text', render: () => <ProviderInvoicesScreen navigation={navigation} /> },
      { key: 'support', hidden: true, label: 'الدعم', icon: 'headset', render: () => <SupportScreen navigation={{ canGoBack: () => false }} /> },
      { key: 'settings', hidden: true, label: 'إعدادات المحل', icon: 'settings', render: () => <ProviderProfileScreen navigation={navigation} /> },
    ] : [
      { key: 'orders', label: clinic ? 'الحجوزات' : 'الطلبات', icon: clinic ? 'calendar' : 'receipt', badge: pending, render: () => <ProviderOrdersScreen navigation={navigation} /> },
      ...(noCatalog ? [] : [{ key: 'catalog', label: clinic ? 'الأطباء' : 'المنتجات', icon: clinic ? 'people' : 'pricetags', render: () => <ProviderCatalogScreen /> }]),
      { key: 'invoices', label: 'الفواتير', icon: 'document-text', render: () => <ProviderInvoicesScreen navigation={navigation} /> },
      { key: 'support', label: 'الدعم', icon: 'headset', badge: supUnread, render: () => <SupportScreen navigation={{ canGoBack: () => false }} /> },
      { key: 'profile', label: 'حسابي', icon: 'person', render: () => <ProviderProfileScreen navigation={navigation} /> },
    ];
    }
  } else if (me.role === 'courier') {
    if (me.status && me.status !== 'active') {
      tabs = [{ key: 'state', label: 'حسابي', icon: 'person', render: () => <CourierStateScreen me={me} /> }];
    } else {
    const offers = me.available ? db.orders.filter((o) => !o.courierId && ['pending', 'accepted', 'ready'].includes(o.status)).length : 0;
    // the owner's «opsNew» switch changes the courier bar to the approved mockup: الرئيسية / الطلبات / الأرباح / الحساب
    tabs = opsNewOn(db.settings.features) ? [
      { key: 'work', label: 'الرئيسية', icon: 'home', render: (go) => <CourierWorkScreen navigation={navigation} go={go} /> },
      { key: 'orders', label: 'الطلبات', icon: 'receipt', badge: offers, render: (go) => <CourierOrdersScreen navigation={navigation} go={go} /> },
      { key: 'earnings', label: 'الأرباح', icon: 'wallet', render: () => <OpsEarnings role="courier" /> },
      { key: 'profile', label: 'الحساب', icon: 'person', render: (go) => <OpsAccount navigation={navigation} go={go} /> },
    ] : [
      { key: 'work', label: 'العمل', icon: 'bicycle', render: (go) => <CourierWorkScreen navigation={navigation} go={go} /> },
      { key: 'orders', label: 'الطلبات', icon: 'receipt', badge: offers, render: (go) => <CourierOrdersScreen navigation={navigation} go={go} /> },
      { key: 'support', label: 'الدعم', icon: 'headset', badge: supUnread, render: () => <SupportScreen navigation={{ canGoBack: () => false }} /> },
      { key: 'profile', label: 'حسابي', icon: 'person', render: () => <CourierProfileScreen navigation={navigation} /> },
    ];
    }
  } else if (me.role === 'supervisor') {
    const fresh = db.orders.filter((o) => inStaffQueue(o)).length;
    tabs = [
      { key: 'orders', label: 'الطلبات', icon: 'receipt', badge: fresh, render: () => <SupervisorOrdersScreen navigation={navigation} /> },
      ...(db.settings.map?.enabled !== false ? [{ key: 'map', label: 'الخريطة', icon: 'map', render: () => <CouriersMapScreen navigation={navigation} /> }] : []),
      { key: 'support', label: 'الدعم', icon: 'headset', badge: supUnread, render: () => (me.supportChat ? <SupportInbox /> : <SupportScreen navigation={{ canGoBack: () => false }} />) },
      { key: 'profile', label: 'حسابي', icon: 'person', render: () => <ProfileScreen navigation={navigation} /> },
    ];
  } else {
    const pend = db.providers.filter((p) => p.status === 'pending').length;
    const pendC = db.users.filter((u) => u.role === 'courier' && u.status === 'pending').length;
    const mp = me.manager ? me.mgrPerms || [] : null; // a manager sees only the tabs his permissions open
    const has = (k: string) => !mp || mp.includes(k);
    tabs = [
      { key: 'dash', label: 'الرئيسية', icon: 'stats-chart', render: (go) => <AdminDashboardScreen navigation={navigation} go={go} /> },
      ...(has('orders') ? [{ key: 'orders', label: 'الطلبات', icon: 'receipt', render: () => <AdminOrdersScreen navigation={navigation} /> }] : []),
      ...(has('finance_view') || has('finance_edit') ? [{ key: 'finance', label: 'المالية', icon: 'cash', render: () => <AdminFinanceScreen /> }] : []),
      ...(has('providers') ? [{ key: 'providers', label: 'الخدمات', icon: 'storefront', badge: pend, render: () => <AdminProvidersScreen navigation={navigation} /> }] : []),
      ...(has('couriers') ? [{ key: 'couriers', label: 'المناديب', icon: 'bicycle', badge: pendC, render: () => <AdminCouriersScreen navigation={navigation} /> }] : []),
      mp
        ? { key: 'profile', label: 'حسابي', icon: 'person', render: () => <ProfileScreen navigation={navigation} /> }
        : { key: 'settings', label: 'الإعدادات', icon: 'settings', render: () => <AdminSettingsScreen navigation={navigation} /> },
      // a manager the owner gave any of the six settings keys opens the settings tab as well (his own account tab stays, so he can still sign out)
      ...(mp && mp.some((k) => k.indexOf('settings_') === 0) ? [{ key: 'settings', label: 'الإعدادات', icon: 'settings', render: () => <AdminSettingsScreen navigation={navigation} /> }] : []),
    ];
  }
  return <TabHost tabs={tabs} center={me.role === 'customer' ? 'cart' : undefined} />;
}

function Root() {
  const { db, ready } = useStore();
  const me = useMe();

  // Web: every screen gets an address after the hash (#/shop/37). A shared link opens that screen, and the browser's
  // back button — like the phone's — walks back through the app instead of leaving it.
  const routeApplied = React.useRef(false);
  const pendingLink = React.useRef('');
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    pendingLink.current = takePendingLink();
    let tries = 0;
    // the app draws its own first screen (and a guest may be signed in) after the link is read: keep asking until the
    // screen in the link is the one on top, then stop
    const tick = () => {
      tries += 1;
      if (!navigationRef.isReady()) { if (tries < 60) setTimeout(tick, 250); return; }
      const pend = pendingLink.current;
      if (pend) {
        const m = matchPath(pend);
        if (!m) pendingLink.current = '';
        else {
          const cur = navigationRef.getCurrentRoute();
          if (cur && cur.name === m.name) pendingLink.current = '';
          else { try { (navigationRef as any).navigate(m.name, m.params); } catch { /* not yet */ } }
        }
      }
      routeApplied.current = true;
      if (pendingLink.current && tries < 40) setTimeout(tick, 400);
    };
    tick();
    const onPop = () => {
      const m = matchPath(currentPath());
      if (!m) return;
      const cur = navigationRef.getCurrentRoute();
      if (cur && cur.name === m.name) return;
      try { (navigationRef as any).navigate(m.name, m.params); } catch { /* ignore */ }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('hashchange', onPop);
    return () => { window.removeEventListener('popstate', onPop); window.removeEventListener('hashchange', onPop); };
  }, []);
  // an address that follows the screens the user opens: going back in the browser returns to the one before
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const update = () => {
      const r0 = navigationRef.getCurrentRoute();
      if (pendingLink.current) return; // the link is still owed its screen: the boot loop owns that
      if (!routeApplied.current) return; // the first address comes from the link, not from the first screen
      const r = navigationRef.getCurrentRoute();
      if (!r) return;
      const path = pathFor(r.name, r.params as any);
      if (path === null) return;
      const want = '#' + (path ? '/' + path : '/');
      if (window.location.hash === want) return;
      try { window.history.pushState(null, '', want); } catch { /* ignore */ }
    };
    update();
    return navigationRef.addListener('state', update);
  }, []);
  const gate = useAppGate(me?.role ?? null); // manual stop or opening hours; the owner is never blocked
  const isAdmin = me?.role === 'admin';
  // guest browsing (the owner's switch): with no account the app opens as a visitor; switched off while a visitor is inside, he goes back to the welcome page
  const guestOn = true; // LOCAL TEST ONLY
  useEffect(() => {
    if (!ready) return;
    if (!me && guestOn && !gate.blocked) enterGuest();
    else if (me && isGuestId(me.id) && !guestOn) exitGuest();
  }, [ready, me?.id, guestOn, gate.blocked]);

  let screens: React.ReactNode;
  if (gate.blocked) {
    screens = (
      <>
        <Stack.Screen name="Maintenance">{(p) => <MaintenanceScreen {...p} canLogin />}</Stack.Screen>
        {!me && <Stack.Screen name="Login" component={LoginScreen} />}
      </>
    );
  } else if (!me && guestOn) {
    // the visitor is being let in a moment from now: show nothing instead of flashing the welcome page (and loading its big picture)
    screens = (
      <>
        <Stack.Screen name="Entering" component={EnteringScreen} />
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
      </>
    );
  } else if (!me) {
    screens = (
      <>
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
      </>
    );
  } else if (me.status !== 'active') {
    screens = <Stack.Screen name="Pending" component={PendingScreen} />;
  } else {
    screens = (
      <>
        <Stack.Screen name="Main" component={Main} />
        {isGuestId(me.id) && <Stack.Screen name="Login" component={LoginScreen} />}
        {isGuestId(me.id) && <Stack.Screen name="Register" component={RegisterScreen} />}
        <Stack.Screen name="Category" component={CategoryScreen} />
        <Stack.Screen name="Categories" component={CategoriesScreen} />
        <Stack.Screen name="AllProviders" component={AllProvidersScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="GroupCart" component={isGuestId(me.id) ? GuestBlockScreen : GroupCartScreen} />
        <Stack.Screen name="Market" component={isGuestId(me.id) ? GuestBlockScreen : MarketScreen} />
        <Stack.Screen name="RideHome" component={isGuestId(me.id) ? GuestBlockScreen : RideHomeScreen} />
        <Stack.Screen name="Captain" component={CaptainScreen} />
        <Stack.Screen name="Trips" component={isGuestId(me.id) ? GuestBlockScreen : TripsScreen} />
        <Stack.Screen name="CaptainTrips" component={CaptainTripsScreen} />
        <Stack.Screen name="CourierAccounts" component={CourierAccountsScreen} />
        <Stack.Screen name="AdminMarket" component={AdminMarketScreen} />
        <Stack.Screen name="AdminRides" component={AdminRidesScreen} />
        <Stack.Screen name="AdminRideDetail" component={AdminRideDetailScreen} />
        <Stack.Screen name="AdminCaptain" component={AdminCaptainScreen} />
        <Stack.Screen name="AdminGates" component={AdminGatesScreen} />
        <Stack.Screen name="BillingHome" component={BillingHomeScreen} />
        <Stack.Screen name="InvoiceForm" component={InvoiceFormScreen} />
        <Stack.Screen name="InvoiceDetail" component={InvoiceDetailScreen} />
        <Stack.Screen name="InvoiceDesign" component={InvoiceDesignScreen} />
        <Stack.Screen name="Dispatch" component={DispatchScreen} />
        <Stack.Screen name="AdminHomeLayout" component={HomeEditScreen} />
        <Stack.Screen name="AdminBroadcast" component={AdminBroadcastScreen} />
        <Stack.Screen name="AdminSupportBroadcast" component={AdminSupportBroadcastScreen} />
        <Stack.Screen name="Provider" component={ProviderScreen} />
        <Stack.Screen name="Cart" component={CartScreen} />
        <Stack.Screen name="OrderForCustomer">{(p: any) => <HomeScreen {...p} />}</Stack.Screen>
        <Stack.Screen name="CustomOrder" component={isGuestId(me.id) ? GuestBlockScreen : CustomOrderScreen} />
        <Stack.Screen name="RequestOrder" component={isGuestId(me.id) ? GuestBlockScreen : RequestOrderScreen} />
        <Stack.Screen name="LabRequest" component={isGuestId(me.id) ? GuestBlockScreen : LabRequestScreen} />
        <Stack.Screen name="Booking" component={isGuestId(me.id) ? GuestBlockScreen : BookingScreen} />
        <Stack.Screen name="OrderDetail" component={OrderDetailScreen} />
        <Stack.Screen name="ApptDetail" component={ApptDetailScreen} />
        <Stack.Screen name="Invoice" component={InvoiceScreen} />
        <Stack.Screen name="Chat" component={ChatScreen} />
        <Stack.Screen name="AdminDetail" component={AdminDetailScreen} />
        <Stack.Screen name="AdminCustomers" component={AdminCustomersScreen} />
        <Stack.Screen name="AdminCustomer" component={AdminCustomerScreen} />
        <Stack.Screen name="AdminSupervisors" component={AdminSupervisorsScreen} />
        <Stack.Screen name="AdminManagers" component={AdminManagersScreen} />
        <Stack.Screen name="AdminSupport" component={AdminSupportScreen} />
        <Stack.Screen name="CouriersMap" component={CouriersMapScreen} />
        <Stack.Screen name="AdminOffers" component={AdminOffersScreen} />
        <Stack.Screen name="AdminCoupons" component={AdminCouponsScreen} />
        <Stack.Screen name="AdminFeatures" component={AdminFeaturesScreen} />
        <Stack.Screen name="Premium" component={PremiumScreen} />
        <Stack.Screen name="AdminLog" component={AdminLogScreen} />
        <Stack.Screen name="AdminErrors" component={AdminErrorsScreen} />
        <Stack.Screen name="AdminTripsLimit" component={AdminTripsLimitScreen} />
        <Stack.Screen name="AdminCourierVehicles" component={AdminCourierVehiclesScreen} />
        <Stack.Screen name="AdminRatings" component={AdminRatingsScreen} />
      </>
    );
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      direction="rtl"
      onReady={() => setRouteName((navigationRef as any).getCurrentRoute?.()?.name || '')}
      onStateChange={() => setRouteName((navigationRef as any).getCurrentRoute?.()?.name || '')}
    >
      <Stack.Navigator key={`${me?.id || 'guest'}-${!gate.blocked}-${me?.status}-${db.settings.theme || 'default'}`} screenOptions={{ headerShown: false, animation: 'slide_from_left', contentStyle: { backgroundColor: C.bg } }}>
        {screens}
      </Stack.Navigator>
      <RxAutoOpen />
      <BellRinger />
      {!!me && isGuestId(me.id) && <GuestLoginSheet />}
    </NavigationContainer>
  );
}

// never a dead end: it keeps trying to let the visitor in, and if nothing happens within 3 seconds it shows the welcome page
function EnteringScreen({ navigation }: any) {
  useEffect(() => {
    enterGuest();
    const a = setInterval(() => enterGuest(), 700);
    const b = setTimeout(() => { try { navigation.replace('Welcome'); } catch { /* ignore */ } }, 3000);
    return () => { clearInterval(a); clearTimeout(b); };
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.dark, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
      <Logo width={240} />
      <ActivityIndicator color={C.gold} />
    </View>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    ...Ionicons.font,
    Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold,
  });
  // on the web the fonts are big downloads: after a second show the app with the phone's own font, and the real one swaps in when it arrives
  const [fontWait, setFontWait] = useState(false);
  useEffect(() => { if (Platform.OS !== 'web') return; const t = setTimeout(() => setFontWait(true), 1000); return () => clearTimeout(t); }, []);
  const { ready, db: appDb } = useStore();
  const meShell = useMe();
  const opsStaff = !!appDb && opsNewOn(appDb.settings.features) && !!meShell && (meShell.role === 'courier' || meShell.role === 'provider');
  const wide = useWide();
  setScaleConfig(appDb.settings.ui?.phone, appDb.settings.ui?.desktop); // the owner's size choice
  setUiScale(wide); // text/icons/buttons a little smaller (see lib/scale.ts)
  const navState = useNav();
  const side = wide && !!navState; // computer view with a signed-in user: side menu + wider content

  useEffect(() => {
    initStore();
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.setAttribute('dir', 'rtl');
      document.documentElement.setAttribute('lang', 'ar');
      document.title = 'أطلب أبيس';
      document.body.style.backgroundColor = C.dark;
    }
  }, []);

  // web: the logo screen that index.html shows from the first moment goes away once the app has its own first screen
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const el = document.getElementById('boot');
    if (!el) return;
    el.style.opacity = '0';
    const t = setTimeout(() => el.remove(), 300);
    return () => clearTimeout(t);
  }, []);

  if (!(fontsLoaded || fontWait) || !ready) {
    return (
      <View style={{ flex: 1, backgroundColor: C.dark, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
        <Logo width={240} />
        <ActivityIndicator color={C.gold} />
      </View>
    );
  }

  if ((globalThis as any).__LOGIN) {
    const { LoginScreen } = require('./screens/auth');
    const nav = { canGoBack: () => true, goBack: () => {}, navigate: () => {}, addListener: () => () => {} };
    return <SafeAreaProvider><LoginScreen navigation={nav} /></SafeAreaProvider>;
  }
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1, flexDirection: 'row', backgroundColor: C.dark, direction: 'rtl' }}>
        {wide && <SideNav />}
        <View style={{ flex: 1, backgroundColor: side ? C.bg : C.dark }}>
        <View style={{ flex: 1, width: '100%', maxWidth: side ? 940 : 520, alignSelf: 'center', backgroundColor: C.bg, overflow: 'hidden' }}>
          <ErrorBoundary>{!(appDb && opsNewOn(appDb.settings.features)) && <SoundGate />}</ErrorBoundary>
          <ErrorBoundary><BroadcastInbox /></ErrorBoundary>
          <ErrorBoundary><LocationGate /></ErrorBoundary>
          <ErrorBoundary><SyncBanner /></ErrorBoundary>
          <ErrorBoundary><UpdateBanner /></ErrorBoundary>
          <ErrorBoundary><InstallBanner /></ErrorBoundary>
          <ErrorBoundary><OrderAlarmBar /></ErrorBoundary>
          <View style={{ flex: 1 }}><ErrorBoundary><Root key={wide ? 'wide' : 'narrow'} /></ErrorBoundary></View>
          {/* the customer's character: one floating layer above the navigator, so it stays with him on every screen.
              the courier and the shop on the «opsNew» screens get no character at all: she only belongs on the customer home */}
          {!wide && !opsStaff && <ErrorBoundary><MascotGuide /></ErrorBoundary>}
          {!opsStaff && <ErrorBoundary><MascotOverlay /></ErrorBoundary>}
          <Overlays />
        </View>
        </View>
      </View>
    </SafeAreaProvider>
  );
}
