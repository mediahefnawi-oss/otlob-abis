import React, { useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { C, shadow } from '../lib/theme';
import { Card, Field, T, Toggle, Btn, toast } from './ui';
import { useStore, saveMascot } from '../lib/store';

/**
 * The owner's card for the customer's character: on/off, the word before the customer's name, the lines it says,
 * its size, where it stands (a small preview of the home screen he drags the character inside), how fast it walks,
 * and the hint of each screen. Everything lands in the settings (home-layout JSON, permission settings_home) and the
 * app reads it back from /api/settings, so nothing about the character stays written inside the code.
 */

const PREVIEW_W = 186;
const PREVIEW_H = 330;      // the preview stands for a ~420×900 phone screen
const SCALE = PREVIEW_H / 900;
const MIN_SIZE = 60, MAX_SIZE = 120;

const SPEEDS: [string, string][] = [['بطيء', 'slow'], ['عادي', 'normal'], ['سريع', 'fast']];
const THEME_LABEL: Record<string, string> = { ramadan: 'رمضان', fitr: 'عيد الفطر', adha: 'عيد الأضحى' };
const THEME_PLACEHOLDER: Record<string, string> = { ramadan: 'كل عام وانت بخير يا أحمد', fitr: 'عيد سعيد عليك يا أحمد', adha: 'كل سنة وانت طيب يا أحمد' };
const pose = require('../assets/mascot/pose_1.webp');

const Chip = ({ on, label, onPress }: { on: boolean; label: string; onPress: () => void }) => (
  <Pressable onPress={onPress} style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: on ? C.dark : '#fff', borderWidth: 1, borderColor: on ? C.dark : C.line }}>
    <T w="bold" size={12.5} color={on ? C.gold : C.sub}>{label}</T>
  </Pressable>
);

/** A plain slider (no extra library): drag the knob, the value follows between min and max. */
function Slider({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  const [w, setW] = useState(0);
  const width = useRef(0);
  const pick = (x: number) => {
    const p = Math.min(1, Math.max(0, x / Math.max(1, width.current)));
    onChange(Math.round(min + p * (max - min)));
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => pick(e.nativeEvent.locationX),
    onPanResponderMove: (e) => pick(e.nativeEvent.locationX),
  })).current;
  const p = (value - min) / Math.max(1, max - min);
  return (
    <View
      {...pan.panHandlers}
      onLayout={(e) => { width.current = e.nativeEvent.layout.width; setW(e.nativeEvent.layout.width); }}
      style={{ height: 34, justifyContent: 'center' }}
    >
      <View style={{ height: 6, borderRadius: 3, backgroundColor: C.line }} />
      <View style={{ position: 'absolute', height: 6, borderRadius: 3, backgroundColor: C.dark, width: Math.max(0, p * (w || 1)) }} />
      <View style={{ position: 'absolute', left: Math.max(0, Math.min((w || 1) - 18, p * (w || 1) - 9)), width: 18, height: 18, borderRadius: 9, backgroundColor: C.gold, borderWidth: 2, borderColor: C.dark }} />
    </View>
  );
}

