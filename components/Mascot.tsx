import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, PanResponder, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, shadow } from '../lib/theme';
import { navigationRef } from '../lib/nav';
import { useMe, useStore, isGuestId } from '../lib/store';
import { T } from './ui';
import { useActiveTab, getActiveTab } from '../lib/wide';
import { TYPES, tplOf, hasProducts } from '../lib/format';

/**
 * The customer's character: one floating layer at the root, above the navigator, so it stays with him on every screen.
 * It greets him by name, suggests restaurants, changes its hint with the screen, walks inside a small safe zone,
 * and he can pick it up with his finger: it follows him, reacts when he lets go, and walks back home by itself.
 * Everything it says, its size, its spot and its speed come from the owner panel (/api/settings → mascot);
 * the values here are only the fallback when the owner left a field empty.
 * Motion is transform only, it stops while the app is in the background, and only the character itself takes a touch.
 */

const P = {
  hello: require('../assets/mascot/pose_4.webp'),
  wave: require('../assets/mascot/pose_2.webp'),
  phone: require('../assets/mascot/pose_3.webp'),
  ok: require('../assets/mascot/pose_1.webp'),
  think: require('../assets/mascot/pose_5.webp'),
  walk: require('../assets/mascot/pose_9.webp'),
  wow: require('../assets/mascot/pose_7.webp'),
  hearts: require('../assets/mascot/pose_8.webp'),
};
const HAPPY = [P.hearts, P.hello, P.wow]; // what he does when he is put down

const TAB_BAR = 92;       // the floating tab bar + its padding
/** The empty strip above the tab bar where the character stands: no screen content is ever drawn under it. */
export const MASCOT_BAND = 72;
const BUBBLE_MS = 4200;   // how long a sentence stays on screen
const SUGGEST_MS = 5200;  // how often the restaurant suggestion changes
const NATIVE = false; // the character's motion runs on the JS driver: a native-driven animation that outlives its view can abort the process on Android

// the lines the app shipped with before the owner asked for service wording (a saved copy of them is not a real choice)
const LEGACY_LINES = ['اطلب من كرم الشام', 'اطلب من بافلو برجر', 'اطلب من بلبن'];

const DEFAULTS = {
  enabled: true,
  mode: 'dock' as 'dock' | 'band' | 'float',
  greeting: 'أهلاً',
  size: 68,
  posX: 18,
  posY: 87,
  speed: 'normal' as 'slow' | 'normal' | 'fast',
  lines: ['عايز تاكل إيه النهاردة؟'],
  tips: {
    'Category:restaurant': 'عايز تاكل إيه النهاردة؟',
    'Provider:restaurant': 'دوس على الصنف اللي يعجبك',
    'Category:supermarket': 'محتاج حاجة من السوق؟',
    'Provider:supermarket': 'دوس على اللي محتاجه وكمّل',
    'Category:pharmacy': 'ابعت الروشتة وأنا أوصّلها',
    'Provider:pharmacy': 'ابعت طلبك للصيدلية وأنا أتابعه',
    'Category:clinic': 'تحب تحجز عند دكتور قريب؟',
    'Provider:clinic': 'اختار الميعاد واحجز',
    'Category:lab': 'اختار التحليل اللي محتاجه',
    'Provider:lab': 'ارفع الطلب وأنا أتابعه معاك',
    'Category:store': 'اتفرج على اللي عندهم',
    'Provider:store': 'دوس على اللي يعجبك وكمّل',
    'Category:maker': 'اتفرج على شغل صنّاع أبيس',
    'Provider:maker': 'اطلب منه اللي تحبه',
    Market: 'اطلب من الماركت',
    Cart: 'راجع طلبك وكمّل',
    Booking: 'اختار الميعاد اللي يناسبك',
    OrderDetail: 'طلبك في الطريق',
    Trips: 'رحلتك في الطريق',
  } as Record<string, string>,
};

// how fast it walks: [one crossing, the pause at each end]
const SPEED: Record<string, [number, number]> = { slow: [3200, 2200], normal: [2100, 1400], fast: [1300, 800] };

/**
 * What the character says on a screen, decided by what is really on it (not by the shop's section):
 * a shop with items gets "press the item", a shop that takes a written request gets "write your request",
 * a pharmacy gets the prescription, a clinic gets the appointment, and a screen nobody is sure about stays silent.
 * The owner's own wording (the panel) always wins when he wrote one for that exact screen.
 */
