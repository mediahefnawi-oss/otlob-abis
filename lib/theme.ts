export const C = {
  bg: '#F3F4EE',
  dark: '#00211A',
  dark2: '#04302A',
  dark3: '#0B4136',
  green: '#0E7A4F',
  greenSoft: '#E2F3EA',
  gold: '#F2B51D',
  goldDeep: '#C98F0A',
  goldSoft: '#FFF3CF',
  card: '#FFFFFF',
  text: '#0B1F1A',
  sub: '#6B7A74',
  line: '#E4E8E2',
  red: '#D64545',
  redSoft: '#FDE8E8',
  blue: '#2F7DD1',
  blueSoft: '#E4F0FC',
  orange: '#EE8A2B',
  orangeSoft: '#FFEBD6',
  white: '#FFFFFF',
};

export const R = { sm: 10, md: 16, lg: 22, xl: 28 };

export const shadow = {
  shadowColor: '#00211A',
  shadowOpacity: 0.1,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};

export const FONT = {
  regular: 'Cairo_400Regular',
  semi: 'Cairo_600SemiBold',
  bold: 'Cairo_700Bold',
  black: 'Cairo_800ExtraBold',
};

/**
 * Colour themes chosen by the OWNER only (control panel). Every theme keeps the text readable: dark brand colours with a bright accent.
 * Meaning colours (green = done, red = problem, orange/blue) never change, so statuses stay recognisable.
 */
export type ThemeDef = {
  id: string; name: string; dark: string; dark2: string; dark3: string; gold: string; goldDeep: string; goldSoft: string;
  // a full light theme (ثيم مارو) also sets the page, the cards, the text and the primary green
  bg?: string; card?: string; text?: string; sub?: string; line?: string; green?: string; greenSoft?: string;
  pill?: boolean;        // pill buttons and the floating bar, as in the design
  headerGoldLine?: boolean; // the gold line under the header with the rounder bottom corners
};
export const THEMES: ThemeDef[] = [
  { id: 'default', name: 'الأخضر الأصلي', dark: '#00211A', dark2: '#04302A', dark3: '#0B4136', gold: '#F2B51D', goldDeep: '#C98F0A', goldSoft: '#FFF3CF' },
  // ثيم مارو: the light theme from his design (same values as otlob-abis-theme.css v2)
  { id: 'maro', name: 'مارو', dark: '#0A7A3D', dark2: '#12A150', dark3: '#1FB862', gold: '#FFC400', goldDeep: '#D9A400', goldSoft: '#FFF4CC',
    bg: '#EAF7EF', card: '#FFFFFF', text: '#0B2E1D', sub: '#4E6B5A', line: '#CFE6D8', green: '#0A7A3D', greenSoft: '#D9F2E3', pill: true, headerGoldLine: true },
  { id: 'ocean', name: 'أزرق بحري', dark: '#0A2540', dark2: '#0F3357', dark3: '#164570', gold: '#F2B51D', goldDeep: '#C98F0A', goldSoft: '#FFF3CF' },
  { id: 'royal', name: 'بنفسجي ملكي', dark: '#2A0F45', dark2: '#3A1860', dark3: '#4C2480', gold: '#F5C542', goldDeep: '#C99A12', goldSoft: '#FFF4D1' },
  { id: 'maroon', name: 'عنابي', dark: '#3B0A14', dark2: '#52101E', dark3: '#6B1828', gold: '#F2B51D', goldDeep: '#C98F0A', goldSoft: '#FFF3CF' },
  { id: 'charcoal', name: 'أسود فحمي', dark: '#15191C', dark2: '#1F252A', dark3: '#2B333A', gold: '#F2B51D', goldDeep: '#C98F0A', goldSoft: '#FFF3CF' },
  { id: 'teal', name: 'تركواز', dark: '#00363A', dark2: '#064A4F', dark3: '#0B6068', gold: '#FFB703', goldDeep: '#CC8F00', goldSoft: '#FFF0C7' },
  { id: 'sunset', name: 'كحلي وبرتقالي', dark: '#12203A', dark2: '#1B2E52', dark3: '#254072', gold: '#FF8A2B', goldDeep: '#D96A0B', goldSoft: '#FFE9D6' },
  { id: 'rose', name: 'توت ووردي', dark: '#3B0A2E', dark2: '#531144', dark3: '#6D1A5A', gold: '#FF7AAE', goldDeep: '#D9497F', goldSoft: '#FFE3EE' },
];
export let themeId = 'default';
const BASE = { bg: '#F3F4EE', card: '#FFFFFF', text: '#0B1F1A', sub: '#6B7A74', line: '#E4E8E2', green: '#0E7A4F', greenSoft: '#E2F3EA' };
let flags = { pill: false, headerGoldLine: false };
const subs = new Set<() => void>();
/** Components that must repaint when the palette changes (the theme button, the app root) subscribe here. */
export const subscribeTheme = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getThemeId = () => themeId;
export const themeFlags = () => flags;
/** A preview build (the «ثيم مارو» test): the theme button and the مارو default show only there, never on otlobabis.com. */
export const isThemePreview = () =>
  process.env.EXPO_PUBLIC_THEME_PREVIEW === '1' ||
  (typeof window !== 'undefined' && !!window.location && /\.vercel\.app$/.test(window.location.hostname));
const previewChoice = () => { try { return (globalThis as any).localStorage?.getItem('ab_theme_choice') || ''; } catch { return ''; } };
/** Changes the shared palette in place. Screens read C when they render, so a re-render (the navigator is keyed on the theme) picks it up. */
export function applyTheme(id?: string) {
  // in the preview the palette comes from his button (مارو unless he picked الأصلي), never from the saved production theme
  if (isThemePreview()) id = previewChoice() || 'maro';
  const t = THEMES.find((x) => x.id === id) || THEMES[0];
  themeId = t.id;
  Object.assign(C, { dark: t.dark, dark2: t.dark2, dark3: t.dark3, gold: t.gold, goldDeep: t.goldDeep, goldSoft: t.goldSoft,
    bg: t.bg || BASE.bg, card: t.card || BASE.card, text: t.text || BASE.text, sub: t.sub || BASE.sub, line: t.line || BASE.line,
    green: t.green || BASE.green, greenSoft: t.greenSoft || BASE.greenSoft });
  flags = { pill: !!t.pill, headerGoldLine: !!t.headerGoldLine };
  subs.forEach((f) => { try { f(); } catch {} });
}

// the preview paints مارو at boot: the settings sync below returns early when nothing changed, so it never gets here
if (isThemePreview()) applyTheme();

/** Colours an offer badge can have (the owner picks one). */
export const OFFER_COLORS: Record<string, { name: string; bg: string; fg: string }> = {
  red: { name: 'أحمر', bg: '#D64545', fg: '#fff' },
  green: { name: 'أخضر', bg: '#0E7A4F', fg: '#fff' },
  orange: { name: 'برتقالي', bg: '#EE8A2B', fg: '#fff' },
  purple: { name: 'بنفسجي', bg: '#7A3CC4', fg: '#fff' },
  blue: { name: 'أزرق', bg: '#2F7DD1', fg: '#fff' },
  gold: { name: 'ذهبي', bg: '#F2B51D', fg: '#00211A' },
};
