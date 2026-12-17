import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, PanResponder, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, shadow } from '../lib/theme';
import { navigationRef } from '../lib/nav';
import { useMe, isGuestId } from '../lib/store';
import { T } from './ui';

/**
 * The customer's character: one floating layer at the root, above the navigator, so it stays with him on every screen.
 * It greets him by name, suggests restaurants, changes its hint with the screen, walks inside a small safe zone,
 * and he can pick it up with his finger: it follows him, reacts when he lets go, and walks back home by itself.
 * Everything is transform only, the automatic motion stops while the app is in the background,
 * and only the character itself takes a touch, so the screen under it stays fully usable.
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

const BOX = 92;           // the character's box (dp)
const TRAVEL = 40;        // how far it walks inside its corner (dp)
const TAB_BAR = 92;       // the floating tab bar + its padding
const REST_LEFT = 4;      // its home spot
const BUBBLE_MS = 4200;   // how long a sentence stays on screen
const SUGGEST_MS = 5200;  // how often the restaurant suggestion changes
const NATIVE = Platform.OS !== 'web';

const SUGGESTIONS = ['اطلب من كرم الشام', 'اطلب من بافلو برجر', 'اطلب من بلبن'];

/** The hint for the screen the customer is on. `null` = the home tab (restaurant suggestions). */
function hintFor(route?: string): string | null {
  switch (route) {
    case 'Provider': return 'دوس على الصنف اللي يعجبك';
    case 'Category': return 'اختار الأكلة اللي تعجبك';
    case 'Cart': return 'راجع طلبك وكمّل';
    case 'CustomOrder': return 'اكتب طلبك وأنا أبعته للمطعم';
    case 'RequestOrder': return 'قوللي عايز إيه وأنا أدور لك';
    case 'Booking': return 'اختار الميعاد اللي يناسبك';
    case 'Market': return 'اطلب من الماركت';
    case 'OrderDetail': return 'طلبك في الطريق';
    case 'Trips': return 'رحلتك في الطريق';
    default: return null;
  }
}

let greeted = false; // one greeting per app open, not per screen

export function MascotGuide() {
  const me = useMe();
  const insets = useSafeAreaInsets();
  const win = useWindowDimensions();
  const [pose, setPose] = useState<any>(P.walk);
  const [flip, setFlip] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const x = useRef(new Animated.Value(0)).current;                                  // the walk (native driver)
  const drag = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;                // the finger (js driver)
  const pop = useRef(new Animated.Value(1)).current;
  const dir = useRef<1 | -1>(1);
  const paused = useRef(false);
  const held = useRef(false);
  const waiting = useRef<any>(null);
  const bubbleTimer = useRef<any>(null);
  const suggestTimer = useRef<any>(null);
  const homeTimer = useRef<any>(null);
  const routeRef = useRef<string | undefined>(undefined);
  const curMsg = useRef<string | null>(null);
  const screen = useRef({ w: win.width, h: win.height });
  screen.current = { w: win.width, h: win.height };

  const customer = !!me && me.role === 'customer' && me.status === 'active';
  const greeting = me ? (isGuestId(me.id) ? 'أهلاً بيك' : `أهلاً يا ${(me.name || '').trim().split(' ')[0] || 'بيك'}`) : '';
  const bottom = TAB_BAR + Math.max(insets.bottom, 0);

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
    Animated.timing(x, { toValue: d > 0 ? TRAVEL : 0, duration: 2100, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE })
      .start(({ finished }) => {
        if (!finished || paused.current || held.current) return;
        setPose([P.ok, P.think, P.wave, P.phone][Math.floor(Math.random() * 4)]); // stops, looks around
        waiting.current = setTimeout(() => step(d > 0 ? -1 : 1), 1400);
      });
  };

  useEffect(() => {
    if (!customer) return;
    step(1);
    return stopWalk;
  }, [customer]);

  // ---- the app in the background: nothing moves ----
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      paused.current = st !== 'active';
      if (paused.current) stopWalk();
      else if (customer && !held.current) step(dir.current);
    });
    return () => sub.remove();
  }, [customer]);

  // ---- the greeting first, then the restaurant suggestions ----
  const say = (text: string, poseOverride?: any) => {
    curMsg.current = text;
    setMsg(text);
    if (poseOverride) setPose(poseOverride);
    if (bubbleTimer.current) clearTimeout(bubbleTimer.current);
    bubbleTimer.current = setTimeout(() => setMsg(null), BUBBLE_MS);
  };

  const startSuggestions = () => {
    if (suggestTimer.current) clearInterval(suggestTimer.current);
    let i = 0;
    say(SUGGESTIONS[0], P.phone);
    suggestTimer.current = setInterval(() => {
      if (routeRef.current && hintFor(routeRef.current)) return; // a screen hint has the floor
      i = (i + 1) % SUGGESTIONS.length;
      say(SUGGESTIONS[i], [P.phone, P.wave, P.ok][i % 3]);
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
      const name = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
      if (name === routeRef.current) return;
      routeRef.current = name;
      const hint = hintFor(name);
      if (!hint) return; // back home: the suggestions carry on by themselves
      say(hint, [P.wave, P.phone, P.think][Math.floor(Math.random() * 3)]);
      pop.setValue(1);
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.14, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: false }),
        Animated.timing(pop, { toValue: 1, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]).start();
    };
    read();
    return navigationRef.addListener('state', read);
  }, [customer]);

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
        const maxX = Math.max(2, screen.current.w - BOX - REST_LEFT - 2);
        const minY = -(screen.current.h - bottom - BOX - 24);
        drag.setValue({ x: Math.max(-REST_LEFT + 2, Math.min(g.dx, maxX)), y: Math.max(minY, Math.min(g.dy, 30)) });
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

  if (!customer) return null;

  return (
    <View pointerEvents="box-none" style={[s.wrap, { bottom }]}>
      {!!msg && (
        <View pointerEvents="none" style={s.bubble}>
          <T w="bold" size={12} color={C.dark} align="center">{msg}</T>
        </View>
      )}
      <Animated.View pointerEvents="box-none" style={{ transform: [{ translateX: x }] }}>
        <Animated.View
          pointerEvents="auto"
          {...pan.panHandlers}
          style={{ transform: [{ translateX: drag.x }, { translateY: drag.y }, { scale: pop }] }}
        >
          <Image source={pose} style={[s.img, flip ? { transform: [{ scaleX: -1 }] } : null]} contentFit="contain" />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: 'absolute', left: REST_LEFT, alignItems: 'flex-start', width: BOX + TRAVEL + 8, zIndex: 40 },
  img: { width: BOX, height: BOX },
  bubble: {
    alignSelf: 'flex-start', maxWidth: 190, backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 11, paddingVertical: 6,
    marginBottom: -6, marginLeft: 4, borderWidth: 1, borderColor: C.line, ...shadow,
  },
});
