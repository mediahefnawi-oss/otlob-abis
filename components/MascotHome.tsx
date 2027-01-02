import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useStore, useMe } from '../lib/store';
import { ensureMascotPrefs, mascotPrefs, subscribeMascotPrefs } from '../lib/mascotPrefs';
import { useActiveTab } from '../lib/wide';
import { navigationRef } from '../lib/nav';

/**
 * The character on the customer home, in the three places the owner picked:
 *   header = top-left of the green header, feet on the gold arc
 *   edge   = standing on the header's bottom edge beside the search, body over the green, feet on the pale band
 *   row    = beside the search field on the same row, the field shorter to make room for her
 * The tab-bar placement stays in MascotDock, untouched.
 * Her size, frame and on/off all come from the owner's settings, with the defaults he chose when nothing is saved yet.
 * She reacts to a tap, follows the finger sideways inside her own bounds, and springs back to her exact spot.
 */

const NATIVE = Platform.OS !== 'web';
const LOOP = require('../assets/mascot/loop.webp');
const GOLD = '#F1BD31';

export const MASCOT_LINES = [
  'عايز تاكل إيه النهاردة؟',
  'محتاج حاجة من السوق؟',
  'ابعت الروشتة وأنا أوصّلها',
  'تحب تحجز عند دكتور قريب؟',
];
// the lines the app shipped with before he asked for service wording: a saved copy of those is not a real choice
const LEGACY_LINES = ['اطلب من كرم الشام', 'اطلب من بافلو برجر', 'اطلب من بلبن'];
export const HOLD_LINE = 'براحة عليّ!';
export const BACK_LINE = 'تحت أمرك';
export const TAP_LINE = 'أيوه؟ — نسخة 4';

/** one listener: whoever shows the search field hears what she says and puts it there */
let sayListener: ((t: string) => void) | null = null;
export function onMascotSay(cb: (t: string) => void) {
  sayListener = cb;
  return () => { if (sayListener === cb) sayListener = null; };
}
function say(t: string) { try { sayListener?.(t); } catch { /* the screen is gone */ } }

export type Placement = 'header' | 'edge' | 'row' | 'dock';
export type Frame = 'none' | 'disc' | 'ring';

/** the owner's settings, already clamped: nothing here can look broken before the server is updated */
export function useMascotCfg() {
  const { db } = useStore();
  // the server is the shared truth: it is what the website and any other phone read. The phone's own copy only fills
  // the keys the server does not answer yet (before its update, or when the request failed), so nothing is ever blank.
  const [, bump] = useState(0);
  useEffect(() => { ensureMascotPrefs(); return subscribeMascotPrefs(() => bump((n) => n + 1)); }, []);
  const server: any = ((db.settings || {}).mascot || {}) as any;
  const m: any = { ...mascotPrefs() };
  Object.keys(server).forEach((k) => { if (server[k] !== undefined && server[k] !== null) m[k] = server[k]; });
  const placement: Placement = m.placement === 'edge' || m.placement === 'row' || m.placement === 'dock' ? m.placement : 'header';
  const n = Number(m.size);
  const size = Number.isFinite(n) && n > 0 ? Math.max(60, Math.min(104, Math.round(n))) : 72;
  const frame: Frame = m.frame === 'disc' || m.frame === 'ring' ? m.frame : 'none';
  const saved: string[] = Array.isArray(m.lines) && m.lines.length ? m.lines.filter((x: any) => typeof x === 'string' && x.trim()) : [];
  // the owner's own lines win. No lines at all, or the old restaurant names, means she speaks the service phrases:
  // she must never stand there with nothing to say.
  const legacy = saved.length > 0 && saved.join('|') === LEGACY_LINES.join('|');
  const lines: string[] = saved.length && !legacy ? saved : MASCOT_LINES;
  const secs = Number(m.staySec);
  return {
    m, placement, size, frame, enabled: m.enabled !== false, moves: m.moves !== false, lines,
    drag: m.drag !== false,                                   // his switch: can she be dragged at all
    stay: m.stay !== false,                                   // his switch: does she wait where he let go
    staySec: Number.isFinite(secs) ? Math.max(0, Math.min(15, Math.round(secs))) : 3,   // and for how long
  };
}

