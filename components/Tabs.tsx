import React, { ReactNode, useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, shadow } from '../lib/theme';
import { T, Icon } from './ui';
import { useWide, setNav, setActiveTab } from '../lib/wide';
import { useStore } from '../lib/store';
import { MASCOT_BAND } from './Mascot';
import { MascotDock, DOCK_BUMP, DOCK_AIR } from './MascotDock';
import { useMascotCfg } from './MascotHome';

export interface TabDef {
  key: string;
  label: string;
  icon: string;
  badge?: number;
  hidden?: boolean; // kept reachable through go() but not drawn in the bar
  render: (go: (k: string) => void) => ReactNode;
}

export function TabHost({ tabs, initial, center }: { tabs: TabDef[]; initial?: string; center?: string }) {
  const insets = useSafeAreaInsets();
  const [active, setActive] = useState(initial || tabs[0].key);
  const [visited, setVisited] = useState<string[]>([initial || tabs[0].key]);
  const go = (k: string) => {
    setActive(k);
    setVisited((v) => (v.includes(k) ? v : [...v, k]));
  };
  const wide = useWide();
  const pill = tabs[0]?.key === 'home'; // the customer's bar: a floating capsule with a green active tab
  // the character stands in an empty strip above the bar, so no screen content is drawn under it
  const mc = useMascotCfg().m as any;   // the device's own settings first, the server's behind them
  const mascotOn = !wide && pill && mc.enabled !== false;
  // three ways the owner can show the character: inside the tab bar (a notch around it), an empty strip, or floating
  const mode: string = mc.mode === 'float' || mc.mode === 'band' ? mc.mode : 'dock';
  const place: string = mc.place === 'all' ? 'all' : 'home'; // home tab only, or every tab that shows the bar
  // where the owner put her: the header placements live on the home screen, so the bar only carries her in the dock one
  const where = mc.placement === 'dock' ? 'dock' : mc.placement === 'edge' ? 'edge' : mc.placement === 'row' ? 'row' : 'header';
  const dock = mascotOn && mode === 'dock' && where === 'dock' && (place === 'all' || active === 'home');
  const band = mascotOn && mode === 'band' ? MASCOT_BAND : 0;
  // computer view: publish the tabs so the side menu can show them (the bottom bar is hidden then)
  useEffect(() => {
    setActiveTab(active); // the character knows which tab the customer is on
    if (!wide) { setNav(null); return; }
    setNav({ items: tabs.map((t) => ({ key: t.key, label: t.label, icon: t.icon, badge: t.badge })), active, go });
  });
  useEffect(() => () => { setNav(null); setActiveTab(null); }, []);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {/* the page runs to the bar's edge: no panel and no lighter band, only the bubble's own strip stays clear */}
      <View style={{ flex: 1 }}>
        {tabs.map((t) =>
          visited.includes(t.key) ? (
            <View key={t.key} style={{ flex: 1, display: t.key === active ? 'flex' : 'none' }}>
              {t.render(go)}
            </View>
          ) : null
        )}
      </View>
      {!wide && pill && (
        <View style={{ paddingHorizontal: 10, paddingTop: 4 + band, paddingBottom: Math.max(insets.bottom, 10) }}>
          {dock && (
            <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: '100%', height: 86 }}>
              <LinearGradient colors={['rgba(243,244,238,0)', 'rgba(243,244,238,0.85)', '#F3F4EE']} locations={[0, 0.55, 1]} style={{ flex: 1 }} />
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 30, padding: dock ? 8 : 6, gap: 4, ...shadow }}>
            {tabs.filter((t) => !t.hidden).map((t, i) => {
              const a = t.key === active;
              // the centre tab (the cart in the owner's home themes) is a raised circle, the other tabs sit around it
              if (center && t.key === center) {
                return (
                  <Pressable key={t.key} onPress={() => go(t.key)} style={{ width: 66, alignItems: 'center', marginTop: -24 }}>
                    <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff', ...shadow }}>
                      <Icon name={t.icon} size={25} color="#fff" />
                      {!!t.badge && (
                        <View style={{ position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
                          <T w="bold" size={9.5} color="#fff" align="center">{t.badge}</T>
                        </View>
                      )}
                    </View>
                    <T w="bold" size={10.5} color={a ? C.dark : C.sub} align="center" style={{ marginTop: 2 }}>{t.label}</T>
                  </Pressable>
                );
              }
              // the dock keeps the middle of the bar for the circle, so the four tabs sit on either side of it
              const gap = dock && !center && i === 2 ? <View key="dock-gap" style={{ width: DOCK_BUMP + 8 }} /> : null;
              return (
                <React.Fragment key={t.key}>
                {gap}
                <Pressable onPress={() => go(t.key)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingVertical: dock ? 11 : 9, borderRadius: 24, backgroundColor: a ? C.dark : 'transparent' }}>
                  <View>
                    <Icon name={a ? t.icon : t.icon + '-outline'} size={24} color={a ? C.gold : C.sub} />
                    {!!t.badge && (
                      <View style={{ position: 'absolute', top: -5, right: -9, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
                        <T w="bold" size={9.5} color="#fff" align="center">{t.badge}</T>
                      </View>
                    )}
                  </View>
                  <T w={a ? 'bold' : 'semi'} size={11.5} color={a ? '#fff' : C.sub} align="center" numberOfLines={1}>{t.label}</T>
                </Pressable>
                </React.Fragment>
              );
            })}
          </View>
          {dock && <MascotDock onSupport={() => go('support')} />}
        </View>
      )}
      {!wide && !pill && <View
        style={{
          flexDirection: 'row', backgroundColor: '#fff', paddingTop: 8, paddingBottom: Math.max(insets.bottom, 8),
          borderTopLeftRadius: 24, borderTopRightRadius: 24, ...shadow, shadowOffset: { width: 0, height: -3 }, paddingHorizontal: 6,
        }}
      >
        {tabs.filter((t) => !t.hidden).map((t) => {
          const a = t.key === active;
          return (
            <Pressable key={t.key} onPress={() => go(t.key)} style={{ flex: 1, alignItems: 'center', gap: 2, paddingVertical: 2 }}>
              <View
                style={{
                  width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: a ? C.dark : 'transparent',
                }}
              >
                <Icon name={a ? t.icon : t.icon + '-outline'} size={20} color={a ? C.gold : C.sub} />
                {!!t.badge && (
                  <View style={{ position: 'absolute', top: -3, right: 2, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
                    <T w="bold" size={9.5} color="#fff" align="center">{t.badge}</T>
                  </View>
                )}
              </View>
              <T w={a ? 'bold' : 'semi'} size={10.5} color={a ? C.dark : C.sub} align="center">{t.label}</T>
            </Pressable>
          );
        })}
      </View>}
    </View>
  );
}
