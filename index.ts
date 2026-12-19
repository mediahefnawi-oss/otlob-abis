import './lib/polyfills';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerRootComponent } from 'expo';

/* DIAGNOSTIC ONLY (branch diag/boot): record how far the app got before it died, and send the
   record to the panel (app errors) on the next start. Nothing else is changed. */

const KEY = 'boot_diag_v1';
const API = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');
const lines: string[] = [];
let writing: Promise<any> = Promise.resolve();

function mark(text: string) {
  lines.push(new Date().toISOString().slice(11, 19) + ' ' + text);
  const body = lines.join('\n');
  writing = writing.then(() => AsyncStorage.setItem(KEY, body)).catch(() => {});
}

async function flush(prev: string | null) {
  if (!prev || !API) return;
  try {
    await fetch(API + '/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'BOOT LOG: ' + prev.replace(/\n/g, ' | ').slice(0, 900),
        where: 'boot-diag',
        stack: prev.slice(0, 1800),
        platform: 'android',
        version: '1.3.1-diag',
      }),
    });
  } catch {}
}

(async () => {
  let prev: string | null = null;
  try { prev = await AsyncStorage.getItem(KEY); } catch {}
  if (prev) { await flush(prev); try { await AsyncStorage.removeItem(KEY); } catch {} }
  mark('A index.ts running');
  try {
    const EU = (globalThis as any).ErrorUtils;
    if (EU && EU.setGlobalHandler) {
      const before = EU.getGlobalHandler ? EU.getGlobalHandler() : null;
      EU.setGlobalHandler((e: any, fatal?: boolean) => {
        mark('E uncaught' + (fatal ? ' FATAL' : '') + ': ' + String((e && (e.message || e)) || e) + ' @ ' + String((e && e.stack) || '').slice(0, 600));
        if (before) { try { before(e, fatal); } catch {} }
      });
      mark('B global handler installed');
    }
  } catch (e: any) { mark('B handler failed: ' + String(e && e.message)); }
  let App: any = null;
  try {
    App = require('./App').default;
    mark('C App module evaluated');
  } catch (e: any) {
    mark('F App module threw: ' + String((e && (e.message || e)) || e) + ' @ ' + String((e && e.stack) || '').slice(0, 600));
    throw e;
  }
  try {
    registerRootComponent(App);
    mark('D root registered');
  } catch (e: any) {
    mark('G registerRootComponent threw: ' + String((e && (e.message || e)) || e));
    throw e;
  }
  setTimeout(() => mark('H alive at 2s'), 2000);
  setTimeout(() => mark('I alive at 6s'), 6000);
  setTimeout(() => mark('J alive at 15s'), 15000);
})();
