import './lib/polyfills';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerRootComponent } from 'expo';

/* Startup order, and a record of a launch that never finished.
 *
 * 1. On the phone the app module is loaded after the first storage round-trip instead of while the
 *    bundle is still being evaluated. That is the order that was verified to open: the build that
 *    loaded the app during bundle evaluation closed right after the splash and reported nothing
 *    anywhere, so nothing could catch it. The web keeps the old order (it never had this problem).
 * 2. A launch that dies before the app is up leaves one line on the phone; the next launch sends it
 *    to the panel (owner > أخطاء التطبيق) and clears it. A healthy launch clears it by itself and
 *    sends nothing, so this stays silent unless a startup really fails.
 */

const KEY = 'boot_watch_v1';
const API = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
const lines: string[] = [];
let writing: Promise<any> = Promise.resolve();

function mark(text: string) {
  lines.push(new Date().toISOString().slice(11, 19) + ' ' + text);
  const body = lines.join('\n');
  writing = writing.then(() => AsyncStorage.setItem(KEY, body)).catch(() => {});
}

async function reportPrevious(prev: string | null) {
  if (!prev || !API) return;
  try {
    await fetch(API + '/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'STARTUP DID NOT FINISH: ' + prev.replace(/\n/g, ' | ').slice(0, 900),
        where: 'startup',
        stack: prev.slice(0, 1800),
        platform: Platform.OS,
        version: '1.3.1',
      }),
    });
  } catch {}
}

function boot() {
  mark('A index running');
  try {
    const EU = (globalThis as any).ErrorUtils;
    if (EU && EU.setGlobalHandler) {
      const before = EU.getGlobalHandler ? EU.getGlobalHandler() : null;
      EU.setGlobalHandler((e: any, fatal?: boolean) => {
        mark('E uncaught' + (fatal ? ' FATAL' : '') + ': ' + String((e && (e.message || e)) || e) + ' @ ' + String((e && e.stack) || '').slice(0, 600));
        if (before) { try { before(e, fatal); } catch {} }
      });
    }
  } catch {}
  mark('B handler installed');
  try {
    registerRootComponent(require('./App').default);
    mark('C root registered');
  } catch (e: any) {
    mark('F threw: ' + String((e && (e.message || e)) || e) + ' @ ' + String((e && e.stack) || '').slice(0, 600));
    throw e;
  }
  setTimeout(() => mark('H alive 3s'), 3000);
  // the app is up: nothing left to report next time
  setTimeout(() => { writing = writing.then(() => AsyncStorage.removeItem(KEY)).catch(() => {}); }, 10000);
}

if (Platform.OS === 'web') {
  registerRootComponent(require('./App').default);
} else {
  (async () => {
    let prev: string | null = null;
    try { prev = await AsyncStorage.getItem(KEY); } catch {}
    if (prev) { await reportPrevious(prev); try { await AsyncStorage.removeItem(KEY); } catch {} }
    boot();
  })();
}