/** the frame the owner picked, drawn behind her. None of them adds a box she has to fit in. */
function FrameBox({ frame, w, h }: { frame: Frame; w: number; h: number }) {
  if (frame === 'none') return null;
  const d = Math.round(Math.min(w, h) * 1.06);
  return (
    <View pointerEvents="none" style={{
      position: 'absolute', left: (w - d) / 2, bottom: -2, width: d, height: d, borderRadius: d / 2,
      backgroundColor: frame === 'disc' ? 'rgba(246,245,239,0.94)' : 'rgba(0,0,0,0.10)',
      borderWidth: frame === 'ring' ? 2 : 0, borderColor: GOLD,
    }} />
  );
}

/** the shadow she stands on, so she is planted and not floating */
function Feet({ w }: { w: number }) {
  return <View pointerEvents="none" style={{ position: 'absolute', bottom: 1, left: w * 0.2, width: w * 0.6, height: 5, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.26)' }} />;
}

/**
 * The character herself: tap = a reaction, a clear sideways drag = she follows the finger inside the bounds handed in,
 * release = she springs back to her exact home spot. A vertical swipe that starts on her is left to the page.
 */
function Her({ size, frame, bounds, onSay, drag, stay, staySec }: {
  size: number; frame: Frame;
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  onSay: (t: string) => void;
  drag: boolean; stay: boolean; staySec: number;
}) {
  const w = Math.round(size * 0.72);
  const h = size;
  const dx = useRef(new Animated.Value(0)).current;
  const dy = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const [held, setHeld] = useState(false);
  const [mood, setMood] = useState<string | null>(null);   // the emotion on her face when he touches her
  const moved = useRef(false);
  const b = useRef(bounds); b.current = bounds;
  const moodTimer = useRef<any>(null);
  const stayTimer = useRef<any>(null);

  const face = (emoji: string, ms = 1200) => {
    setMood(emoji);
    if (moodTimer.current) clearTimeout(moodTimer.current);
    moodTimer.current = setTimeout(() => setMood(null), ms);
  };
  useEffect(() => () => {
    if (moodTimer.current) clearTimeout(moodTimer.current);
    if (stayTimer.current) clearTimeout(stayTimer.current);
  }, []);

  // she goes back to her own spot with the spring he approved, after standing where he left her for as long as he set
  const home = () => {
    Animated.parallel([
      Animated.spring(dx, { toValue: 0, friction: 6, tension: 90, useNativeDriver: NATIVE }),
      Animated.spring(dy, { toValue: 0, friction: 6, tension: 90, useNativeDriver: NATIVE }),
    ]).start();
  };
  const hop = () => {
    pop.setValue(0);
    Animated.sequence([
      Animated.timing(pop, { toValue: 1, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
      Animated.spring(pop, { toValue: 0, friction: 4, tension: 120, useNativeDriver: NATIVE }),
    ]).start();
  };

  // the tap rides on Pressable, the same primitive the tab bar already answers to on his phone: a plain touch never
  // depends on the responder negotiation that a drag needs
  const tap = () => {
    hop();
    face('❤️');
    onSay(TAP_LINE);
  };

  // the drag: the finger has to move before she leaves her spot, so a tap stays a tap and the page still scrolls
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
    // the tap is held by the Pressable underneath, so the drag has to claim the touch in the capture phase
    onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
    onPanResponderTerminationRequest: () => true,     // a vertical swipe that is really the page belongs to the page
    onPanResponderGrant: () => { moved.current = false; },
    onPanResponderMove: (_e, g) => {
      if (!drag) return;
      if (!moved.current) { moved.current = true; setHeld(true); onSay(HOLD_LINE); face('😮', 900); }
      const k = b.current;
      // she follows the finger freely, but never leaves the frame that holds her and never covers the arc's end
      dx.setValue(Math.max(k.minX, Math.min(k.maxX, g.dx)));
      dy.setValue(Math.max(k.minY, Math.min(k.maxY, g.dy)));
    },
    onPanResponderRelease: () => {
      setHeld(false);
      if (!moved.current) return;
      face('😅');
      onSay(BACK_LINE);
      if (stayTimer.current) clearTimeout(stayTimer.current);
      if (stay && staySec > 0) stayTimer.current = setTimeout(home, staySec * 1000);
      else home();
    },
    onPanResponderTerminate: () => { setHeld(false); if (moved.current) home(); },
  })).current;

  return (
    <Animated.View
      {...pan.panHandlers}
      style={{
        width: w, height: h,
        transform: [
          { translateX: dx }, { translateY: dy },
          { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) },
        ],
      }}
    >
      <Pressable
        onPress={tap}
        onPressIn={() => setHeld(true)}
        onPressOut={() => setHeld(false)}
        accessibilityRole="button"
        accessibilityLabel="أبيس"
        style={{ width: w, height: h, ...(Platform.OS === 'web' ? ({ touchAction: 'none' } as any) : null) }}
      >
        {!!mood && (
          <View pointerEvents="none" style={{ position: 'absolute', top: -16, left: 0, right: 0, alignItems: 'center', zIndex: 3 }}>
            <View style={{ backgroundColor: '#fff', borderRadius: 11, paddingHorizontal: 5, paddingVertical: 1 }}>
              <Text style={{ fontSize: Math.max(11, Math.round(size * 0.17)) }}>{mood}</Text>
            </View>
          </View>
        )}
        <FrameBox frame={frame} w={w} h={h} />
        <Feet w={w} />
        <Animated.View style={{ width: w, height: h, transform: [{ rotate: held ? '-4deg' : '0deg' }] }}>
          <Image source={LOOP} style={{ width: w, height: h }} contentFit="contain" />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}


