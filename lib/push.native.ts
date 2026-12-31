import { apiPushSubscribeDevice, apiPushUnsubscribe, hasApiToken } from './api';
import { quiet } from './report';
import { storage } from './storage';

/**
 * Android app: notifications through Firebase (works even when the app is closed).
 * Needs google-services.json at build time and FIREBASE_SERVICE_ACCOUNT on the server (see README_APK_AR.md).
 * The web build uses push.ts instead (Metro picks this file only for native builds).
 */
const KEY = 'otlob_abis_fcm_token_v1';
// set only when the person switches notifications off himself; until then they stay on and are re-enabled automatically
const OPTOUT = 'otlob_abis_push_optout_v1';
export type PushState = 'unsupported' | 'denied' | 'off' | 'on';
export const pushSupported = () => true;

function N(): any { return require('expo-notifications'); }

async function setup() {
  const n = N();
  n.setNotificationHandler({ handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
  try {
    await n.setNotificationChannelAsync('orders', { name: 'الطلبات', importance: n.AndroidImportance.MAX, vibrationPattern: [0, 400, 200, 400, 200, 400], sound: 'default', lockscreenVisibility: 1 });
  } catch {}
  // a long (about 25 s) ring for new orders while the app is in the background: a channel's sound can not be changed once made, so it is a new channel
  try {
    await n.setNotificationChannelAsync('orders2', { name: 'طلبات جديدة (رنة طويلة)', importance: n.AndroidImportance.MAX, vibrationPattern: [0, 600, 300, 600, 300, 600], sound: 'order_ring.wav', lockscreenVisibility: 1, bypassDnd: false });
  } catch {}
  wireTap(n);
  // one channel per role. The tone is the app's own order_ring.wav for every role (Ahmed's decision):
  // roles are told apart by the channel name, its importance and its vibration pattern, not by the sound.
  try { await n.setNotificationChannelAsync('owner', { name: 'طلبات المالك', importance: n.AndroidImportance.MAX, vibrationPattern: [200, 100, 200, 100, 400], sound: 'order_ring.wav', lockscreenVisibility: 1 }); } catch {}
  try { await n.setNotificationChannelAsync('provider', { name: 'طلبات المحل', importance: n.AndroidImportance.MAX, vibrationPattern: [0, 300, 150, 300, 150, 400], sound: 'order_ring.wav', lockscreenVisibility: 1 }); } catch {}
  try { await n.setNotificationChannelAsync('courier', { name: 'طلبات التوصيل', importance: n.AndroidImportance.MAX, vibrationPattern: [0, 700, 300, 700, 300, 700, 300, 700], sound: 'order_ring.wav', lockscreenVisibility: 1, bypassDnd: false }); } catch {}
  return n;
}

/** A tap on a notification opens its order (the payload's tag is order-<id>), once for the whole app. */
let tapWired = false;
function wireTap(n: any) {
  if (tapWired) return;
  tapWired = true;
  try {
    n.addNotificationResponseReceivedListener((res: any) => {
      const d = (res && res.notification && res.notification.request && res.notification.request.content && res.notification.request.content.data) || {};
      const tag = String(d.tag || '');
      const id = d.orderId || (tag.startsWith('order-') ? tag.slice(6) : '');
      if (!id) return;
      const { navigationRef } = require('./nav');
      if (navigationRef.isReady()) navigationRef.navigate('OrderDetail', { id: String(id) });
    });
  } catch { /* notifications unavailable: nothing to wire */ }
}

export async function pushState(): Promise<PushState> {
  try {
    const n = N();
    const p = await n.getPermissionsAsync();
    if (p.status === 'denied' && p.canAskAgain === false) return 'denied';
    return p.status === 'granted' && (await storage.getItem(KEY)) ? 'on' : 'off';
  } catch { return 'unsupported'; }
}

async function register(): Promise<string> {
  const n = await setup();
  // the phone's Firebase (FCM) token. Google's service is often not ready in the first seconds (or on a weak network): retry a few times before giving up
  let t: any, lastErr: any;
  for (const wait of [0, 1500, 4000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try { t = await n.getDevicePushTokenAsync(); lastErr = null; break; } catch (e) { lastErr = e; }
  }
  if (lastErr) throw lastErr;
  const token = String(t.data);
  await apiPushSubscribeDevice(token);
  await storage.setItem(KEY, token);
  return token;
}

export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  try {
    const n = await setup();
    let p = await n.getPermissionsAsync();
    if (p.status !== 'granted') p = await n.requestPermissionsAsync();
    if (p.status !== 'granted') return { ok: false, error: 'لم يتم السماح بالإشعارات. فعّلها من إعدادات الموبايل ← التطبيقات ← أطلب أبيس ← الإشعارات.' };
    await storage.removeItem(OPTOUT).catch(() => {});
    await register();
    return { ok: true };
  } catch (e: any) {
    const msg = String((e && e.message) || e || '');
    if (e && e.status === 401) return { ok: false, error: 'سجّل دخولك الأول وبعدين فعّل الإشعارات.' };
    if (e && e.status === 0 || /network|timeout|abort|SERVICE_NOT_AVAILABLE|TIMEOUT/i.test(msg)) return { ok: false, error: 'تعذر الاتصال بالإنترنت، حاول مرة أخرى بعد شوية.' };
    quiet('push-enable-tap')(e);   // the real reason reaches the owner's "أخطاء التطبيق" screen
    // the app keeps trying by itself every few seconds while the person is signed in, so this is not a dead end
    return { ok: false, error: 'لسه بنكمّل تفعيل الإشعارات، هتشتغل تلقائياً خلال لحظات.' };
  }
}

/** Silent: after a sign-in, attach this phone to the account that just signed in. */
export async function syncPushSubscription() {
  try {
    const n = N();
    const p = await n.getPermissionsAsync();
    if (p.status === 'granted' && !(await storage.getItem(OPTOUT))) await register();
  } catch (e) { quiet('push-sync')(e); }
}

const ASKED = 'otlob_abis_push_asked_v1';

/**
 * The system dialog, asked once, on the very first run of the app.
 * The permission belongs to the phone, not to an account, so this runs before anybody signs in: a shop that installs
 * the app and has not signed in yet is still asked, and cannot end up silent by accident.
 */
export async function ensureNotificationPermission(): Promise<PushState> {
  try {
    const n = await setup();
    let p = await n.getPermissionsAsync();
    if (p.status === 'granted') return 'on';
    if (p.canAskAgain === false) return 'denied';
    if (await storage.getItem(ASKED)) return 'off'; // asked in an earlier run: do not nag, the yellow bar does the rest
    await storage.setItem(ASKED, '1').catch(() => {});
    p = await n.requestPermissionsAsync();
    if (p.status === 'granted') return 'on';
    return p.canAskAgain === false ? 'denied' : 'off';
  } catch (e) { quiet('push-permission')(e); return 'off'; }
}

/**
 * Permission granted and an account signed in: this phone is on that account.
 * Called on start, right after a sign-in, and every time the app comes back to the foreground, so a phone whose
 * Firebase token changed (a reinstall, a restore, a Google Play services update) registers the new one by itself.
 */
export async function ensurePushRegistered(): Promise<PushState> {
  try {
    if (await storage.getItem(OPTOUT)) return 'off';
    const n = await setup();
    const p = await n.getPermissionsAsync();
    if (p.status !== 'granted') return p.canAskAgain === false ? 'denied' : 'off';
    if (!(await hasApiToken())) return 'off'; // nobody signed in yet: the phone waits, it does not fail
    await register();
    return 'on';
  } catch (e) { quiet('push-register')(e); return 'off'; }
}

/** Both steps, in order: kept for callers that only want "make this phone reachable". */
export async function autoEnablePush(): Promise<void> {
  await ensureNotificationPermission();
  await ensurePushRegistered();
}

/** Opens the phone's own settings page of this app (for a blocked notification permission). */
export async function openPushSettings() {
  try { await require('react-native').Linking.openSettings(); } catch {}
}

export async function disablePush() {
  try { await storage.setItem(OPTOUT, '1'); } catch {}
  await unsubscribeDevice();
}
async function unsubscribeDevice() {
  try {
    const token = await storage.getItem(KEY);
    if (token) await apiPushUnsubscribe(`fcm:${token}`).catch(() => {});
    await storage.removeItem(KEY);
  } catch {}
}

/** On sign-out: this phone must stop receiving the previous account's notifications. */
export async function forgetPushSubscription() {
  await unsubscribeDevice();
}
