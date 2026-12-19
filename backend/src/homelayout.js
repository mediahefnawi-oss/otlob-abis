'use strict';
/**
 * The owner's design of the customer home: the order of the sections, which ones are hidden,
 * the shape of each service icon and how the services are laid out (grid or one row you swipe).
 * Stored as one JSON object in app_settings.home_layout; an empty object = the original home, exactly as before.
 */
const SECTIONS = ['ads', 'today', 'favorites', 'announce', 'services', 'marketOffers', 'makers', 'market', 'rides', 'trips', 'active', 'errand', 'nearby', 'top'];
const SHAPES = ['tile', 'rect', 'wide', 'round', 'text'];
const MODES = ['grid', 'row'];
const VIEWS = ['row', 'g3', 'g4', 'full'];   // how the service icons are laid out: swipe row / 3 per row / 4 per row / one per line
const BLOCK_ID = /^ban:[a-z0-9]{4,16}$/;
const SVC_KEY = /^[a-z0-9_]{1,40}$/;

/** Pure: validates what the owner sent. Returns the clean layout or null. */
function cleanLayout(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const okId = id => typeof id === 'string' && (SECTIONS.includes(id) || BLOCK_ID.test(id));
  const out = {};
  if (raw.order !== undefined) {
    if (!Array.isArray(raw.order) || raw.order.length > 60) return null;
    const seen = new Set();
    out.order = raw.order.filter(id => okId(id) && !seen.has(id) && seen.add(id));
  }
  if (raw.hidden !== undefined) {
    if (!Array.isArray(raw.hidden) || raw.hidden.length > 60) return null;
    out.hidden = [...new Set(raw.hidden.filter(okId))];
  }
  if (raw.mode !== undefined) { if (!MODES.includes(raw.mode)) return null; out.mode = raw.mode; }
  if (raw.view !== undefined) { if (!VIEWS.includes(raw.view)) return null; out.view = raw.view; }
  if (raw.svc !== undefined) {
    if (!raw.svc || typeof raw.svc !== 'object' || Array.isArray(raw.svc)) return null;
    const keys = Object.keys(raw.svc);
    if (keys.length > 40) return null;
    out.svc = {};
    for (const k of keys) {
      if (!SVC_KEY.test(k)) return null;
      const v = raw.svc[k];
      if (!v || typeof v !== 'object' || !SHAPES.includes(v.shape)) return null;
      out.svc[k] = { shape: v.shape };
    }
  }
  return out;
}

/* ---- the customer's character (home mascot): on/off, the greeting before his name, the lines it says, the hint of each screen ---- */
const MASCOT_MODES = ['dock', 'band', 'float'];   // dock = the circle inside the tab bar (default), band = an empty strip, float = over the content
const MASCOT_PLACES = ['home', 'all'];            // home only, or every tab that shows the bar
const MASCOT_MAX_LINES = 6;
const MASCOT_MAX_TIPS = 20;
const TIP_KEY = /^[A-Za-z]{2,24}$/;
const SNOW_LEVELS = ['off', 'light', 'medium', 'heavy']; // how much snow falls inside the bar around the character
const MASCOT_PLACEMENTS = ['header', 'edge', 'row', 'dock']; // where she stands: header top-left, on the header's edge, beside the search field, or in the tab bar
const MASCOT_FRAMES = ['none', 'disc', 'ring'];              // no frame, a pale disc, or a gold ring
const DEFAULT_MASCOT = {
  enabled: true,
  mode: 'dock',            // 'dock' = the circle inside the tab bar, 'band' = an empty strip, 'float' = over the content
  place: 'home',           // 'home' = the home tab only, 'all' = every tab that shows the bar
  greeting: 'أهلاً',
  size: 72,
  posX: 18,
  posY: 87,
  speed: 'normal',
  moves: true,             // the small in-bar moves: the bob, waking on the first touch
  night: true,             // the night mood (dark bar + snow) between 9pm and 6am; false = the owner turned it off
  drag: true,              // she follows the finger when he drags her
  stay: true,              // she waits where he let go before going back
  staySec: 3,              // how many seconds she waits there (his number, not ours)
  snow: 'off',             // off | light | medium | heavy, inside the bar only (the owner turns it on)
  placement: 'header',     // header = top-left of the green header (default), edge = on the header's bottom edge, row = beside the search field, dock = the tab bar
  frame: 'none',           // none | disc | ring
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
  },
};

