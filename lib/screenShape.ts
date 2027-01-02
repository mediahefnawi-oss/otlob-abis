/**
 * شكل الشاشات اللي المالك بيختاره من اللوحة: لون الهيدر وشكل أيقوناته.
 * بيتقرأ من settings.screens اللي جاي من السيرفر، وفي المعاينة بس بيتغيّر من الرابط (?hdr=light&ic=round).
 * الموديول ده مالوش hooks عشان أي مكوّن يقدر يقرأه من غير ما يلف على الستور.
 */
export type HeaderStyle = 'dark' | 'green' | 'light' | 'gold';
export type IconShape = 'square' | 'round';
export type CardShape = 'soft' | 'line' | 'flat';

export const CARD_STYLES: { id: CardShape; name: string; hint: string }[] = [
  { id: 'soft', name: 'ظل ناعم', hint: 'الشكل الحالي' },
  { id: 'line', name: 'إطار رفيع', hint: 'بدون ظل' },
  { id: 'flat', name: 'مسطّح', hint: 'خلفية فاتحة' },
];

export const HEADER_STYLES: { id: HeaderStyle; name: string }[] = [
  { id: 'dark', name: 'غامق ودهبي' },
  { id: 'green', name: 'أخضر' },
  { id: 'light', name: 'أبيض فاتح' },
  { id: 'gold', name: 'دهبي' },
];

const DEFAULTS = { header: 'dark' as HeaderStyle, icons: 'square' as IconShape, cards: 'soft' as CardShape };
let cur: { header: HeaderStyle; icons: IconShape; cards: CardShape; per: Record<string, HeaderStyle>; cardsPer: Record<string, CardShape> } = { ...DEFAULTS, per: {}, cardsPer: {} };
let route = ''; // the screen we are on right now (set by the navigator)

/** the screens the owner can give their own header colour */
export const SHAPE_SCREENS: { key: string; name: string }[] = [
  { key: 'Home', name: 'الرئيسية' },
  { key: 'Category', name: 'التصنيف' },
  { key: 'Provider', name: 'المتجر' },
  { key: 'Cart', name: 'السلة' },
  { key: 'OrderDetail', name: 'تفاصيل الطلب' },
  { key: 'Notifications', name: 'التنبيهات' },
  { key: 'Profile', name: 'حسابي' },
];

const watchers = new Set<() => void>();

export function setRouteName(name: string) {
  if (route === (name || '')) return;
  route = name || '';
  watchers.forEach((w) => { try { w(); } catch { /* a watcher is gone */ } });
}

/** re-render the header when the screen changes, so its own colour applies straight away */
export function watchRoute(cb: () => void) {
  watchers.add(cb);
  return () => { watchers.delete(cb); };
}

export function routeName() {
  return route;
}

export function screenShape() {
  return cur;
}

/** the header colour for a screen: its own choice, or the general one */
export function resolveHeader(name: string) {
  const p = previewScreenShape();
  const per = (p && p.per) || cur.per || {};
  const own = (per as any)[name];
  if (own && HEADER_STYLES.some((h) => h.id === own)) return own as HeaderStyle;
  return currentShape().header;
}

/** called whenever the settings arrive (and by the admin editor after a save) */
export function setScreenShape(screens: any) {
  const s = screens && typeof screens === 'object' ? screens : {};
  const header = (HEADER_STYLES.some((h) => h.id === s.header) ? s.header : DEFAULTS.header) as HeaderStyle;
  const icons = (s.icons === 'round' || s.icons === 'square' ? s.icons : DEFAULTS.icons) as IconShape;
  const per: Record<string, HeaderStyle> = {};
  if (s.per && typeof s.per === 'object' && !Array.isArray(s.per)) {
    for (const k of Object.keys(s.per).slice(0, 40)) {
      if (/^[A-Za-z]{1,24}$/.test(k) && HEADER_STYLES.some((h) => h.id === s.per[k])) per[k] = s.per[k];
    }
  }
  const cards = (CARD_STYLES.some((c) => c.id === s.cards) ? s.cards : DEFAULTS.cards) as CardShape;
  const cardsPer: Record<string, CardShape> = {};
  if (s.cardsPer && typeof s.cardsPer === 'object' && !Array.isArray(s.cardsPer)) {
    for (const k of Object.keys(s.cardsPer).slice(0, 40)) {
      if (/^[A-Za-z]{1,24}$/.test(k) && CARD_STYLES.some((c) => c.id === s.cardsPer[k])) cardsPer[k] = s.cardsPer[k];
    }
  }
  cur = { header, icons, cards, per, cardsPer };
  return cur;
}

