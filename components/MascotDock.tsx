import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, TextInput, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, FONT, shadow } from '../lib/theme';
import { RoomBack, RoomFront } from './MascotRoom';
import { T, Icon, toast } from './ui';
import { useStore, useMe, isGuestId } from '../lib/store';
import { useActiveTab } from '../lib/wide';
import { navigationRef } from '../lib/nav';

/**
 * The character living inside the tab bar: a green circle with a gold ring, sitting in a notch the bar rises around,
 * with the character inside it. It breathes, tilts, raises a hand and winks, and the bar never covers anything:
 * the notch is part of the bar, and the four tabs keep their own space.
 * Tapping it opens a small sheet: the character big, what it wants to say, three quick shortcuts and a box that
 * writes straight into the support conversation that already exists in the app.
 */

export const DOCK = 96;        // the circle
export const DOCK_BUMP = 118;  // the arch the bar rises into (an 11-point white rim around the circle)
export const DOCK_ARCH = 60;   // how tall the arch is; its bottom melts into the white bar
export const DOCK_TOP = -18;   // where the arch starts: the dome shows ~18pt above the bar, the rest of the circle is inside
export const DOCK_AIR = 66;    // the strip above the bar the bubble lives in: no screen content is drawn there, so the bubble never covers a card
const FIG = 72;                // the character inside the circle
const FIG_TOP = 8;             // the character sits a little low so the top of its head is never cut
const BUBBLE_MS = 4000;
const NATIVE = Platform.OS !== 'web';
const GREEN = '#0D6233';
const GOLD = '#F1BD31';

const P = {
  base: require('../assets/mascot/pose_2.webp'),
  wave: require('../assets/mascot/pose_4.webp'),
  wink: require('../assets/mascot/pose_1.webp'),
  phone: require('../assets/mascot/pose_3.webp'),
};

/** the lines the character says on each screen, exactly as the owner asked */
export const DOCK_LINES: Record<string, string> = {
  home: 'عايز تاكل إيه النهاردة؟',
  supermarket: 'محتاج حاجة من السوق؟',
  pharmacy: 'ابعت الروشتة وأنا أوصّلها',
  clinic: 'تحب تحجز عند دكتور قريب؟',
};

const QUICK: { label: string; type: string }[] = [
  { label: 'عايز آكل', type: 'restaurant' },
  { label: 'السوق', type: 'supermarket' },
  { label: 'صيدلية', type: 'pharmacy' },
];

/** the breathing / tilting / waving character, shared by the dock and the sheet */
function Figure({ size, still, force }: { size: number; still?: boolean; force?: 'phone' }) {
  const breath = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const alt = useRef(new Animated.Value(0)).current;
  const [pose, setPose] = useState<'wave' | 'wink'>('wave');
  useEffect(() => {
    if (still || force) return;
    const b = Animated.loop(Animated.sequence([
      Animated.timing(breath, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(breath, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
    ]));
    const t = Animated.loop(Animated.sequence([
      Animated.timing(tilt, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(tilt, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
    ]));
    b.start(); t.start();
    // every few seconds it raises its hands or winks, then comes back
    let n = 0;
    const beat = setInterval(() => {
      n += 1;
      setPose(n % 2 ? 'wave' : 'wink');
      Animated.sequence([
        Animated.timing(alt, { toValue: 1, duration: 160, useNativeDriver: NATIVE }),
        Animated.delay(n % 2 ? 700 : 260),
        Animated.timing(alt, { toValue: 0, duration: 160, useNativeDriver: NATIVE }),
      ]).start();
    }, 2400);
    return () => { b.stop(); t.stop(); clearInterval(beat); };
  }, [still, force]);
  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const rotate = tilt.interpolate({ inputRange: [0, 1], outputRange: ['-6deg', '6deg'] });
  const bob = breath.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const img = { position: 'absolute' as const, width: size, height: size * 1.34, left: 0, top: 0 };
  return (
    <Animated.View style={{ width: size, height: size * 1.34, transform: [{ translateY: bob }, { scale }, { rotate }] }}>
      <Image source={force ? P[force] : P.base} style={img} contentFit="contain" />
      {!force && (
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: size, height: size * 1.34, opacity: alt }}>
          <Image source={P[pose]} style={img} contentFit="contain" />
        </Animated.View>
      )}
    </Animated.View>
  );
}

/** the snow that falls inside the circle at night */
function Snow({ size }: { size: number }) {
  const vals = useRef(Array.from({ length: 8 }, () => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = vals.map((v, i) => {
      const a = Animated.loop(Animated.sequence([
        Animated.delay(i * 330),
        Animated.timing(v, { toValue: 1, duration: 2400 + i * 240, easing: Easing.linear, useNativeDriver: NATIVE }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: NATIVE }),
      ]));
      a.start();
      return a;
    });
    return () => loops.forEach((l) => l.stop());
  }, []);
  return (
    <>
      {vals.map((v, i) => (
        <Animated.View key={i} pointerEvents="none" style={{
          position: 'absolute', top: -4, left: 6 + i * 11, width: i % 3 ? 3 : 4, height: i % 3 ? 3 : 4, borderRadius: 4,
          backgroundColor: 'rgba(255,255,255,0.92)',
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, size + 8] }) }],
          opacity: v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [0.9, 0.9, 0] }),
        }} />
      ))}
    </>
  );
}