/** Pure: validates what the owner sent about the character. Returns the clean object or null. */
function cleanMascot(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const out = {};
  if (raw.enabled !== undefined) { if (typeof raw.enabled !== 'boolean') return null; out.enabled = raw.enabled; }
  if (raw.greeting !== undefined) {
    if (typeof raw.greeting !== 'string') return null;
    out.greeting = raw.greeting.trim().slice(0, 40);
  }
  if (raw.size !== undefined) {
    const n = Math.round(Number(raw.size));
    if (!Number.isFinite(n) || n < 60 || n > 120) return null;
    out.size = n;
  }
  for (const k of ['posX', 'posY']) {
    if (raw[k] !== undefined) {
      const n = Math.round(Number(raw[k]));
      if (!Number.isFinite(n) || n < 0 || n > 100) return null;
      out[k] = n;
    }
  }
  if (raw.speed !== undefined) {
    if (!['slow', 'normal', 'fast'].includes(raw.speed)) return null;
    out.speed = raw.speed;
  }
  if (raw.mode !== undefined) {
    if (!MASCOT_MODES.includes(raw.mode)) return null;
    out.mode = raw.mode;
  }
  for (const k of ['moves', 'night', 'drag', 'stay']) {
    if (raw[k] !== undefined) {
      if (typeof raw[k] !== 'boolean') return null;
      out[k] = raw[k];
    }
  }
  if (raw.staySec !== undefined) {
    const n = Math.round(Number(raw.staySec));
    if (!Number.isFinite(n) || n < 0 || n > 15) return null;
    out.staySec = n;
  }
  if (raw.snow !== undefined) {
    if (!SNOW_LEVELS.includes(raw.snow)) return null;
    out.snow = raw.snow;
  }
  if (raw.placement !== undefined) {
    if (!MASCOT_PLACEMENTS.includes(raw.placement)) return null;
    out.placement = raw.placement;
  }
  if (raw.frame !== undefined) {
    if (!MASCOT_FRAMES.includes(raw.frame)) return null;
    out.frame = raw.frame;
  }
  if (raw.place !== undefined) {
    if (!MASCOT_PLACES.includes(raw.place)) return null;
    out.place = raw.place;
  }
  if (raw.lines !== undefined) {
    if (!Array.isArray(raw.lines) || raw.lines.length > MASCOT_MAX_LINES) return null;
    out.lines = raw.lines.filter(x => typeof x === 'string').map(x => x.trim().slice(0, 60)).filter(Boolean);
  }
  if (raw.tips !== undefined) {
    if (!raw.tips || typeof raw.tips !== 'object' || Array.isArray(raw.tips)) return null;
    const keys = Object.keys(raw.tips).slice(0, MASCOT_MAX_TIPS);
    out.tips = {};
    for (const k of keys) {
      if (!TIP_KEY.test(k)) return null;
      const v = raw.tips[k];
      if (typeof v !== 'string') return null;
      out.tips[k] = v.trim().slice(0, 80);
    }
  }
  return out;
}