/** preview only: the owner (or the agent showing him) can try a shape from the link without saving anything */
export const previewCardsPer: Record<string, CardShape> = {};

export function previewScreenShape() {
  if (process.env.EXPO_PUBLIC_PREVIEW_THEMES !== '1') return null;
  try {
    if (typeof window === 'undefined') return null;
    const q = new URLSearchParams(window.location.search);
    const hdr = q.get('hdr');
    const ic = q.get('ic');
    const cards = q.get('cards');
    const cperRaw = q.get('cper');
    if (cperRaw) for (const part of cperRaw.split(',')) { const [k, v] = part.split(':'); if (k && v && (v === 'soft' || v === 'line' || v === 'flat')) (previewCardsPer as any)[k.trim()] = v.trim(); }
    const perRaw = q.get('per');
    const per: Record<string, string> = {};
    if (perRaw) for (const part of perRaw.split(',')) { const [k, v] = part.split(':'); if (k && v) per[k.trim()] = v.trim(); }
    const cardsQ = q.get('cards');
    if (!hdr && !ic && !cardsQ && !Object.keys(per).length) return null;
    return { header: hdr || undefined, icons: ic || undefined, cards: cardsQ || undefined, per: Object.keys(per).length ? per : undefined };
  } catch {
    return null;
  }
}

/** what the UI should draw: the saved shape, with the preview override on top */
/** the card look for a screen: its own choice, or the general one */
export function resolveCards(name: string) {
  const p = previewScreenShape();
  const own = (p && previewCardsPer[name]) || cur.cardsPer[name];
  if (own) return own as CardShape;
  if (p && p.cards && (p.cards === 'soft' || p.cards === 'line' || p.cards === 'flat')) return p.cards as CardShape;
  return cur.cards as CardShape;
}

export function currentShape() {
  const p = previewScreenShape();
  if (!p) return { header: cur.header, icons: cur.icons, cards: cur.cards };
  return {
    header: (p.header && HEADER_STYLES.some((h) => h.id === p.header) ? p.header : cur.header) as HeaderStyle,
    icons: (p.icons === 'round' || p.icons === 'square' ? p.icons : cur.icons) as IconShape,
    cards: cur.cards,
  };
}

/** the header palette for a style: background, title, subtitle and the tint of its icon buttons */
export function headerPalette(style: HeaderStyle) {
  if (style === 'green') return { bg: '#0E7A4F', title: '#FFFFFF', sub: 'rgba(255,255,255,.85)', iconColor: '#FFFFFF', iconBg: 'rgba(255,255,255,.16)', line: 'transparent' };
  if (style === 'light') return { bg: '#FFFFFF', title: '#0B2B20', sub: '#5B6B65', iconColor: '#0B2B20', iconBg: 'rgba(0,0,0,.06)', line: '#E6EAE4' };
  if (style === 'gold') return { bg: '#F2B51D', title: '#0B2B20', sub: 'rgba(0,0,0,.65)', iconColor: '#0B2B20', iconBg: 'rgba(0,0,0,.10)', line: 'transparent' };
  return { bg: '#00211A', title: '#F2B51D', sub: '#C9D8D2', iconColor: '#FFFFFF', iconBg: 'rgba(255,255,255,.12)', line: 'transparent' };
}