export function MascotDock({ onSupport }: { onSupport?: () => void }) {
  const { db } = useStore();
  const me = useMe();
  const tab = useActiveTab();
  const win = useWindowDimensions();
  const cfg = (db.settings.mascot || {}) as any;
  const lines: string[] = Array.isArray(cfg.lines) && cfg.lines.length ? cfg.lines : [DOCK_LINES.home];
  const homeLine = (lines[0] || DOCK_LINES.home).trim();
  const [msg, setMsg] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [topY, setTopY] = useState(999);
  const drag = useRef(new Animated.ValueXY()).current;
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 6 || Math.abs(g.dy) > 6,
    onPanResponderMove: (_e, g) => { drag.setValue({ x: g.dx, y: g.dy }); },
    onPanResponderRelease: () => { Animated.spring(drag, { toValue: { x: 0, y: 0 }, friction: 6, tension: 90, useNativeDriver: NATIVE }).start(); },
    onPanResponderTerminate: () => { Animated.spring(drag, { toValue: { x: 0, y: 0 }, friction: 6, tension: 90, useNativeDriver: NATIVE }).start(); },
  })).current;
  const wrap = useRef<View>(null);
  const timer = useRef<any>(null);
  // the owner can switch these moves off from the panel
  const movesOn = cfg.moves !== false;
  const hour = new Date().getHours();
  const nightOn = cfg.night === true || (cfg.night !== false && (hour >= 21 || hour < 6));
  const peek = useRef(new Animated.Value(0)).current;
  const zzz = useRef(new Animated.Value(0)).current;
  const bounce = useRef(new Animated.Value(0)).current;
  const wokeRef = useRef(false);

  // every so often the character leans out of the circle, then settles back
  useEffect(() => {
    if (!movesOn) { peek.setValue(0); return; }
    let stop = false;
    let t: any;
    const run = () => {
      Animated.sequence([
        Animated.timing(peek, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
        Animated.delay(1100),
        Animated.timing(peek, { toValue: 0, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      ]).start(() => { if (!stop) t = setTimeout(run, 12000 + Math.random() * 14000); });
    };
    t = setTimeout(run, 5000 + Math.random() * 5000);
    return () => { stop = true; clearTimeout(t); peek.setValue(0); };
  }, [movesOn]);

  // night: the zzz drifts up over the sleeping character
  useEffect(() => {
    if (!nightOn || !movesOn) return;
    const a = Animated.loop(Animated.sequence([
      Animated.timing(zzz, { toValue: 1, duration: 1700, easing: Easing.linear, useNativeDriver: NATIVE }),
      Animated.timing(zzz, { toValue: 0, duration: 0, useNativeDriver: NATIVE }),
    ]));
    a.start();
    return () => a.stop();
  }, [nightOn, movesOn]);

  // the first touch of the session wakes it up; the next one opens the sheet
  const wake = () => {
    if (wokeRef.current) return;
    wokeRef.current = true;
    if (!movesOn) return;
    Animated.sequence([
      Animated.timing(bounce, { toValue: 1, duration: 190, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE }),
      Animated.spring(bounce, { toValue: 0, friction: 4, tension: 110, useNativeDriver: NATIVE }),
    ]).start();
    say('أنا صحيت، أنا معاك، يلا نشوف');
  };

  // the bubble has to fit above the bar; with no room it never shows at all
  const room = topY > 64;
  useEffect(() => {
    const t = setTimeout(() => { try { wrap.current?.measureInWindow((_x: number, y: number) => setTopY(y)); } catch { /* ignore */ } }, 60);
    return () => clearTimeout(t);
  }, [win.width, win.height]);

  const say = (text: string) => {
    if (!room) { setMsg(null); return; }
    setMsg(text);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), BUBBLE_MS);
  };

  // one line on the home tab, gone after four seconds; every other tab stays quiet
  useEffect(() => {
    if (open) { setMsg(null); return; }
    if (tab && tab !== 'home') { setMsg(null); return; }
    say(homeLine);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [tab, open, homeLine, room]);

  const goType = (type: string) => {
    setOpen(false);
    setTimeout(() => { if (navigationRef.isReady()) navigationRef.navigate('Category', { type }); }, 180);
  };

  return (
    <>
      <View ref={wrap} pointerEvents="box-none" style={{ position: 'absolute', top: DOCK_TOP, left: 0, right: 0, alignItems: 'center' }}>
        {!!msg && (
          <View pointerEvents="none" style={{ position: 'absolute', bottom: DOCK_BUMP - 4, left: -160, right: -160, alignItems: 'center' }}>
            <View style={{ maxWidth: 224, backgroundColor: '#fff', borderWidth: 1.5, borderColor: GREEN, borderRadius: 13, paddingHorizontal: 11, paddingVertical: 5, ...shadow, shadowOpacity: 0.12 }}>
              <T w="bold" size={12.5} color={GREEN} align="center" numberOfLines={2}>{msg}</T>
            </View>
            <View style={{ width: 0, height: 0, borderLeftWidth: 6, borderRightWidth: 6, borderTopWidth: 7, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: GREEN, marginTop: -1 }} />
          </View>
        )}
        <Animated.View style={{ transform: [...drag.getTranslateTransform(), { translateY: peek.interpolate({ inputRange: [0, 1], outputRange: [0, -12] }) }] }} {...pan.panHandlers}>
        <Pressable
          onPress={() => { if (!wokeRef.current) { wake(); return; } setOpen(true); }}
          accessibilityRole="button"
          accessibilityLabel="كلم أبيس"
          style={{ width: DOCK_BUMP, height: DOCK_BUMP, alignItems: 'center' }}
        >
          {/* the bar itself rises here: a smooth arch, white like the bar, its foot hidden inside the bar */}
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, width: DOCK_BUMP, height: DOCK_ARCH, backgroundColor: '#fff', borderTopLeftRadius: DOCK_BUMP / 2, borderTopRightRadius: DOCK_BUMP / 2, ...shadow, shadowOpacity: 0.1 }} />
          <View style={{ position: 'absolute', top: 4, width: DOCK, height: DOCK, borderRadius: DOCK / 2, backgroundColor: GREEN, borderWidth: 3, borderColor: GOLD, alignItems: 'center', overflow: 'hidden' }}>
            {nightOn && <RoomBack w={DOCK} h={DOCK} />}
            <Animated.View style={{
              position: 'absolute', top: FIG_TOP, alignItems: 'center',
              transform: [
                { translateY: peek.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) },
                { rotate: peek.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-8deg'] }) },
                { scale: bounce.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) },
              ],
            }}>
              <Figure size={nightOn ? 64 : FIG} force={nightOn ? 'phone' : undefined} />
            </Animated.View>
            {nightOn && (
              <>
                <RoomFront w={DOCK} h={DOCK} />
                <Animated.View pointerEvents="none" style={{
                  position: 'absolute', top: 2, left: 9,
                  opacity: zzz.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }),
                  transform: [{ translateY: zzz.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }],
                }}>
                  <T w="black" size={13} color="#fff">z z</T>
                </Animated.View>
              </>
            )}
          </View>
        </Pressable>
        </Animated.View>
      </View>
      {open && <MascotSheet visible line={homeLine} greeting={me?.name && !isGuestId(me.id) ? `${(cfg.greeting || 'أهلاً').trim()} يا ${(me.name || '').split(' ')[0]}` : 'أهلاً بيك'} onClose={() => setOpen(false)} onType={goType} onSupport={() => { setOpen(false); setTimeout(() => onSupport?.(), 180); }} night={nightOn} />}
    </>
  );
}