function screenHint(name: string | undefined, params: any, db: any, tips: Record<string, string>): string | null {
  if (!name) return null;
  const p = name === 'Provider' ? (db.providers || []).find((x: any) => String(x.id) === String(params?.id)) : null;
  const svc: string | undefined = p ? p.type : params?.type;
  const own = (svc && tips[`${name}:${svc}`]) || tips[name];
  if (own) return own;
  if (name === 'Provider' && p) {
    const tpl = tplOf(p.type);
    const info: any = (TYPES as any)[p.type] || {};
    const one = info.single || info.label || 'طلبك';
    const mode = p.orderMode || (hasProducts(p.type) ? 'cart' : 'request');
    if (tpl === 'booking') return 'اختار الميعاد اللي يناسبك';
    if (tpl === 'lab') return 'ارفع الروشتة أو اكتب التحليل اللي محتاجه';
    if (mode === 'cart') {
      const items = (db.products || []).some((x: any) => String(x.providerId) === String(p.id));
      return items ? 'دوس على الصنف اللي يعجبك' : 'مفيش أصناف معروضة هنا دلوقتي';
    }
    if (p.type === 'pharmacy') return 'ارفع صورة الروشتة والمندوب يستلمها';
    return `اطلب ${one} من هنا`; // any service the owner adds later works without touching the code
  }
  if (name === 'Category' && svc) {
    const info: any = (TYPES as any)[svc] || {};
    const one = info.single || info.label;
    return one ? `اختار ${one} قريب منك` : 'اختار الخدمة اللي تناسبك';
  }
  if (name === 'Market') return 'اطلب من الماركت';
  if (name === 'Cart') return 'راجع طلبك وكمّل';
  if (name === 'Booking') return 'اختار الميعاد اللي يناسبك';
  if (name === 'OrderDetail') return 'طلبك في الطريق';
  if (name === 'Trips') return 'رحلتك في الطريق';
  return null; // not a screen I know: say nothing
}

let greeted = false; // one greeting per app open, not per screen

