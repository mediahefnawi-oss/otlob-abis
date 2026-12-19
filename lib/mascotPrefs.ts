import { storage } from './storage';

/**
 * The character's display settings live on the device. They are a personal view preference — where she stands, how
 * big she is, whether she moves at night, snow or not — so they must work the moment the build installs, with no
 * server deploy behind them. The server keeps its own copy for the website later; the device wins while it has one.
 */
export type MascotPrefs = {
  enabled?: boolean;
  placement?: 'header' | 'edge' | 'row' | 'dock';
  frame?: 'none' | 'disc' | 'ring';
  size?: number;
  moves?: boolean;
  night?: boolean;
  snow?: 'off' | 'light' | 'medium' | 'heavy';
  mode?: 'dock' | 'band' | 'float';
  place?: 'home' | 'all';
  greeting?: string;
  lines?: string[];
  speed?: 'slow' | 'normal' | 'fast';
  drag?: boolean;      // can she be dragged with the finger
  stay?: boolean;      // does she wait where he let go before going back
  staySec?: number;    // how many seconds she waits there
};

const KEY = 'otlob_mascot_prefs_v1';

let cache: MascotPrefs | null = null;
let loading: Promise<void> | null = null;
const subs = new Set<() => void>();

function notify() {
  subs.forEach((f) => { try { f(); } catch { /* a screen went away */ } });
}

/** what is saved on this device; empty until the first save */
export function mascotPrefs(): MascotPrefs {
  return cache || {};
}

/** read the device copy once, at first use; every screen that asks re-renders when it arrives */
export function ensureMascotPrefs(): Promise<void> {
  if (cache) return Promise.resolve();
  if (loading) return loading;
  loading = storage.getItem(KEY)
    .then((raw) => { try { cache = raw ? JSON.parse(raw) : {}; } catch { cache = {}; } notify(); })
    .catch(() => { cache = {}; });
  return loading;
}

/** save on the device and tell every open screen at once: no server round trip, no dead switch */
export async function saveMascotPrefs(patch: MascotPrefs): Promise<void> {
  cache = { ...(cache || {}), ...patch };
  notify();
  try { await storage.setItem(KEY, JSON.stringify(cache)); } catch { /* the next save tries again */ }
}

export function subscribeMascotPrefs(cb: () => void) {
  subs.add(cb);
  return () => { subs.delete(cb); };
}