/** where her slot is, shared with the overlay that is mounted above the navigator: the home screen only measures it */
let spotState: { x: number; y: number } | null = null;
let scrollState = 0;
let spotSubs: Array<() => void> = [];
export function setMascotSpot(s: { x: number; y: number } | null) {
  // she keeps the spot she has: a missing or off-screen measurement never takes her away while the home screen is up
  if (!s) return;
  spotState = s; spotSubs.forEach((f) => f());
}
export function setMascotScroll(y: number) { if (y !== scrollState) { scrollState = y; spotSubs.forEach((f) => f()); } }

/**
 * The overlay that lives at the app root, above the navigator, so she can be dragged over the tab bar and stay with
 * him on every screen. It reads the spot the home screen measured; sheets and dialogs are modals and stay above her.
 */
export function MascotOverlay() {
  const me = useMe();
  const { enabled, placement, m } = useMascotCfg();
  const tab = useActiveTab();
  const [route, setRoute] = useState<string | null>(null);
  const [, bump] = useState(0);
  useEffect(() => { const f = () => bump((n) => n + 1); spotSubs.push(f); return () => { spotSubs = spotSubs.filter((x) => x !== f); }; }, []);
  // The screen he is on, not only the tab: the shops list and a shop's own page open inside the home tab, so asking for
  // the tab alone said "home" on every one of them and she stood on the shops and on the menu too. The home is the
  // "Main" screen with the home tab picked; any screen opened on top of it is a different route.
  useEffect(() => {
    const read = () => { try { setRoute(navigationRef.getCurrentRoute()?.name || null); } catch { setRoute(null); } };
    read();
    const t1 = setTimeout(read, 300), t2 = setTimeout(read, 1500);
    let a: any = null, b: any = null;
    try { a = navigationRef.addListener('state', read); b = navigationRef.addListener('ready', read); } catch { /* the navigator is not up yet */ }
    return () => { clearTimeout(t1); clearTimeout(t2); try { a?.(); b?.(); } catch { /* gone */ } };
  }, []);
  // he keeps her on the home screen, so anywhere else she is gone; 'all' is his own setting for every screen.
  // The dock placement belongs to the tab bar, not to this layer.
  const onHome = route == null ? tab === 'home' : (route === 'Main' && tab === 'home');
  if (!enabled || placement === 'dock' || (m.place !== 'all' && !onHome)) return null;
  // on the courier's and the shop's screens she rests in the empty corner above the bar, so she never covers the numbers
  const staff = me?.role === 'provider' || me?.role === 'courier';
  return <MascotLayer spot={spotState} staff={staff} />;
}

/** where an element sits on the screen right now: measureInWindow where the platform has it, the DOM rect on web */
function spotOf(node: any, cb: (s: { x: number; y: number } | null) => void) {
  if (!node) return;
  try {
    if (typeof node.getBoundingClientRect === 'function') { const r = node.getBoundingClientRect(); cb({ x: Math.round(r.left), y: Math.round(r.top) }); return; }
    if (typeof node.measureInWindow === 'function') { node.measureInWindow((x: number, y: number) => cb({ x: Math.round(x), y: Math.round(y) })); return; }
  } catch { /* the screen went away */ }
  cb(null);
}

/**
 * Mounted once on the home screen, over the header: the 'header' and 'edge' placements.
 * headerH is the measured height of the header artwork.
 */
