import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useStore } from '../lib/store';
import { ensureMascotPrefs, mascotPrefs, subscribeMascotPrefs } from '../lib/mascotPrefs';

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
export const TAP_LINE = 'أيوه؟';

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
        // on the web the browser must not take the gesture for its own scroll: the finger that starts on her drags her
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

/**
 * Mounted once on the home screen, over the header: the 'header' and 'edge' placements.
 * headerH is the measured height of the header artwork.
 */
export function MascotOnHeader({ headerH, width }: { headerH: number; width: number }) {
  const { placement, size, frame, enabled, drag, stay, staySec } = useMascotCfg();
  const show = enabled && headerH > 0 && (placement === 'header' || placement === 'edge');
  if (!show) return null;
  const w = Math.round(size * 0.72);
  // the gold arc's end is never covered, at any size or position: she stands well in from the left edge, and her feet
  // rest on the top of the arc instead of over it, so the line runs unbroken to both edges.
  const homeLeft = Math.round(width * 0.154);
  const homeTop = placement === 'header' ? Math.round(headerH * 0.815) - size : headerH - size + 6;
  const bounds = {
    minX: 0,                                             // she can be dragged right, up and down, never left over the arc's end
    maxX: Math.max(0, width - w - 6 - homeLeft),
    minY: Math.max(-homeTop + 2, -homeTop),              // up to the top edge of the header, never above it
    maxY: Math.max(0, headerH - (homeTop + size)),       // down to the header's bottom edge, never past it
  };
  return (
    // the frame that holds her: she is clipped inside it, so no drag can take her outside the green band
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: headerH, overflow: 'hidden', zIndex: 6 }}>
      <View style={{ position: 'absolute', left: homeLeft, top: homeTop }}>
        <Her size={size} frame={frame} bounds={bounds} onSay={say} drag={drag} stay={stay} staySec={staySec} />
      </View>
    </View>
  );
}

/**
 * The 'row' placement: she stands beside the search field on the same row and the field gets shorter for her.
 * Rendered by the home screen around its own search bar; null in every other placement.
 */
export function MascotBesideSearch({ children }: { children: React.ReactNode }) {
  const { placement, size, frame, enabled, drag, stay, staySec } = useMascotCfg();
  const { width: winW } = useWindowDimensions();
  const holder = useRef<View>(null);
  const [spotX, setSpotX] = useState<number | null>(null);
  const place = () => { holder.current?.measureInWindow((x) => setSpotX(Math.round(x))); };
  useEffect(() => { if (enabled && placement === 'row') place(); }, [enabled, placement, winW, size]);
  if (!enabled || placement !== 'row') return <>{children}</>;
  const w = Math.round(size * 0.72);
  // she follows the finger both ways, and the limits come from where she actually stands and the real screen width:
  // she can cross the screen but never leaves it, so nothing she does can widen the page or push it sideways
  const edge = 4;
  const bounds = {
    minX: spotX === null ? 0 : -Math.max(0, spotX - edge),
    maxX: spotX === null ? 0 : Math.max(0, winW - (spotX + w) - edge),
    minY: -Math.round(size * 0.35),
    maxY: 4,
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
      {/* her box adds no height to the row: the row stays exactly as tall as the search field, so the field sits right
          under the arc with no gap, and she stands beside it instead of pushing the page down */}
      <View ref={holder} onLayout={place} style={{ width: w + 8, height: 1 }}>
        <View style={{ position: 'absolute', left: 0, bottom: -4 }}>
          <Her size={size} frame={frame} bounds={bounds} onSay={say} drag={drag} stay={stay} staySec={staySec} />
        </View>
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </View>
  );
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
