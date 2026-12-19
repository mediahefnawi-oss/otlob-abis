import './lib/polyfills';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerRootComponent } from 'expo';

/* Startup order, and a record of a launch that never finished.
 *
 * On the phone the app is registered after the first storage round-trip instead of while the bundle is
 * still being evaluated. That is the order that was verified to open on the device: the build that
 * registered it during bundle evaluation closed right after the splash, and nothing could catch it or
 * report it. The web keeps the old order, exactly as it is today.
 *
 * A launch that dies before the app is up leaves one marker on the phone; the next launch sends it to
 * the panel (owner > أخطاء التطبيق) and clears it. A healthy launch clears it by itself, so this stays
 * silent unless a startup really fails.
 */

const KEY = 'boot_watch_v2';
const API = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');

async function reportPrevious(prev: string | null) {
  if (!prev || !API) return;
  try {
    await fetch(API + '/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'STARTUP DID NOT FINISH: ' + prev.slice(0, 900),
        where: 'startup',
        stack: prev.slice(0, 1800),
        platform: 'android',
        version: '1.3.1',
      }),
    });
  } catch {}
}

if (typeof document !== 'undefined') {
  // web: unchanged
  registerRootComponent(require('./App').default);
} else {
  (async () => {
    let prev: string | null = null;
    try { prev = await AsyncStorage.getItem(KEY); } catch {}
    if (prev) { await reportPrevious(prev); try { await AsyncStorage.removeItem(KEY); } catch {} }
    try { await AsyncStorage.setItem(KEY, new Date().toISOString() + ' launch started, app not registered yet'); } catch {}
    registerRootComponent(require('./App').default);
    // the app is up: nothing left to report next time
    setTimeout(() => { AsyncStorage.removeItem(KEY).catch(() => {}); }, 12000);
  })();
}