export function MascotOnHeader({ headerH, width, onSpot }: { headerH: number; width: number; onSpot?: (s: { x: number; y: number } | null) => void }) {
  const { placement, size, enabled } = useMascotCfg();
  const show = enabled && headerH > 0 && (placement === 'header' || placement === 'edge');
  const holder = useRef<View>(null);
  const place = () => { if (onSpot) spotOf(holder.current, onSpot); };
  useEffect(() => {
    if (!(enabled && (placement === 'header' || placement === 'edge'))) return;
    place();
    const t1 = setTimeout(place, 250), t2 = setTimeout(place, 800), t3 = setTimeout(place, 1800);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [enabled, placement, headerH, width, size]);
  if (!show) return null;
  // the gold arc's end is never covered, at any size or position: she stands well in from the left edge, and her feet
  // rest on the top of the arc instead of over it, so the line runs unbroken to both edges.
  const homeLeft = Math.round(width * 0.154);
  const homeTop = placement === 'header' ? Math.round(headerH * 0.815) - size : headerH - size + 6;
  // her resting spot stays exactly where it is: this box only measures it now, the drawing happens in the layer above
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: headerH, zIndex: 6 }}>
      <View ref={holder} onLayout={place} style={{ position: 'absolute', left: homeLeft, top: homeTop, width: Math.round(size * 0.72), height: size }} />
    </View>
  );
}

/**
 * The 'row' placement: she stands beside the search field on the same row and the field gets shorter for her.
 * Rendered by the home screen around its own search bar; null in every other placement.
 */
export function MascotBesideSearch({ children, onSpot, slotId }: { children: React.ReactNode; onSpot?: (s: { x: number; y: number } | null) => void; slotId?: string }) {
  const { placement, size, enabled } = useMascotCfg();
  const holder = useRef<View>(null);
  const place = () => {
    if (!onSpot) return;
    // the slot can exist before the header has its final size: a measurement taken then puts her in the wrong place,
    // so a spot is only accepted once it looks like a real row position, and it is re-taken after layout and on resize
    const take = (s: { x: number; y: number } | null) => { if (s && s.y > -5 && s.x >= 0) onSpot(s); };
    if (Platform.OS === 'web') {
      // the row exists twice while it is stuck to the top: the pinned copy is the one on screen, so it wins
      const el = document.querySelector('[data-testid="mascot-slot-row"]') || document.querySelector('[data-testid="mascot-slot-row-inline"]');
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 0) {
          // the spot is where the row is on the screen right now, not where it started: the row scrolls with the page
          // until it sticks to the top, and she stands beside it the whole way
          take({ x: Math.round(r.left), y: Math.round(r.top) });
          return;
        }
      }
    }
    spotOf(holder.current, take);
  };
  const { width: winW } = useWindowDimensions();
  useEffect(() => {
    if (!(enabled && placement === 'row')) return;
    place();
    const t1 = setTimeout(place, 250), t2 = setTimeout(place, 800), t3 = setTimeout(place, 1800);
    // scrolling never hides her: it only gives the slot another chance to be measured if it ever was not
    let tick: any = null;
    // every frame of the scroll: she is standing beside the row, so she has to move with it, not 200ms behind it
    const onScroll = () => { if (tick) return; tick = requestAnimationFrame(() => { tick = null; place(); }); };
    if (Platform.OS === 'web' && typeof document !== 'undefined') document.addEventListener('scroll', onScroll, true);
    return () => {
      clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); if (tick) cancelAnimationFrame(tick);
      if (Platform.OS === 'web' && typeof document !== 'undefined') document.removeEventListener('scroll', onScroll, true);
    };
  }, [enabled, placement, size, winW]);
  if (!enabled || placement !== 'row') return <>{children}</>;
  const w = Math.round(size * 0.72);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      {/* her box adds no height to the row and keeps the same reserved width, so the field is exactly as long as before.
          It only measures where she stands now; she is drawn in the layer above the page. */}
      <View style={{ width: w + 8, height: 1 }}>
        {/* her exact box, invisible: the layer draws her, but the header still holds the same space and this is the
            reference point that is measured, so her resting spot is the one she always had */}
        <View ref={holder} testID={slotId || 'mascot-slot-row'} onLayout={place} pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: -4, width: w, height: size }} />
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
}

/**
 * One layer over the whole home screen: she is drawn here, above the page content and under the tab bar, so she can be
 * dragged anywhere on the screen. The layer itself takes no touches (box-none); only her own box does, so taps and
 * scrolls everywhere else still reach the app. The layer clips at the screen edge, so she can never widen the page.
 */