export function MascotSettings() {
  const { db } = useStore();
  const m: any = db.settings.mascot || {};
  const [on, setOn] = useState(m.enabled !== false);
  const [mode, setMode] = useState<'dock' | 'band' | 'float'>(m.mode === 'float' ? 'float' : m.mode === 'band' ? 'band' : 'dock');
  const [place, setPlace] = useState<'home' | 'all'>(m.place === 'all' ? 'all' : 'home');
  const [greet, setGreet] = useState<string>(m.greeting || 'أهلاً');
  const [size, setSize] = useState<number>(Number(m.size) || 68);
  const [posX, setPosX] = useState<number>(Number.isFinite(Number(m.posX)) ? Number(m.posX) : 18);
  const [posY, setPosY] = useState<number>(Number.isFinite(Number(m.posY)) ? Number(m.posY) : 87);
  const [speed, setSpeed] = useState<string>(m.speed || 'normal');
  const [lines, setLines] = useState<string>((Array.isArray(m.lines) && m.lines.length ? m.lines : []).join('\n'));
  const [tips, setTips] = useState<string>(Object.entries(m.tips || {}).map(([k, v]) => `${k}: ${v}`).join('\n'));
  const [moves, setMoves] = useState<boolean>(m.moves === true);
  const [theme, setTheme] = useState<string>(typeof m.theme === 'string' ? m.theme : '');
  const [themeLines, setThemeLines] = useState<Record<string, string>>(() => {
    const src: any = m.themeLines || {};
    const out: Record<string, string> = {};
    Object.keys(src).forEach((k) => { out[k] = Array.isArray(src[k]) ? src[k].join('\n') : String(src[k] || ''); });
    return out;
  });
  const [busy, setBusy] = useState(false);

  // dragging the character inside the preview sets its spot on the real screen
  const drag = useRef({ x: 0, y: 0 });
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: () => { drag.current = { x: posX, y: posY }; },
    onPanResponderMove: (_e, g) => {
      const nx = Math.min(96, Math.max(4, drag.current.x + (g.dx / PREVIEW_W) * 100));
      const ny = Math.min(96, Math.max(4, drag.current.y + (g.dy / PREVIEW_H) * 100));
      setPosX(Math.round(nx));
      setPosY(Math.round(ny));
    },
  })).current;

  const save = async () => {
    const tipsObj: Record<string, string> = {};
    tips.split('\n').map((l) => l.trim()).filter(Boolean).forEach((l) => {
      const i = l.indexOf(':');
      if (i > 0) tipsObj[l.slice(0, i).trim()] = l.slice(i + 1).trim();
    });
    setBusy(true);
    const r = await saveMascot({
      enabled: on,
      mode,
      place,
      greeting: greet.trim(),
      size,
      posX,
      posY,
      speed: speed as any,
      lines: lines.split('\n').map((x) => x.trim()).filter(Boolean),
      tips: tipsObj,
      moves,
      theme,
      themeLines: Object.fromEntries(
        Object.entries(themeLines)
          .map(([k, v]) => [k, String(v).split('\n').map((x) => x.trim()).filter(Boolean)])
          .filter(([, v]: any) => v.length)
      ),
    } as any);
    setBusy(false);
    toast(r.ok ? 'تم حفظ إعدادات الشخصية' : (r as any).error || 'تعذر الحفظ', r.ok ? 'ok' : 'err');
  };

  const pw = Math.round(size * SCALE);

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T w="black" size={15}>شخصية الصفحة الرئيسية</T>
          <T size={11.5} color={C.sub}>ترحب بالعميل باسمه، تقترح مطاعم، وتوجهه في كل شاشة</T>
        </View>
        <Toggle value={on} onValueChange={setOn} />
      </View>

      {/* the playful moves: leaning out of the circle, the night look, waking on the first touch */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T w="bold" size={12.5}>حركات الشخصية</T>
          <T size={11} color={C.sub}>تطلع بره الدايرة كل شوية، وتصحى أول لمسة. وضع الليل (تلج وغطا) بيشتغل لوحده من ٩ بالليل لـ٦ الصبح.</T>
        </View>
        <Toggle value={moves} onValueChange={setMoves} />
      </View>

      {/* how it shows: a small empty strip at the bottom (nothing is ever covered), or floating over the content */}
      <View style={{ gap: 6 }}>
        <T w="bold" size={12.5}>طريقة العرض</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip on={mode === 'dock'} label="جوه القايمة" onPress={() => setMode('dock')} />
          <Chip on={mode === 'float'} label="عايمة" onPress={() => setMode('float')} />
          <Chip on={mode === 'band'} label="شريط" onPress={() => setMode('band')} />
        </View>
        <T size={11} color={C.sub}>{mode === 'dock'
          ? 'دايرة ٩٦ جوه شريط التابات، والشريط بيرتفع حواليها: التابات الأربعة زي ما هي، والشخصية جزء من القايمة. الضغط عليها بيفتح شيت فيه الشخصية والشات.'
          : mode === 'band'
          ? 'شريط فاضي ٧٢ نقطة فوق شريط التابات: الشخصية مش بتغطي أي كلام، والشاشة بتخسر ٧٢ نقطة من تحت.'
          : 'بتطفو فوق المحتوى: الشاشة بارتفاعها الكامل، وممكن تعدي فوق الكروت وهي بتتحرك.'}</T>
      </View>


      {/* the room's occasion theme: the same room and layout, only the decor changes */}
      <View style={{ gap: 6 }}>
        <T w="bold" size={12.5}>ثيم الغرفة</T>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Chip on={theme === ''} label="عادي" onPress={() => setTheme('')} />
          <Chip on={theme === 'ramadan'} label="رمضان" onPress={() => setTheme('ramadan')} />
          <Chip on={theme === 'fitr'} label="عيد الفطر" onPress={() => setTheme('fitr')} />
          <Chip on={theme === 'adha'} label="عيد الأضحى" onPress={() => setTheme('adha')} />
        </View>
        <T size={11} color={C.sub}>بيغيّر ديكور الأوضة في الهيدر بس: نفس التوزيع واللوجو والحساب، والشخصية بتفضل في مكانها.</T>
        {theme ? (
          <>
            <Field
              label={`جمل ثيم ${THEME_LABEL[theme] || theme} (كل جملة في سطر — اختياري)`}
              value={themeLines[theme] || ''}
              onChangeText={(v) => setThemeLines({ ...themeLines, [theme]: v })}
              multiline
              icon="chatbubble-ellipses"
              placeholder={THEME_PLACEHOLDER[theme] || 'عايز تاكل إيه النهاردة؟'}
            />
            <T size={11} color={C.sub} style={{ marginTop: -6 }}>لو سِبته فاضي، الشخصية بتقول الجمل العامة اللي فوق. الكلام نص في الإعدادات — مش متثبت في أي صورة.</T>
          </>
        ) : null}
      </View>

      {/* where it shows: the home tab only, or every tab that carries the bar */}
      <View style={{ gap: 6 }}>
        <T w="bold" size={12.5}>مكان الظهور</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip on={place === 'home'} label="الرئيسية بس" onPress={() => setPlace('home')} />
          <Chip on={place === 'all'} label="كل الشاشات" onPress={() => setPlace('all')} />
        </View>
        <T size={11} color={C.sub}>{place === 'all'
          ? 'الشخصية موجودة في أي شاشة فيها الشريط (الرئيسية، طلباتي، الدعم، حسابي) وبتفضل في مكانها وانت بتنتقل.'
          : 'بتظهر في الرئيسية بس. في باقي الشاشات بتختفي والشريط بيرجع عادي من غير الانحناءة.'}</T>
      </View>

      {/* the preview: drag the character to the exact spot, the same spot the customer sees */}
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View
          style={{
            width: PREVIEW_W, height: PREVIEW_H, borderRadius: 18, backgroundColor: C.bg, borderWidth: 1, borderColor: C.line,
            overflow: 'hidden',
          }}
        >
          <View style={{ height: 46, backgroundColor: C.dark }} />
          <View style={{ height: 16, margin: 8, borderRadius: 8, backgroundColor: '#fff' }} />
          <View style={{ flexDirection: 'row', gap: 6, paddingHorizontal: 8 }}>
            {[0, 1, 2].map((i) => <View key={i} style={{ flex: 1, height: 34, borderRadius: 8, backgroundColor: '#fff' }} />)}
          </View>
          <View style={{ margin: 8, height: 90, borderRadius: 12, backgroundColor: '#fff' }} />
          <View {...pan.panHandlers} style={{ position: 'absolute', left: PREVIEW_W - (posX / 100) * PREVIEW_W - pw, top: Math.min((posY / 100) * PREVIEW_H - pw / 2, PREVIEW_H - 26 - pw), width: pw, height: pw }}>
            <Image source={pose} style={{ width: pw, height: pw }} contentFit="contain" />
          </View>
          <View style={{ position: 'absolute', bottom: 0, left: 8, right: 8, height: 26, borderRadius: 13, backgroundColor: '#fff', ...shadow }} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <T w="bold" size={12.5}>اسحب الشخصية في الشاشة الصغيرة</T>
          <T size={11} color={C.sub}>مكانها على الشاشة: {posX}% عرض • {posY}% ارتفاع</T>
          <T size={11} color={C.sub}>حجمها: {size} نقطة</T>
          <View style={{ marginTop: 6 }}>
            <Slider value={size} min={MIN_SIZE} max={MAX_SIZE} onChange={setSize} />
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable onPress={() => setSize(68)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9, backgroundColor: C.bg }}><T size={11} color={C.sub}>صغير</T></Pressable>
            <Pressable onPress={() => setSize(92)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9, backgroundColor: C.bg }}><T size={11} color={C.sub}>متوسط</T></Pressable>
            <Pressable onPress={() => setSize(112)} style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9, backgroundColor: C.bg }}><T size={11} color={C.sub}>كبير</T></Pressable>
          </View>
        </View>
      </View>

      <Field label="كلمة الترحيب (قبل اسم العميل)" value={greet} onChangeText={setGreet} placeholder="أهلاً" icon="happy" />
      <T size={11} color={C.sub} style={{ marginTop: -6 }}>تظهر «{greet.trim() || 'أهلاً'} يا أحمد» للعميل المسجّل، و«أهلاً بيك» للضيف.</T>

      <Field label="الجمل اللي بتقولها (كل جملة في سطر)" value={lines} onChangeText={setLines} multiline icon="chatbubble-ellipses" placeholder={'عايز تاكل إيه النهاردة؟'} />

      <View style={{ gap: 6 }}>
        <T w="bold" size={13}>سرعة المشي</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {SPEEDS.map(([l, v]) => <Chip key={v} label={l} on={speed === v} onPress={() => setSpeed(v)} />)}
        </View>
      </View>

      <Field label="تلميح كل شاشة (اسم الشاشة: النص)" value={tips} onChangeText={setTips} multiline icon="navigate" placeholder={'Provider: دوس على الصنف اللي يعجبك\nCart: راجع طلبك وكمّل\nOrderDetail: طلبك في الطريق'} />
      <T size={11} color={C.sub} style={{ marginTop: -6 }}>أسماء الشاشات: Provider (المطعم) • Category • Cart • OrderDetail • Market • Booking • RequestOrder • CustomOrder • Trips. أي سطر سايبه فاضي بياخد الافتراضي.</T>

      <Btn title={busy ? 'جاري الحفظ…' : 'حفظ إعدادات الشخصية'} icon="checkmark" onPress={() => { if (!busy) save(); }} />
    </Card>
  );
}
