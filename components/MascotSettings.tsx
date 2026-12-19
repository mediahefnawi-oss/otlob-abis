import React, { useEffect, useRef, useState } from 'react';
import { PanResponder, Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import { C, shadow } from '../lib/theme';
import { Card, Field, T, Toggle, Btn, toast } from './ui';
import { useStore, saveMascot } from '../lib/store';
import { ensureMascotPrefs, mascotPrefs, saveMascotPrefs, subscribeMascotPrefs } from '../lib/mascotPrefs';

/**
 * The owner's card for the customer's character: on/off, the word before the customer's name, the lines it says,
 * its size, where it stands (a small preview of the home screen he drags the character inside), how fast it walks,
 * and the hint of each screen. Everything lands in the settings (home-layout JSON, permission settings_home) and the
 * app reads it back from /api/settings, so nothing about the character stays written inside the code.
 */

const PREVIEW_W = 186;
const PREVIEW_H = 330;      // the preview stands for a ~420×900 phone screen
const SCALE = PREVIEW_H / 900;
const MIN_SIZE = 60, MAX_SIZE = 104;

const SPEEDS: [string, string][] = [['بطيء', 'slow'], ['عادي', 'normal'], ['سريع', 'fast']];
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
  // the device's own copy wins: the switches here work the moment the build installs, with no server deploy
  const [, bump] = useState(0);
  useEffect(() => { ensureMascotPrefs(); return subscribeMascotPrefs(() => bump((n) => n + 1)); }, []);
  const m: any = { ...mascotPrefs(), ...(db.settings.mascot || {}) };   // the server's values win; the phone fills the gaps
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
  const [placement, setPlacement] = useState<'header' | 'edge' | 'row' | 'dock'>(
    m.placement === 'edge' || m.placement === 'row' || m.placement === 'dock' ? m.placement : 'header',
  );
  const [frame, setFrame] = useState<'none' | 'disc' | 'ring'>(m.frame === 'disc' || m.frame === 'ring' ? m.frame : 'none');
  const [moves, setMoves] = useState<boolean>(m.moves !== false);
  const [dragOn, setDragOn] = useState<boolean>(m.drag !== false);
  const [stayOn, setStayOn] = useState<boolean>(m.stay !== false);
  const [staySec, setStaySec] = useState<number>(Number.isFinite(Number(m.staySec)) ? Math.max(1, Math.min(10, Math.round(Number(m.staySec)))) : 3);
  const [night, setNight] = useState<boolean>(m.night !== false);
  const [snow, setSnow] = useState<'off' | 'light' | 'medium' | 'heavy'>(
    m.snow === 'off' ? 'off' : m.snow === 'light' ? 'light' : m.snow === 'heavy' ? 'heavy' : 'medium',
  );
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
    const payload = {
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
      night,
      snow,
      placement,
      frame,
      drag: dragOn,
      stay: stayOn,
      staySec,
    };
    setBusy(true);
    // the phone keeps a mirror first, so the screen changes on the spot whatever the network does
    await saveMascotPrefs(payload);
    const r: any = await saveMascot(payload);
    setBusy(false);
    const kept = !!(r && r.ok && r.mascot && Object.prototype.hasOwnProperty.call(r.mascot, 'placement'));
    if (kept) toast('تم الحفظ على السيرفر — بيظهر على الموقع وأي موبايل', 'ok');
    else if (r && r.ok) toast('السيرفر لسه مش متحدّث، فاتحفظ على الموبايل. بعد تحديث السيرفر هيتحفظ للكل', 'err');
    else toast('مفيش اتصال بالسيرفر، اتحفظ على الموبايل لحد ما يرجع', 'err');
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

      {/* where she stands. Today's places stay exactly as they were; the header ones are new options beside them */}
      <View style={{ gap: 6 }}>
        <T w="bold" size={12.5}>مكان الشخصية</T>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Chip on={placement === 'header'} label="في الهيدر" onPress={() => setPlacement('header')} />
          <Chip on={placement === 'edge'} label="على حد الهيدر" onPress={() => setPlacement('edge')} />
          <Chip on={placement === 'row'} label="جنب البحث" onPress={() => setPlacement('row')} />
          <Chip on={placement === 'dock'} label="في شريط التابات" onPress={() => setPlacement('dock')} />
        </View>
        <T size={11} color={C.sub}>{placement === 'header'
          ? 'فوق شمال في الهيدر الأخضر، ورجليها على القوس الذهبي. شريط البحث بعرضه الكامل زي ما هو.'
          : placement === 'edge'
          ? 'واقفة على حد الهيدر جنب شريط البحث: نصها فوق الأخضر ورجليها على الشريط الفاتح. شريط البحث بعرضه الكامل.'
          : placement === 'row'
          ? 'جنب شريط البحث في نفس السطر، والشريط بيقصر شوية عشان تاخد مكانها. عمرها ما بتغطي الكلام المكتوب.'
          : 'جوه خانة في شريط التابات، والتابات الأربعة بيفضلوا زي ما هم.'}</T>
        {placement !== 'dock' && (
          <T size={11} color={C.sub}>الشكل القديم بتاع الشريط (القايمة/الشريط/العايمة) بيتطبق لما تختار «في شريط التابات» بس.</T>
        )}
      </View>

      {/* the frame around her: none, a pale disc, or a gold ring */}
      <View style={{ gap: 6 }}>
        <T w="bold" size={12.5}>الإطار حواليها</T>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip on={frame === 'none'} label="من غير" onPress={() => setFrame('none')} />
          <Chip on={frame === 'disc'} label="دايرة فاتحة" onPress={() => setFrame('disc')} />
          <Chip on={frame === 'ring'} label="حلقة ذهبية" onPress={() => setFrame('ring')} />
        </View>
      </View>

      {/* his switches for touching her: she follows the finger, waits where he let go, then goes home */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T w="bold" size={12.5}>السحب بالإيد</T>
          <T size={11} color={C.sub}>مفتوح: بتتبع صباعه في أي اتجاه جوّه الهيدر، ومقصوصة على الإطار: مش بتطلع بره الأخضر ولا بتغطي آخر القوس الذهبي.</T>
        </View>
        <Toggle value={dragOn} onValueChange={setDragOn} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T w="bold" size={12.5}>تقف مكانها بعد السحب</T>
          <T size={11} color={C.sub}>مفتوح: تفضل واقفة مكان ما سابها شوية وبعدين ترجع بزنبرك. مقفول: ترجع على طول.</T>
        </View>
        <Toggle value={stayOn} onValueChange={setStayOn} />
      </View>
      {stayOn && (
        <View style={{ gap: 4 }}>
          <T w="bold" size={12.5}>بتستنى كام ثانية قبل ما ترجع؟ {staySec} ثانية</T>
          <Slider value={staySec} min={1} max={10} onChange={setStaySec} />
        </View>
      )}

      {/* the truth about the server: the switches are saved, but the phone reads them only after the API is updated */}
      <View style={{ backgroundColor: '#FFF7E3', borderRadius: 12, padding: 10 }}>
        <T size={11} color="#7A5B00">الإعدادات بتتحفظ على السيرفر، فالموقع وأي موبايل تاني بيشوفوا نفس الشكل. الموبايل بيحتفظ بنسخة منها كمان لو النت قطع.</T>
      </View>

      {/* the small moves: a bob inside the bar, waking on the first touch. Everything stays inside the bar's box */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T w="bold" size={12.5}>الحركة جوّه الشريط</T>
          <T size={11} color={C.sub}>بتتحرك جوّه الخانة كل شوية وتصحى أول لمسة. كل حركة مقصوصة على حدود الشريط، مش بتطلع فوقه.</T>
        </View>
        <Toggle value={moves} onValueChange={setMoves} />
      </View>

      {/* the night mood is his switch now, not a rule of ours */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T w="bold" size={12.5}>الحركة بالليل</T>
          <T size={11} color={C.sub}>مفتوحة: تفضل بتتحرك بعد ٩ بالليل. مقفولة: تفضل واقفة من ٩ بالليل لـ٦ الصبح — القرار قرارك.</T>
        </View>
        <Toggle value={night} onValueChange={setNight} />
      </View>

      {/* snow lives inside the bar only */}
      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <T w="bold" size={12.5}>الثلج جوّه الشريط</T>
            <T size={11} color={C.sub}>بينزل جوّه الخانة حواليها وبس، مقصوص على حدود الشريط.</T>
          </View>
          <Toggle value={snow !== 'off'} onValueChange={(v) => setSnow(v ? 'medium' : 'off')} />
        </View>
        {snow !== 'off' && (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Chip on={snow === 'light'} label="خفيف" onPress={() => setSnow('light')} />
            <Chip on={snow === 'medium'} label="متوسط" onPress={() => setSnow('medium')} />
            <Chip on={snow === 'heavy'} label="كثيف" onPress={() => setSnow('heavy')} />
          </View>
        )}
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