export function MascotLayer({ spot, staff }: { spot: { x: number; y: number } | null; staff?: boolean }) {
  const { size, frame, enabled, drag, stay, staySec } = useMascotCfg();
  const { width: winW, height: winH } = useWindowDimensions();
  const layerRef = useRef<any>(null);
  // web: the layer is pinned straight to the document with inline styles too, so no wrapper above her — a transform,
  // a scroll container, a stacking context — can ever carry her with the page. She moves by his finger only.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const el: any = layerRef.current;
    if (!el || !el.style) return;
    el.style.position = 'fixed';
    el.style.top = '0';
    el.style.left = '0';
    el.style.right = '0';
    el.style.bottom = '0';
    el.style.zIndex = '2147483000';
  });
  // on a phone the browser's own address bar slides away as he scrolls: the visual viewport moves under a fixed element,
  // so she would drift up and down with the bar while her layout spot never changed. This keeps her glued to what he
  // actually sees, so she is still in every frame.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const vv: any = (window as any).visualViewport;
    if (!vv) return;
    const pin = () => {
      const el: any = layerRef.current;
      if (!el || !el.style) return;
      const dy = Math.round(Number(vv.offsetTop) || 0);
      const dx = Math.round(Number(vv.offsetLeft) || 0);
      el.style.transform = dy || dx ? `translate(${dx}px, ${dy}px)` : '';
    };
    pin();
    vv.addEventListener('scroll', pin);
    vv.addEventListener('resize', pin);
    window.addEventListener('scroll', pin, { passive: true });
    return () => { vv.removeEventListener('scroll', pin); vv.removeEventListener('resize', pin); window.removeEventListener('scroll', pin); };
  }, []);
  if (!enabled || !spot) return null;
  // the staff screens: the empty corner above the tab bar, clear of the profile strip and the numbers
  if (staff) spot = { x: 10, y: Math.max(120, winH - Math.round(size) - 150) };
  const w = Math.round(size * 0.72);
  const h = size;
  const edge = 4;
  // the limits come from where she rests and the real screen size: she crosses the whole screen but never leaves it
  const left = Math.max(edge, Math.min(spot.x, Math.max(edge, winW - w - edge)));
  const top = Math.max(edge, Math.min(spot.y, Math.max(edge, winH - h - edge)));
  const bounds = {
    minX: -Math.max(0, left - edge),
    maxX: Math.max(0, winW - (left + w) - edge),
    minY: -Math.max(0, top - edge),
    maxY: Math.max(0, winH - (top + h) - edge),
  };
  // She stands on the header and the header itself is pinned to the top of the screen, so the page scrolls under both of
  // them: she keeps her exact spot, is never carried down over a card, and moves by nothing but his finger. Leaving the
  // home screen is decided above, by the active tab. On the web the layer is portalled into <body> and pinned to the
  // viewport, so no wrapper above her can become her containing block.
  const layer = (
    <View ref={layerRef} pointerEvents="box-none" style={{ position: (Platform.OS === 'web' ? 'fixed' : 'absolute') as any, left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden', zIndex: 40 }}>
      <View style={{ position: 'absolute', left, top }}>
        <Her size={size} frame={frame} bounds={bounds} onSay={say} drag={drag} stay={stay} staySec={staySec} />
      </View>
    </View>
  );
  if (Platform.OS === 'web' && typeof document !== 'undefined' && document.body) {
    const { createPortal } = require('react-dom');
    return createPortal(layer, document.body);
  }
  return layer;
}

/** the line that sits in the search field: her own lines take turns while the field is empty, and her tap talks there */
export function useSearchVoice(active: boolean) {
  const { lines } = useMascotCfg();
  const [spoken, setSpoken] = useState<string | null>(null);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(true);
  useEffect(() => onMascotSay((t) => { setSpoken(t); setTimeout(() => setSpoken(null), 2400); }), []);
  // her line takes a turn, then goes away for a moment, then the next one comes: it comes and goes, not a fixed label
  useEffect(() => {
    if (!active) return;
    let away: any = null;
    const t = setInterval(() => {
      setShown(false);
      away = setTimeout(() => { setI((n) => (n + 1) % Math.max(1, lines.length)); setShown(true); }, 1800);
    }, 5600);
    return () => { clearInterval(t); if (away) clearTimeout(away); };
  }, [active, lines.length]);
  if (spoken) return spoken;
  if (!active || !shown) return '';
  return lines[i % Math.max(1, lines.length)] || '';
}