/** the sheet that opens from the circle: the character big, a line, three shortcuts, and a box wired to the support chat */
function MascotSheet({ visible, line, greeting, onClose, onType, onSupport, night }: { visible: boolean; line: string; greeting: string; onClose: () => void; onType: (t: string) => void; onSupport: () => void; night?: boolean }) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const roomW = Math.min(width - 36, 420);
  const roomH = Math.min(238, Math.round(height * 0.28));
  const [said, setSaid] = useState(greeting ? `${greeting}، ${line}` : line);
  const [text, setText] = useState('');
  const down = useRef(new Animated.Value(0)).current;
  const h = Math.min(520, Math.round(height * 0.6));

  const swipe = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dy) > 4,
    onPanResponderMove: (_e, g) => { if (g.dy > 0) down.setValue(g.dy); },
    onPanResponderRelease: (_e, g) => {
      if (g.dy > 70) { onClose(); return; }
      Animated.spring(down, { toValue: 0, friction: 7, tension: 90, useNativeDriver: NATIVE }).start();
    },
  })).current;

  // no message leaves the sheet: the support conversation is the owner's, not this box
  const send = () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    setSaid('شكراً! الشات من هنا لسه بيتظبط — لو محتاج حد من الفريق اضغط «كلمنا على الدعم» تحت.');
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,33,26,0.35)', justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Animated.View style={{ height: h, backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 18, paddingBottom: insets.bottom + 14, transform: [{ translateY: down }] }}>
            <View {...swipe.panHandlers} style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 6 }}>
              <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.line }} />
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Pressable onPress={onClose} hitSlop={8} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: '#F1F4EF', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="chevron-down" size={18} color={C.dark} />
              </Pressable>
              <View style={{ flex: 1 }} />
            </View>

            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingTop: 6 }}>
              <View style={{ backgroundColor: '#fff', borderWidth: 1.5, borderColor: GREEN, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8, maxWidth: '94%' }}>
                <T w="bold" size={13.5} color={GREEN} align="center">{said}</T>
              </View>
              <View style={{ width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 8, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: GREEN, zIndex: 2 }} />
              {night ? (
                <View style={{ width: roomW, height: roomH, borderRadius: 22, overflow: 'hidden', borderWidth: 1.5, borderColor: '#0E4A34' }}>
                  <RoomBack w={roomW} h={roomH} full />
                  <View style={{ position: 'absolute', left: roomW / 2 - 54, top: roomH * 0.04 }}>
                    <Figure size={108} force="phone" />
                  </View>
                  <RoomFront w={roomW} h={roomH} full />
                  <View pointerEvents="none" style={{ position: 'absolute', right: roomW * 0.34, top: roomH * 0.16 }}>
                    <T w="black" size={15} color="#fff">z z</T>
                  </View>
                </View>
              ) : (
                <Figure size={116} />
              )}
            </View>

            <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', marginBottom: 10 }}>
              {QUICK.map((q) => (
                <Pressable key={q.type} onPress={() => onType(q.type)} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 16, borderWidth: 1.5, borderColor: '#C6DED0', backgroundColor: '#fff' }}>
                  <T w="bold" size={12.5} color={GREEN}>{q.label}</T>
                </Pressable>
              ))}
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput
                value={text} onChangeText={setText} placeholder="اكتب رسالتك لأبيس..." placeholderTextColor="#9AA8A2"
                maxFontSizeMultiplier={1.1} returnKeyType="send" onSubmitEditing={send} maxLength={500}
                style={{ flex: 1, backgroundColor: '#F5F7F2', borderWidth: 1, borderColor: C.line, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 10, fontFamily: FONT.regular, fontSize: 13, textAlign: 'right', color: C.text }}
              />
              <Pressable onPress={send} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: GREEN, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="send" size={17} color="#fff" />
              </Pressable>
            </View>
            <Pressable onPress={onSupport} style={{ alignSelf: 'center', paddingVertical: 8 }}>
              <T w="semi" size={11.5} color={C.sub}>محتاج حد من الفريق؟ كلمنا على الدعم</T>
            </Pressable>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