export function MascotGuide() {
  const me = useMe();
  const { db } = useStore();
  const insets = useSafeAreaInsets();
  const tab = useActiveTab(); // 'home' | 'orders' | 'support' | 'profile'
  const tabRef = useRef<string | null>(tab);
  tabRef.current = tab;
  const win = useWindowDimensions();
  const cfg = (db.settings.mascot || {}) as any;
  const box = Math.min(120, Math.max(60, Number(cfg.size) || DEFAULTS.size));
  const posX = Math.min(100, Math.max(0, Number.isFinite(Number(cfg.posX)) ? Number(cfg.posX) : DEFAULTS.posX));
  const posY = Math.min(100, Math.max(0, Number.isFinite(Number(cfg.posY)) ? Number(cfg.posY) : DEFAULTS.posY));
  const travel = Math.round(box * 0.44);
  const pace = SPEED[cfg.speed as string] || SPEED.normal;
  const savedLines: string[] = Array.isArray(cfg.lines) ? cfg.lines.filter((x: any) => typeof x === 'string' && x.trim()) : [];
  // a copy of the old restaurant names is not the owner's choice: the service lines win
  const lines: string[] = savedLines.length && savedLines.join('|') !== LEGACY_LINES.join('|') ? savedLines : DEFAULTS.lines;
  const tips: Record<string, string> = { ...(cfg.tips || {}) }; // only the owner's own wording; the rest comes from the screen
  const word = (typeof cfg.greeting === 'string' && cfg.greeting.trim()) || DEFAULTS.greeting;
  const on = cfg.enabled !== false;
  const dockMode = cfg.mode !== 'band' && cfg.mode !== 'float'; // 'dock' = the circle inside the tab bar (the default)
  // 'band' = it stands in the empty strip above the tab bar (nothing is ever drawn under it);
  // 'float' = it floats over the content and the screen keeps its full height
  const bandMode = cfg.mode !== 'float';

  const [pose, setPose] = useState<any>(P.walk);
  const [flip, setFlip] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const x = useRef(new Animated.Value(0)).current;                    // the walk (native driver)
  const drag = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;  // the finger (js driver)
  const pop = useRef(new Animated.Value(1)).current;
  const dir = useRef<1 | -1>(1);
  const paused = useRef(false);
  const held = useRef(false);
  const waiting = useRef<any>(null);
  const bubbleTimer = useRef<any>(null);
  const suggestTimer = useRef<any>(null);
  const homeTimer = useRef<any>(null);
  const routeRef = useRef<string | undefined>(undefined);
  const svcRef = useRef<string | undefined>(undefined);
  const idRef = useRef<string | undefined>(undefined);
  const curMsg = useRef<string | null>(null);
  const screen = useRef({ w: win.width, h: win.height });
  screen.current = { w: win.width, h: win.height };
  const boxRef = useRef(box);
  boxRef.current = box;
  const homeRef = useRef({ left: 0, top: 0 });

  const customer = !!me && me.role === 'customer' && me.status === 'active' && on;
  const greeting = me ? (isGuestId(me.id) ? 'أهلاً بيك' : `${word} يا ${(me.name || '').trim().split(' ')[0] || 'بيك'}`) : '';
  // where the owner put it (percent of the screen), kept clear of the tab bar and the edges
  const tabBar = TAB_BAR + Math.max(insets.bottom, 0);
  const bandBottom = win.height - tabBar;                 // the tab bar starts here
  // the character stands at the end of the strip (right side in Arabic) and the bubble opens to its left
  const left = 0;
  const stripW = Math.max(box + 8, Math.min(win.width - 2, win.width - (posX / 100) * win.width));
  // band: it stands inside the empty strip above the tab bar, so it never sits on top of a card or a line of text
  // float: the owner chose the free mode, so the screen keeps its full height and the character floats over it
  const topMax = bandMode ? Math.max(2, bandBottom - box) : Math.max(2, bandBottom - box * 0.35);
  const top = Math.min(Math.max(2, (posY / 100) * win.height - box / 2), topMax);
  homeRef.current = { left, top };

  // ---- walking inside the safe zone (transform only) ----
  const stopWalk = () => {
    x.stopAnimation();
    if (waiting.current) { clearTimeout(waiting.current); waiting.current = null; }
  };
  const step = (d: 1 | -1) => {
    if (paused.current || held.current) return;
    dir.current = d;
    setFlip(d < 0);
    setPose(P.walk);
    Animated.timing(x, { toValue: d > 0 ? travel : 0, duration: pace[0], easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE })
      .start(({ finished }) => {
        if (!finished || paused.current || held.current) return;
        setPose([P.ok, P.think, P.wave, P.phone][Math.floor(Math.random() * 4)]); // stops, looks around
        waiting.current = setTimeout(() => step(d > 0 ? -1 : 1), pace[1]);
      });
  };

  useEffect(() => {
    if (!customer) return;
    step(1);
    return stopWalk;
  }, [customer, box, posX, posY, cfg.speed]);

  // ---- the app in the background: nothing moves ----
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      paused.current = st !== 'active';
      if (paused.current) stopWalk();
      else if (customer && !held.current) step(dir.current);
    });
    return () => sub.remove();
  }, [customer, box, posX, posY, cfg.speed]);

  // ---- the greeting first, then the restaurant suggestions ----
  const onHome = () => (getActiveTab() || 'home') === 'home'; // tabs are not routes: read the tab when it matters
  const say = (text: string, poseOverride?: any) => {
    if (!onHome()) { setMsg(null); return; } // orders / support / profile: the character says nothing
    curMsg.current = text;
    setMsg(text);
    if (poseOverride) setPose(poseOverride);
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => setMsg(null), BUBBLE_MS);
  };

  const startSuggestions = () => {
    if (suggestTimer.current) clearInterval(suggestTimer.current);
    let i = 0;
    say(lines[0], P.phone);
    suggestTimer.current = setInterval(() => {
      if (routeRef.current !== 'Main' || !onHome()) return; // the restaurant suggestions belong to the home screen only
      i = (i + 1) % lines.length;
      say(lines[i], [P.phone, P.wave, P.ok][i % 3]);
    }, SUGGEST_MS);
  };

  useEffect(() => {
    if (!customer) return;
    const clear = () => {
      if (suggestTimer.current) clearInterval(suggestTimer.current);
      if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
      if (homeTimer.current) clearTimeout(homeTimer.current);
    };
    if (!greeted) {
      greeted = true;
      say(greeting, P.hello);
      const t = setTimeout(startSuggestions, BUBBLE_MS + 700);
      return () => { clearTimeout(t); clear(); };
    }
    startSuggestions();
    return clear;
  }, [customer, me?.id]);

  // ---- follow the screen: the hint changes with the route ----
  useEffect(() => {
    if (!customer) return;
    const read = () => {
      const cur: any = navigationRef.isReady() ? navigationRef.getCurrentRoute() : undefined;
      const name = cur?.name;
      const params: any = (cur && cur.params) || {};
      if (name === routeRef.current && params.type === svcRef.current && params.id === idRef.current) return;
      routeRef.current = name;
      svcRef.current = params.type;
      idRef.current = params.id;
      if (name === 'Main' && tab !== 'home') { setMsg(null); return; } // orders / support / profile: the character stays quiet
      const hint = screenHint(name, params, db, tips);
      if (!hint) { setMsg(null); return; } // nothing certain about this screen: it stays quiet
      say(hint, [P.wave, P.phone, P.think][Math.floor(Math.random() * 3)]);
      pop.setValue(1);
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.14, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.timing(pop, { toValue: 1, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]).start();
    };
    read();
    return navigationRef.addListener('state', read);
  }, [customer, tips, db.providers, tab]);

  // ---- leaving the home tab: the bubble goes away at once and the character keeps quiet ----
  useEffect(() => {
    if (tab !== 'home') setMsg(null);
  }, [tab]);

  // ---- the customer scrolls: the bubble gets out of the way and comes back when he stops ----
  useEffect(() => {
    if (!customer || Platform.OS !== 'web' || typeof document === 'undefined') return;
    let back: any = null;
    const onScroll = () => {
      setMsg(null);
      if (back) clearTimeout(back);
      back = setTimeout(() => { if (curMsg.current) setMsg(curMsg.current); }, 800);
    };
    document.addEventListener('scroll', onScroll, true);
    return () => { document.removeEventListener('scroll', onScroll, true); if (back) clearTimeout(back); };
  }, [customer]);

  // ---- he can pick it up: it follows his finger, reacts, then walks back home ----
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        held.current = true;
        stopWalk();
        setPose(P.wow);
        setMsg(null);
        Animated.spring(pop, { toValue: 1.1, friction: 5, tension: 120, useNativeDriver: false }).start();
      },
      onPanResponderMove: (_e, g) => {
        const b = boxRef.current;
        const home = homeRef.current;
        const maxX = Math.max(2, screen.current.w - b - home.left - 2);
        const maxY = Math.max(2, screen.current.h - b - home.top - 4);
        drag.setValue({ x: Math.max(-home.left + 2, Math.min(g.dx, maxX)), y: Math.max(-home.top + 2, Math.min(g.dy, maxY)) });
      },
      onPanResponderRelease: () => {
        held.current = false;
        setPose(HAPPY[Math.floor(Math.random() * HAPPY.length)]);
        Animated.sequence([
          Animated.spring(pop, { toValue: 1.16, friction: 4, tension: 140, useNativeDriver: false }),
          Animated.spring(pop, { toValue: 1, friction: 6, tension: 100, useNativeDriver: false }),
        ]).start();
        if (homeTimer.current) clearTimeout(homeTimer.current);
        homeTimer.current = setTimeout(() => {
          Animated.timing(drag, { toValue: { x: 0, y: 0 }, duration: 650, easing: Easing.inOut(Easing.cubic), useNativeDriver: false })
            .start(() => { if (!paused.current) step(dir.current); });
        }, 2000);
      },
      onPanResponderTerminate: () => { held.current = false; },
    })
  ).current;

  if (!customer || dockMode) return null;

  return (
    <View pointerEvents="box-none" style={[s.wrap, { left, top, width: stripW }]}>
      {!!msg && (
        <View pointerEvents="none" style={[s.bubble, { position: 'absolute', left: box + 12, top: Math.max(0, Math.round((box - 34) / 2)) }]}>
          <T w="bold" size={Math.max(11, Math.round(box / 7.6))} color={C.dark} align="center">{msg}</T>
        </View>
      )}
      <Animated.View pointerEvents="box-none" style={{ transform: [{ translateX: x }] }}>
        <Animated.View
          pointerEvents="auto"
          {...pan.panHandlers}
          style={{ transform: [{ translateX: drag.x }, { translateY: drag.y }, { scale: pop }] }}
        >
          <Image source={pose} style={[{ width: box, height: box }, flip ? { transform: [{ scaleX: -1 }] } : null]} contentFit="contain" />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', alignItems: 'flex-start', zIndex: 40 },
  bubble: {
    maxWidth: 190, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 6,
    marginBottom: -6, borderWidth: 1, borderColor: C.line, ...shadow,
  },
});