/** What the app reads: the owner's values, with the defaults filling anything he left empty. */
function publicMascot(raw) {
  const m = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const lines = Array.isArray(m.lines) ? m.lines.filter(x => typeof x === 'string' && x.trim()) : [];
  const tips = m.tips && typeof m.tips === 'object' && !Array.isArray(m.tips) ? m.tips : {};
  return {
    enabled: m.enabled !== false,
    greeting: typeof m.greeting === 'string' && m.greeting.trim() ? m.greeting.trim() : DEFAULT_MASCOT.greeting,
    size: Number.isFinite(Number(m.size)) && Number(m.size) >= 60 && Number(m.size) <= 120 ? Math.round(Number(m.size)) : DEFAULT_MASCOT.size,
    posX: Number.isFinite(Number(m.posX)) && Number(m.posX) >= 0 && Number(m.posX) <= 100 ? Math.round(Number(m.posX)) : DEFAULT_MASCOT.posX,
    posY: Number.isFinite(Number(m.posY)) && Number(m.posY) >= 0 && Number(m.posY) <= 100 ? Math.round(Number(m.posY)) : DEFAULT_MASCOT.posY,
    speed: ['slow', 'normal', 'fast'].includes(m.speed) ? m.speed : DEFAULT_MASCOT.speed,
    mode: MASCOT_MODES.includes(m.mode) ? m.mode : DEFAULT_MASCOT.mode,
    place: MASCOT_PLACES.includes(m.place) ? m.place : DEFAULT_MASCOT.place,
    moves: m.moves !== false,
    night: m.night !== false,
    drag: m.drag !== false,                                        // can she be dragged with the finger
    stay: m.stay !== false,                                        // does she wait where he let go
    staySec: Number.isFinite(Number(m.staySec)) && Number(m.staySec) >= 0 && Number(m.staySec) <= 15 ? Math.round(Number(m.staySec)) : 3,
    snow: SNOW_LEVELS.includes(m.snow) ? m.snow : DEFAULT_MASCOT.snow,
    placement: MASCOT_PLACEMENTS.includes(m.placement) ? m.placement : DEFAULT_MASCOT.placement,
    frame: MASCOT_FRAMES.includes(m.frame) ? m.frame : DEFAULT_MASCOT.frame,
    lines: lines.length ? lines : DEFAULT_MASCOT.lines,
    tips, // only what the owner wrote; the app writes the default of each screen itself, from what is really on it
  };
}

function register(app, { pool, auth, roles, asyncRoute, clearCaches }) {
  const admin = [auth, roles('admin')];
  const readLayout = async () => {
    try { return (await pool.query('SELECT home_layout FROM app_settings WHERE id=1')).rows[0].home_layout || {}; } catch { return {}; } // not migrated yet
  };
  app.get('/api/admin/home-layout', ...admin, asyncRoute(async (_req, res) => {
    const cur = await readLayout();
    const { mascot, ...layout } = cur;
    res.json({ layout, mascot: publicMascot(mascot) });
  }));
  app.put('/api/admin/home-layout', ...admin, asyncRoute(async (req, res) => {
    const b = req.body || {};
    const cur = await readLayout();
    let next = cur;
    if (b.layout !== undefined) {
      const c = cleanLayout(b.layout);
      if (!c) return res.status(400).json({ error: 'تصميم الرئيسية غير صالح' });
      next = { ...c, ...(cur.mascot ? { mascot: cur.mascot } : {}) }; // the character's settings ride along, never lost by a layout save
    }
    if (b.mascot !== undefined) {
      const m = cleanMascot(b.mascot);
      if (!m) return res.status(400).json({ error: 'إعدادات الشخصية غير صالحة' });
      next = { ...next, mascot: m };
    }
    await pool.query('UPDATE app_settings SET home_layout=$1::jsonb, updated_at=NOW() WHERE id=1', [JSON.stringify(next)]);
    clearCaches();
    const { mascot, ...layout } = next;
    res.json({ layout, mascot: publicMascot(mascot) });
  }));
}
module.exports = { cleanLayout, cleanMascot, publicMascot, DEFAULT_MASCOT, SECTIONS, SHAPES, MODES, VIEWS, SNOW_LEVELS, MASCOT_PLACEMENTS, MASCOT_FRAMES, register };
