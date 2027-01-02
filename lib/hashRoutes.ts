/**
 * Web addresses for the app's screens, written by hand so nothing depends on how the navigation library treats the URL.
 * The address sits after the hash (#/shop/37): it works on any web server with no rules, the browser's back button
 * steps back through the app, and the phone's back button does the same. Native builds ignore all of this.
 */

export type RouteDef = { name: string; path: string };

/** The screens that get an address. Anything else keeps working exactly as before, just without its own link. */
export const ROUTES: RouteDef[] = [
  { name: 'Main', path: '' },
  { name: 'Provider', path: 'shop/:id' },
  { name: 'Category', path: 'c/:type' },
  { name: 'Categories', path: 'categories' },
  { name: 'AllProviders', path: 'stores' },
  { name: 'Notifications', path: 'notifications' },
  { name: 'Cart', path: 'cart' },
  { name: 'GroupCart', path: 'group/:id' },
  { name: 'Market', path: 'market' },
  { name: 'RideHome', path: 'ride' },
  { name: 'Trips', path: 'trips' },
  { name: 'CustomOrder', path: 'custom' },
  { name: 'RequestOrder', path: 'request' },
  { name: 'LabRequest', path: 'lab' },
  { name: 'OrderDetail', path: 'order/:id' },
  { name: 'ApptDetail', path: 'appt/:id' },
  { name: 'Chat', path: 'chat/:id' },
  { name: 'Support', path: 'support' },
  { name: 'Login', path: 'login' },
  { name: 'Register', path: 'register' },
];

const seg = (s: string) => encodeURIComponent(String(s));
const unseg = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

/** the address of a screen, or '' when this screen has none */
export function pathFor(name?: string, params?: Record<string, any>): string | null {
  if (!name) return null;
  const def = ROUTES.find((r) => r.name === name);
  if (!def) return null;
  const parts = def.path.split('/').filter(Boolean).map((p) => {
    if (p.startsWith(':')) {
      const v = params ? params[p.slice(1)] : undefined;
      return v === undefined || v === null ? '' : seg(v);
    }
    return p;
  });
  return parts.filter((p) => p !== '').join('/');
}

/** the screen an address points at, or null when it points nowhere we know */
export function matchPath(path: string): { name: string; params: Record<string, any> } | null {
  const clean = String(path || '').replace(/^#?\/?/, '').replace(/\/+$/, '');
  const bits = clean ? clean.split('/') : [];
  for (const r of ROUTES) {
    const want = r.path.split('/').filter(Boolean);
    if (want.length !== bits.length) continue;
    const params: Record<string, any> = {};
    let ok = true;
    for (let i = 0; i < want.length; i++) {
      if (want[i].startsWith(':')) params[want[i].slice(1)] = unseg(bits[i]);
      else if (want[i] !== bits[i]) { ok = false; break; }
    }
    if (ok) return { name: r.name, params };
  }
  return null;
}

/** the address currently in the browser, without the # */
export function currentPath(): string {
  try {
    if (typeof window === 'undefined') return '';
    return String(window.location.hash || '').replace(/^#\/?/, '');
  } catch { return ''; }
}

/** put an address in the browser without adding a history entry (used when a screen is reached by tapping) */
export function replacePath(path: string) {
  try {
    if (typeof window === 'undefined') return;
    const want = '#' + (path ? '/' + path : '/');
    if (window.location.hash === want) return;
    window.history.replaceState(null, '', want);
  } catch { /* the address bar is not ours to touch here */ }
}

/** the address the page was opened with, saved by a tiny script before the app started (the app clears the # as it boots) */
const PENDING_KEY = 'abis_deeplink';
export function takePendingLink(): string {
  try {
    if (typeof window === 'undefined') return '';
    const v = window.sessionStorage.getItem(PENDING_KEY) || '';
    window.sessionStorage.removeItem(PENDING_KEY);
    return v;
  } catch { return ''; }
}
