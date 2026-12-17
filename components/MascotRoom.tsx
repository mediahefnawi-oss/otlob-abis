import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * The character's bedroom at night: a tidy little room drawn with plain views so it stays sharp at any size.
 * The same scene serves the 96-point circle (simplified) and the sheet (the full room).
 * The character is never redrawn: his own pose images sit between the room behind him and the duvet in front.
 */

const NATIVE = Platform.OS !== 'web';

const WALL = ['#0B2E24', '#0D3A2B', '#071E18'] as const;
const WIN = ['#1D3E5C', '#0C2233'] as const;
const CREAM = '#EFE6D1';
const WOOD = '#3A2A1E';
const GOLD = '#F1BD31';

function WindowSnow({ w, h, count }: { w: number; h: number; count: number }) {
  const vals = useRef(Array.from({ length: count }, () => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = vals.map((v, i) => {
      const a = Animated.loop(Animated.sequence([
        Animated.delay(i * 420),
        Animated.timing(v, { toValue: 1, duration: 2600 + i * 300, easing: Easing.linear, useNativeDriver: NATIVE }),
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
          position: 'absolute', top: -3, left: (w / (count + 1)) * (i + 1) - 2,
          width: 2.5, height: 2.5, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.95)',
          transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, h + 4] }) }],
          opacity: v.interpolate({ inputRange: [0, 0.9, 1], outputRange: [0.95, 0.95, 0] }),
        }} />
      ))}
    </>
  );
}

export function RoomBack({ w, h, full }: { w: number; h: number; full?: boolean }) {
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
      Animated.timing(glow, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE }),
    ]));
    a.start();
    return () => a.stop();
  }, []);
  const bedTop = h * (full ? 0.60 : 0.66);
  const ww = w * (full ? 0.26 : 0.30);
  const wh = h * (full ? 0.30 : 0.28);
  const wx = w * 0.05;
  const wy = h * 0.06;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: w, height: h, overflow: 'hidden' }}>
      <LinearGradient colors={WALL as any} style={{ position: 'absolute', width: w, height: h }} />
      <Animated.View style={{
        position: 'absolute', right: -w * 0.05, top: h * 0.28, width: w * 0.62, height: w * 0.62,
        borderRadius: w, backgroundColor: GOLD, opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0.10, 0.18] }),
      }} />
      <View style={{ position: 'absolute', left: wx, top: wy, width: ww, height: wh, borderRadius: w * 0.03, overflow: 'hidden', borderWidth: Math.max(1.5, w * 0.016), borderColor: '#143726' }}>
        <LinearGradient colors={WIN as any} style={{ position: 'absolute', width: ww, height: wh }} />
        <WindowSnow w={ww} h={wh} count={full ? 6 : 4} />
        <View style={{ position: 'absolute', right: ww * 0.16, top: wh * 0.16, width: ww * 0.20, height: ww * 0.20, borderRadius: ww, backgroundColor: '#F4EFDD' }} />
        <View style={{ position: 'absolute', left: ww / 2 - Math.max(1, w * 0.008), top: 0, width: Math.max(2, w * 0.015), height: wh, backgroundColor: '#143726' }} />
        <View style={{ position: 'absolute', top: wh / 2 - Math.max(1, h * 0.008), left: 0, height: Math.max(2, h * 0.014), width: ww, backgroundColor: '#143726' }} />
      </View>
      {full && (
        <>
          <View style={{ position: 'absolute', left: wx - w * 0.035, top: wy - h * 0.03, width: w * 0.045, height: wh + h * 0.09, borderRadius: w * 0.02, backgroundColor: '#0E4A34' }} />
          <View style={{ position: 'absolute', left: wx + ww - w * 0.01, top: wy - h * 0.03, width: w * 0.045, height: wh + h * 0.09, borderRadius: w * 0.02, backgroundColor: '#0E4A34' }} />
          <View style={{ position: 'absolute', left: wx + ww + w * 0.06, top: wy + h * 0.02, width: w * 0.10, height: h * 0.11, borderRadius: 3, borderWidth: 2, borderColor: '#1E4433', backgroundColor: '#123A2C' }} />
        </>
      )}
      <View style={{ position: 'absolute', right: w * 0.01, top: bedTop - h * 0.13, width: w * 0.25, height: Math.max(3, h * 0.045), borderRadius: w * 0.015, backgroundColor: WOOD }} />
      <View style={{ position: 'absolute', right: w * 0.045, top: bedTop - h * 0.30, width: w * 0.17, height: h * 0.13, borderTopLeftRadius: w * 0.09, borderTopRightRadius: w * 0.09, backgroundColor: GOLD }} />
      <View style={{ position: 'absolute', right: w * 0.122, top: bedTop - h * 0.17, width: Math.max(2, w * 0.012), height: h * 0.04, backgroundColor: '#C99A12' }} />
      <View style={{ position: 'absolute', left: w * (full ? 0.04 : 0), top: bedTop - h * (full ? 0.24 : 0.12), width: w * (full ? 0.68 : 1), height: h * (full ? 0.28 : 0.14), borderTopLeftRadius: w * 0.06, borderTopRightRadius: w * 0.06, backgroundColor: WOOD }} />
      <View style={{ position: 'absolute', left: w * (full ? 0.09 : 0.07), top: bedTop - h * 0.19, width: w * (full ? 0.19 : 0.26), height: h * 0.15, borderRadius: w * 0.06, backgroundColor: '#F7F3E7' }} />
    </View>
  );
}

export function RoomFront({ w, h, full }: { w: number; h: number; full?: boolean }) {
  const bedTop = h * (full ? 0.60 : 0.66);
  const bedH = h - bedTop;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, bottom: 0, width: w, height: bedH }}>
      <View style={{ position: 'absolute', left: -w * 0.02, bottom: 0, width: w * 1.04, height: bedH, borderTopLeftRadius: w * 0.06, borderTopRightRadius: w * 0.06, backgroundColor: CREAM }} />
      <View style={{ position: 'absolute', left: -w * 0.02, top: bedH * 0.16, width: w * 1.04, height: Math.max(1.5, h * 0.010), backgroundColor: '#D9CDB2' }} />
      <View style={{ position: 'absolute', left: -w * 0.02, top: 0, width: w * 1.04, height: bedH * 0.16, borderTopLeftRadius: w * 0.10, borderTopRightRadius: w * 0.10, backgroundColor: '#F7F3E7' }} />
      <View style={{ position: 'absolute', left: -w * 0.02, bottom: 0, width: w * 1.04, height: bedH * 0.34, backgroundColor: GOLD, opacity: 0.94 }} />
      <View style={{ position: 'absolute', left: -w * 0.02, bottom: bedH * 0.34, width: w * 1.04, height: Math.max(1.5, h * 0.010), backgroundColor: '#C99A12' }} />
      {full && (
        <View style={{ position: 'absolute', left: w * 0.10, bottom: -bedH * 0.06, width: w * 0.80, height: bedH * 0.12, borderRadius: bedH * 0.08, backgroundColor: '#0F3A2C', opacity: 0.9 }} />
      )}
    </View>
  );
}
