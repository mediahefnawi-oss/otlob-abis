'use strict';
/**
 * The owner's feature switches, moving a shop to another section, the order mode of a shop and its menu pictures.
 * Every new feature starts switched OFF; the owner opens it from the panel (and can close it again at any time).
 */
const FEATURES = {
  groupOrder: { label: 'الطلب الجماعي (سلة مشتركة)', on: true },
  market: { label: 'طلبات ماركت', on: false },
  rides: { label: 'خدمة التوصيلة', on: false },
  menu: { label: 'المنيو وطرق الطلب', on: false },
  chat: { label: 'شات العميل مع المحل', on: false },
  voice: { label: 'الطلب الصوتي', on: false },
  clinicSchedule: { label: 'العيادة تحدد الموعد', on: false },
  rx: { label: 'تحويل الروشتة للصيدلية', on: false },
  regionClose: { label: 'إغلاق منطقة توصيل مؤقتًا', on: false },
  offerBadge: { label: 'شارة الخصم على كارت المحل', on: false },
  todayOffers: { label: 'شريط «عروض اليوم» في الرئيسية', on: false },
  offerPush: { label: 'إشعار العملاء بالعرض الجديد', on: false },
  dataWipe: { label: 'مسح بيانات الطلبات (تجريبي)', on: false },
  pool: { label: 'الطلب الجماعي', on: false },
  adTarget: { label: 'ربط الإعلان بمحل ومنتج', on: false },
  courierPhoto: { label: 'صورة المندوب', on: false },
  ordering: { label: 'ترتيب المحلات (تثبيت وترتيب تلقائي)', on: false },
  favorites: { label: 'المفضلة', on: false },
  addresses: { label: 'عناوين محفوظة متعددة', on: false },
  schedule: { label: 'طلب مجدول لوقت لاحق', on: false },
  dailyReport: { label: 'تقرير يومي للمالك', on: false },
  lateAlert: { label: 'تنبيه تأخر الطلب', on: false },
  winback: { label: 'رسالة «وحشتنا» للعميل المنقطع', on: false },
  homeNew: { label: 'الرئيسية الجديدة (هيدر بالعنوان وأقسام بالصور) — مقفولة = الرئيسية القديمة', on: false },
  homeChips: { label: 'الرئيسية الجديدة: تصنيفات سريعة (الأقرب، الأعلى تقييماً...)', on: false },
  searchSuggest: { label: 'الرئيسية الجديدة: اقتراحات البحث وآخر ما بحث عنه', on: false },
  reorder: { label: 'الرئيسية الجديدة: كارت «اطلب تاني»', on: false },
  providerNew: { label: 'صفحة المتجر الجديدة (غلاف وكارت عايم وتبويبات وعمودين) — مقفولة = الصفحة القديمة', on: false },
  covers: { label: 'صور الكافر (الرئيسية الجديدة + صفحة مقدم الخدمة)', on: false },
  homeAddress: { label: 'شريط العنوان في الرئيسية القديمة', on: false },
  premium: { label: 'حسابات أبيس بريميم (المفتاح الرئيسي)', on: false },
  premiumFreeDelivery: { label: 'بريميم: توصيل مجاني فوق حد معين', on: false },
  premiumDiscount: { label: 'بريميم: خصم % على المنتجات', on: false },
  premiumOffers: { label: 'بريميم: كوبونات للمشتركين بس', on: false },
  premiumPriority: { label: 'بريميم: أولوية عند المندوبين وشارة PRO', on: false },
  homeBlocks: { label: 'قوائم ولوحات إعلانية في الرئيسية الجديدة (ترتيب الرئيسية)', on: false },
  ratingStars: { label: 'التقييم بالنجوم وعدد المقيّمين', on: false },
  guestBrowse: { label: 'التصفح بدون تسجيل (التسجيل يظهر عند الطلب)', on: false },
  bot: { label: 'بوت الدعم', on: true },
  // old features: ON by default so nothing changes until the owner switches one off
  coupons: { label: 'الكوبونات وأكواد الخصم', on: true },
  ratings: { label: 'تقييم الطلبات والمحلات', on: true },
  support: { label: 'الدعم الفني (شات العميل مع الإدارة)', on: true },
};
/** switches that live on the site-settings screen (with the theme and the rest), not in «تشغيل الميزات» */
const SITE_SWITCHES = {
  opsNew: { label: 'شاشات المندوب والمحل الجديدة', on: false },
};
const MODES = ['cart', 'request', 'menu'];
const MAX_MENU_IMAGE = 1500000; // characters of base64 text
const MAX_MENU_PAGES = 8;

/** the switches with their defaults filled in */
function mergeFeatures(stored) {
  const out = {};
  const s = stored && typeof stored === 'object' ? stored : {};
  for (const k of Object.keys(FEATURES)) out[k] = typeof s[k] === 'boolean' ? s[k] : FEATURES[k].on;
  for (const k of Object.keys(SITE_SWITCHES)) out[k] = typeof s[k] === 'boolean' ? s[k] : SITE_SWITCHES[k].on;
  return out;
}
async function featuresOf(db) {
  try { return mergeFeatures((await db.query('SELECT features FROM app_settings WHERE id=1')).rows[0].features); }
  catch { return mergeFeatures(null); } // not migrated yet: defaults
}
async function featureOn(db, key) { return !!(await featuresOf(db))[key]; }
/** menu / manual-request mode of a shop, only while the switch is on */
/** Ad link that opens a shop or a product inside the app: "app:provider:12" / "app:product:34". Returns null if the link is not one of those. */
const APP_LINK = /^app:(provider|product):(\d{1,12})$/;
async function checkAppLink(db, link) {
  const m = APP_LINK.exec(String(link || ''));
  if (!m) return null;
  if (!(await featureOn(db, 'adTarget'))) return { error: 'ميزة ربط الإعلان بمحل أو منتج مقفولة. فعّلها من «تشغيل الميزات»' };
  const q = m[1] === 'provider' ? 'SELECT 1 FROM providers WHERE id=$1' : 'SELECT 1 FROM products WHERE id=$1';
  const r = await db.query(q, [Number(m[2])]);
  if (!r.rowCount) return { error: m[1] === 'provider' ? 'المحل غير موجود' : 'المنتج غير موجود' };
  return { ok: true };
}

/** Order of the shops in a list when the switch is on: pinned (by rank), then open ones by rating and by orders in the last 30 days, closed ones last. */
function orderShops(list) {
  const pinned = p => (p.pinRank == null ? 0 : 1);
  const live = p => (p.open && p.status === 'active' ? 1 : 0);
  return [...list].sort((a, b) =>
    pinned(b) - pinned(a)
    || (pinned(a) && pinned(b) ? a.pinRank - b.pinRank : 0)
    || live(b) - live(a)
    || (Number(b.rating) || 0) - (Number(a.rating) || 0)
    || (Number(b.orders30) || 0) - (Number(a.orders30) || 0)
    || (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
}

/** The owner's home blocks, cleaned: a "list" (shops picked by hand) or a "banner" (a picture with an optional link). */
const BLOCK_MAX = 20;
function cleanBlocks(input, old = []) {
  if (!Array.isArray(input) || input.length > BLOCK_MAX) return null;
  const known = new Set((Array.isArray(old) ? old : []).map(b => b.id));
  const seen = new Set(); const out = [];
  for (const b of input) {
    if (!b || (b.type !== 'list' && b.type !== 'banner')) return null;
    let id = String(b.id || '');
    if (!/^[a-z0-9]{4,16}$/.test(id) || seen.has(id)) id = require('crypto').randomBytes(5).toString('hex');
    seen.add(id);
    const ids = Array.isArray(b.providerIds) ? [...new Set(b.providerIds.map(String).filter(x => /^[0-9]{1,12}$/.test(x)))].slice(0, 20) : [];
    out.push({ id, type: b.type, title: String(b.title || '').trim().slice(0, 60), providerIds: b.type === 'list' ? ids : [], link: b.type === 'banner' ? String(b.link || '').trim().slice(0, 300) : '', active: b.active !== false });
  }
  return { blocks: out, removed: [...known].filter(id => !seen.has(id)) };
}
function blocksView(raw, versions = {}) {
  const arr = Array.isArray(raw) ? raw : [];
  return arr.filter(b => b && (b.type === 'list' || b.type === 'banner')).map(b => ({ ...b, imgV: versions[b.id] || 0 }));
}

const effectiveMode = (row, feats) => (feats.menu && MODES.includes(row.order_mode) ? row.order_mode : '');

function register(app, { pool, auth, roles, asyncRoute, positiveId, services, clearCaches, pushToUsers }) {
  const fail = (status, error) => Object.assign(new Error(error), { http: status });
  // a sound + text push to the given users; a failed push never fails the request
  const notify = (ids, title, body, tag) => { try { const p = pushToUsers && pushToUsers((ids || []).filter(Boolean), { title, body, tag, url: '/' }); if (p && p.catch) p.catch(() => {}); } catch { /* ignore */ } };
  const adminIds = async () => (await pool.query("SELECT id FROM users WHERE role='admin' AND status='active'")).rows.map(r => r.id);
  const guard = fn => asyncRoute(async (req, res) => {
    try { await fn(req, res); } catch (e) { if (e && e.http) return res.status(e.http).json({ error: e.message }); throw e; }
  });
  const admin = [auth, roles('admin')];

  /* ---------- switches ---------- */
  app.get('/api/admin/features', ...admin, guard(async (_req, res) => {
    const f = await featuresOf(pool);
    res.json({ features: Object.keys(FEATURES).map(k => ({ key: k, label: FEATURES[k].label, on: f[k] })) });
  }));
  app.patch('/api/admin/features', ...admin, guard(async (req, res) => {
    const b = req.body || {};
    const key = String(b.key || '');
    const def = FEATURES[key] || SITE_SWITCHES[key];
    if (!def) throw fail(400, 'ميزة غير معروفة');
    if (typeof b.on !== 'boolean') throw fail(400, 'حدد تشغيل أو إيقاف');
    const before = !!(await featuresOf(pool))[key];
    if (res.locals) res.locals.undo = { type: 'feature', key, label: def.label, before, now: b.on };
    try { await pool.query('UPDATE app_settings SET features = COALESCE(features, \'{}\'::jsonb) || jsonb_build_object($1::text, $2::boolean), updated_at=NOW() WHERE id=1', [key, b.on]); }
    catch (e) { if (e.code === '42703') throw fail(503, 'قاعدة البيانات لم تُحدَّث بعد'); throw e; }
    clearCaches();
    const f = await featuresOf(pool);
    res.json({ features: Object.keys(FEATURES).map(k => ({ key: k, label: FEATURES[k].label, on: f[k] })) });
  }));

  /* ---------- home blocks: lists of shops picked by hand and banners between them (owner) ---------- */
  const blockImg = id => /^[a-z0-9]{4,16}$/.test(String(id || '')) ? `hb_${id}` : null;
  const loadBlocks = async () => { const r = await pool.query('SELECT home_blocks FROM app_settings WHERE id=1'); return r.rowCount ? r.rows[0].home_blocks || [] : []; };
  const blocksOut = async () => {
    const hv = {}; const hi = await pool.query("SELECT substr(key,4) AS id, (EXTRACT(EPOCH FROM updated_at)*1000)::bigint AS v FROM site_images WHERE key LIKE 'hb\\_%'");
    for (const row of hi.rows) hv[row.id] = Number(row.v);
    return blocksView(await loadBlocks(), hv);
  };
  app.get('/api/admin/home-blocks', ...admin, guard(async (_req, res) => { res.json({ blocks: await blocksOut() }); }));
  app.put('/api/admin/home-blocks', ...admin, guard(async (req, res) => {
    const old = await loadBlocks();
    const c = cleanBlocks((req.body || {}).blocks, old);
    if (!c) throw fail(400, 'القائمة غير صالحة (أقصى عدد ' + BLOCK_MAX + ' كتلة)');
    for (const b of c.blocks) { if (b.type === 'banner' && b.link) { const chk = await checkAppLink(pool, b.link); if (chk && chk.error) throw fail(400, chk.error); if (!chk && !/^https?:\/\//.test(b.link)) throw fail(400, 'الرابط لازم يبدأ بـ https://'); } }
    await pool.query('UPDATE app_settings SET home_blocks=$1::jsonb, updated_at=NOW() WHERE id=1', [JSON.stringify(c.blocks)]);
    if (c.removed.length) await pool.query('DELETE FROM site_images WHERE key = ANY($1)', [c.removed.map(id => `hb_${id}`)]);
    clearCaches();
    res.json({ blocks: await blocksOut() });
  }));
  app.get('/api/home-block-image/:id', guard(async (req, res) => {
    const k = blockImg(req.params.id);
    if (!k) return res.status(404).end();
    const r = await pool.query('SELECT image, mime FROM site_images WHERE key=$1', [k]);
    if (!r.rowCount) return res.status(404).end();
    res.set('Content-Type', r.rows[0].mime);
    res.set('Cache-Control', 'public, max-age=31536000, immutable'); // the link changes (?v=) with the picture
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(r.rows[0].image);
  }));
  app.put('/api/admin/home-blocks/:id/image', ...admin, guard(async (req, res) => {
    const k = blockImg(req.params.id);
    if (!k) throw fail(400, 'معرّف غير صالح');
    if (!(await loadBlocks()).some(b => b.id === req.params.id && b.type === 'banner')) throw fail(404, 'اللوحة غير موجودة. احفظ الترتيب الأول');
    const s = String((req.body || {}).image || '');
    const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(s);
    if (!m || s.length > 2200000) throw fail(400, 'ارفع صورة صالحة (PNG أو JPG) بحجم أصغر');
    const r = await pool.query("INSERT INTO site_images(key, image, mime, updated_at) VALUES($1,$2,$3,NOW()) ON CONFLICT (key) DO UPDATE SET image=EXCLUDED.image, mime=EXCLUDED.mime, updated_at=NOW() RETURNING (EXTRACT(EPOCH FROM updated_at)*1000)::bigint AS v", [k, Buffer.from(m[2], 'base64'), m[1]]);
    clearCaches();
    res.json({ v: Number(r.rows[0].v) });
  }));
  app.delete('/api/admin/home-blocks/:id/image', ...admin, guard(async (req, res) => {
    const k = blockImg(req.params.id);
    if (!k) throw fail(400, 'معرّف غير صالح');
    await pool.query('DELETE FROM site_images WHERE key=$1', [k]);
    clearCaches();
    res.json({ v: 0 });
  }));

  /* ---------- move a shop to another section / set how it takes orders ---------- */
  app.patch('/api/admin/providers/:id/type', ...admin, guard(async (req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف مقدم الخدمة غير صالح');
    await services.ensure(pool);
    const type = String((req.body || {}).type || '');
    if (!services.isKnown(type)) throw fail(400, 'القسم غير معروف');
    const r = await pool.query('UPDATE providers SET type=$1 WHERE id=$2 AND deleted_at IS NULL RETURNING id, type', [type, id]);
    if (!r.rowCount) throw fail(404, 'مقدم الخدمة غير موجود');
    clearCaches();
    res.json({ id: String(id), type });
  }));
  app.patch('/api/admin/providers/:id/order-mode', ...admin, guard(async (req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف مقدم الخدمة غير صالح');
    const raw = (req.body || {}).mode;
    const mode = raw === '' || raw === null || raw === undefined ? null : String(raw);
    if (mode !== null && !MODES.includes(mode)) throw fail(400, 'طريقة الطلب غير معروفة');
    const r = await pool.query('UPDATE providers SET order_mode=$1 WHERE id=$2 AND deleted_at IS NULL RETURNING id', [mode, id]);
    if (!r.rowCount) throw fail(404, 'مقدم الخدمة غير موجود');
    clearCaches();
    res.json({ id: String(id), mode: mode || '' });
  }));

  /* ---------- menu pictures (the shop itself or the owner) ---------- */
  async function ownerCheck(req, providerId) {
    const p = await pool.query('SELECT owner_user_id FROM providers WHERE id=$1 AND deleted_at IS NULL', [providerId]);
    if (!p.rowCount) throw fail(404, 'مقدم الخدمة غير موجود');
    if (req.auth.role !== 'admin' && String(p.rows[0].owner_user_id) !== req.auth.sub) throw fail(403, 'غير مسموح');
  }
  app.patch('/api/providers/:id/book-mode', auth, roles('provider', 'admin'), guard(async (req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف غير صالح');
    await ownerCheck(req, id);
    const mode = String((req.body || {}).mode || '');
    if (!['customer', 'clinic'].includes(mode)) throw fail(400, 'اختر طريقة الحجز');
    if (mode === 'clinic' && !(await featureOn(pool, 'clinicSchedule'))) throw fail(409, 'الميزة غير مفعّلة');
    await pool.query("UPDATE providers SET metadata = jsonb_set(COALESCE(metadata,'{}'::jsonb), '{bookMode}', to_jsonb($1::text)) WHERE id=$2", [mode, id]);
    clearCaches();
    res.json({ ok: true, mode });
  }));
  /** «معمل داخل العيادة»: the clinic opens its own lab — a real lab provider (same lab flow) that belongs to the clinic. */
  app.patch('/api/providers/:id/lab', auth, roles('provider', 'admin'), guard(async (req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف غير صالح');
    await ownerCheck(req, id);
    const b = req.body || {};
    const p = (await pool.query("SELECT id, type, owner_user_id, phone, address FROM providers WHERE id=$1 AND deleted_at IS NULL", [id])).rows[0];
    if (!p) throw fail(404, 'النشاط غير موجود');
    if (p.type !== 'clinic') throw fail(409, '«معمل داخل العيادة» للعيادات فقط');
    const child = (await pool.query("SELECT * FROM providers WHERE type='lab' AND metadata->>'parentId'=$1 AND deleted_at IS NULL ORDER BY id LIMIT 1", [String(id)])).rows[0];
    if (b.enabled === false) {
      if (child) await pool.query('UPDATE providers SET deleted_at=NOW(), is_open=false WHERE id=$1', [child.id]);
      clearCaches();
      return res.json({ lab: null });
    }
    const name = String(b.name || '').trim().slice(0, 80) || 'معمل العيادة';
    const phone = String(b.phone || '').trim().slice(0, 20) || p.phone || '';
    const address = String(b.address || '').trim().slice(0, 200) || p.address || '';
    let labId;
    if (child) {
      labId = child.id;
      await pool.query('UPDATE providers SET name=$2, phone=$3, address=$4, is_open=true WHERE id=$1', [labId, name, phone, address]);
    } else {
      labId = (await pool.query(
        `INSERT INTO providers(owner_user_id, type, name, description, address, phone, delivery_fee, status, is_open, metadata)
         VALUES($1,'lab',$2,$3,$4,$5,0,'active',true,$6) RETURNING id`,
        [p.owner_user_id, name, 'معمل تابع للعيادة', address, phone, JSON.stringify({ emoji: '', specialty: 'تحاليل طبية', parentId: String(id) })])).rows[0].id;
    }
    clearCaches();
    res.json({ lab: { id: String(labId), name, phone, address } });
  }));
  app.get('/api/providers/:id/menu', guard(async (req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف غير صالح');
    if (!(await featureOn(pool, 'menu'))) return res.json({ images: [] });
    const r = await pool.query('SELECT id FROM menu_images WHERE provider_id=$1 ORDER BY sort_order, id', [id]);
    res.set('Cache-Control', 'no-store');
    res.json({ images: r.rows.map(x => String(x.id)) });
  }));
  app.get('/api/menu/:imgId', guard(async (req, res) => {
    const id = positiveId(req.params.imgId);
    if (!id) return res.status(400).end();
    const r = await pool.query('SELECT image, mime FROM menu_images WHERE id=$1', [id]);
    if (!r.rowCount) return res.status(404).end();
    res.set('Content-Type', r.rows[0].mime);
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(r.rows[0].image);
  }));
  app.post('/api/providers/:id/menu', auth, roles('provider', 'admin'), guard(async (req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف مقدم الخدمة غير صالح');
    await ownerCheck(req, id);
    if (!(await featureOn(pool, 'menu'))) throw fail(409, 'ميزة المنيو غير مفعّلة');
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String((req.body || {}).image || ''));
    if (!m || String(req.body.image).length > MAX_MENU_IMAGE) throw fail(400, 'ارفع صورة صالحة (JPG أو PNG) وبحجم أصغر');
    const n = await pool.query('SELECT COUNT(*)::int AS c FROM menu_images WHERE provider_id=$1', [id]);
    if (n.rows[0].c >= MAX_MENU_PAGES) throw fail(409, `الحد الأقصى ${MAX_MENU_PAGES} صور للمنيو`);
    const r = await pool.query('INSERT INTO menu_images(provider_id, image, mime, sort_order) VALUES($1,$2,$3,$4) RETURNING id', [id, Buffer.from(m[2], 'base64'), m[1], n.rows[0].c]);
    clearCaches();
    res.status(201).json({ id: String(r.rows[0].id) });
  }));
  app.delete('/api/menu/:imgId', auth, roles('provider', 'admin'), guard(async (req, res) => {
    const id = positiveId(req.params.imgId);
    if (!id) throw fail(400, 'معرّف غير صالح');
    const r = await pool.query('SELECT provider_id FROM menu_images WHERE id=$1', [id]);
    if (!r.rowCount) throw fail(404, 'الصورة غير موجودة');
    await ownerCheck(req, r.rows[0].provider_id);
    await pool.query('DELETE FROM menu_images WHERE id=$1', [id]);
    clearCaches();
    res.json({ ok: true });
  }));

  /* ---------- courier photo (the owner approves each new picture) ---------- */
  const MAX_PHOTO = 400000;
  const parsePhoto = v => { const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(v || '')); return m && String(v).length <= MAX_PHOTO ? { mime: m[1], buf: Buffer.from(m[2], 'base64') } : null; };
  app.get('/api/courier/photo', auth, roles('courier'), guard(async (req, res) => {
    const r = await pool.query('SELECT status, image IS NOT NULL AS has_approved FROM courier_photos WHERE user_id=$1', [req.auth.sub]);
    res.set('Cache-Control', 'no-store');
    res.json({ enabled: await featureOn(pool, 'courierPhoto'), status: r.rowCount ? r.rows[0].status : 'none', approved: !!(r.rowCount && r.rows[0].has_approved) });
  }));
  app.post('/api/courier/photo', auth, roles('courier'), guard(async (req, res) => {
    if (!(await featureOn(pool, 'courierPhoto'))) throw fail(409, 'ميزة صورة المندوب غير مفعّلة');
    const img = parsePhoto((req.body || {}).image);
    if (!img) throw fail(400, 'ارفع صورة صالحة (JPG أو PNG) وبحجم أصغر');
    await pool.query(`INSERT INTO courier_photos(user_id, pending_image, pending_mime, status) VALUES($1,$2,$3,'pending')
      ON CONFLICT (user_id) DO UPDATE SET pending_image=EXCLUDED.pending_image, pending_mime=EXCLUDED.pending_mime, status='pending', updated_at=NOW()`, [req.auth.sub, img.buf, img.mime]);
    adminIds().then(ids => notify(ids, 'صورة مندوب جديدة 📷', 'فيه صورة مندوب بانتظار موافقتك من تشغيل الميزات', 'courier-photo')).catch(() => {});
    res.status(201).json({ ok: true, status: 'pending' });
  }));
  app.get('/api/admin/courier-photos', ...admin, guard(async (_req, res) => {
    const r = await pool.query(`SELECT cp.user_id, u.name, cp.pending_mime, cp.pending_image FROM courier_photos cp JOIN users u ON u.id=cp.user_id WHERE cp.status='pending' AND cp.pending_image IS NOT NULL ORDER BY cp.updated_at`);
    res.set('Cache-Control', 'no-store');
    res.json({ photos: r.rows.map(x => ({ userId: String(x.user_id), name: x.name, image: `data:${x.pending_mime};base64,${x.pending_image.toString('base64')}` })) });
  }));
  app.get('/api/admin/courier-photos/:uid/pending', ...admin, guard(async (req, res) => {
    const id = positiveId(req.params.uid);
    if (!id) return res.status(400).end();
    const r = await pool.query('SELECT pending_image, pending_mime FROM courier_photos WHERE user_id=$1 AND pending_image IS NOT NULL', [id]);
    if (!r.rowCount) return res.status(404).end();
    res.set('Content-Type', r.rows[0].pending_mime);
    res.set('Cache-Control', 'no-store');
    res.send(r.rows[0].pending_image);
  }));
  app.patch('/api/admin/courier-photos/:uid', ...admin, guard(async (req, res) => {
    const id = positiveId(req.params.uid);
    if (!id) throw fail(400, 'معرّف غير صالح');
    if (typeof (req.body || {}).approve !== 'boolean') throw fail(400, 'حدد الموافقة أو الرفض');
    const r = req.body.approve
      ? await pool.query(`UPDATE courier_photos SET image=pending_image, mime=pending_mime, pending_image=NULL, pending_mime=NULL, status='approved', updated_at=NOW() WHERE user_id=$1 AND pending_image IS NOT NULL RETURNING user_id`, [id])
      : await pool.query(`UPDATE courier_photos SET pending_image=NULL, pending_mime=NULL, status='rejected', updated_at=NOW() WHERE user_id=$1 AND pending_image IS NOT NULL RETURNING user_id`, [id]);
    if (!r.rowCount) throw fail(404, 'لا توجد صورة بانتظار المراجعة');
    notify([id], req.body.approve ? 'تمت الموافقة على صورتك ✅' : 'تم رفض صورتك ❌', req.body.approve ? 'صورتك بقت تظهر للعملاء على طلباتهم' : 'ارفع صورة شخصية أوضح وجرّب تاني', 'courier-photo-' + id);
    res.json({ ok: true });
  }));
  app.get('/api/courier-photo/:uid', guard(async (req, res) => {
    const id = positiveId(req.params.uid);
    if (!id || !(await featureOn(pool, 'courierPhoto'))) return res.status(404).end();
    const r = await pool.query('SELECT image, mime FROM courier_photos WHERE user_id=$1 AND image IS NOT NULL', [id]);
    if (!r.rowCount) return res.status(404).end();
    res.set('Content-Type', r.rows[0].mime);
    res.set('Cache-Control', 'public, max-age=300');
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    res.send(r.rows[0].image);
  }));

  /* ---------- the owner's own look at the day's numbers (same figures as the nightly report) ---------- */
  app.get('/api/admin/daily-report', ...admin, guard(async (_req, res) => {
    const w = require('./watch');
    const s = await w.dayStats(pool);
    res.set('Cache-Control', 'no-store');
    res.json({ stats: s, text: w.reportText(s) });
  }));

  /* ---------- pin a shop to the top of its list (rank 1 = first); null removes the pin ---------- */
  app.patch('/api/admin/providers/:id/pin', ...admin, guard(async (req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف غير صالح');
    const raw = (req.body || {}).rank;
    const rank = raw === null || raw === undefined || raw === '' ? null : Math.floor(Number(raw));
    if (rank !== null && !(rank >= 1 && rank <= 999)) throw fail(400, 'الرقم من 1 إلى 999');
    const r = await pool.query('UPDATE providers SET pin_rank=$1 WHERE id=$2 AND deleted_at IS NULL RETURNING id', [rank, id]);
    if (!r.rowCount) throw fail(404, 'المحل غير موجود');
    clearCaches();
    res.json({ ok: true, rank });
  }));

  /* ---------- favorites (a customer's hearts on shops and products, kept on the server so they follow him to any phone) ---------- */
  const MAX_FAV = 100;
  app.get('/api/favorites', auth, roles('customer'), guard(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!(await featureOn(pool, 'favorites'))) return res.json({ enabled: false, providers: [], products: [] });
    const r = await pool.query('SELECT kind, ref_id FROM favorites WHERE user_id=$1 ORDER BY created_at DESC', [Number(req.auth.sub)]);
    res.json({ enabled: true, providers: r.rows.filter(x => x.kind === 'provider').map(x => String(x.ref_id)), products: r.rows.filter(x => x.kind === 'product').map(x => String(x.ref_id)) });
  }));
  const favKind = req => { const k = String(req.params.kind); if (!['provider', 'product'].includes(k)) throw fail(400, 'نوع غير صالح'); return k; };
  app.put('/api/favorites/:kind/:id', auth, roles('customer'), guard(async (req, res) => {
    const kind = favKind(req), id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف غير صالح');
    if (!(await featureOn(pool, 'favorites'))) throw fail(409, 'المفضلة غير متاحة حاليًا');
    const exists = await pool.query(kind === 'provider' ? 'SELECT 1 FROM providers WHERE id=$1 AND deleted_at IS NULL' : 'SELECT 1 FROM products WHERE id=$1', [id]);
    if (!exists.rowCount) throw fail(404, 'غير موجود');
    const n = await pool.query('SELECT COUNT(*)::int AS c FROM favorites WHERE user_id=$1', [Number(req.auth.sub)]);
    if (n.rows[0].c >= MAX_FAV) throw fail(409, `الحد الأقصى ${MAX_FAV} في المفضلة`);
    await pool.query('INSERT INTO favorites(user_id, kind, ref_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [Number(req.auth.sub), kind, id]);
    res.status(201).json({ ok: true });
  }));
  app.delete('/api/favorites/:kind/:id', auth, roles('customer'), guard(async (req, res) => {
    const kind = favKind(req), id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف غير صالح');
    await pool.query('DELETE FROM favorites WHERE user_id=$1 AND kind=$2 AND ref_id=$3', [Number(req.auth.sub), kind, id]);
    res.json({ ok: true });
  }));

  /* ---------- saved addresses (home, work, ...): the customer picks one at checkout instead of typing it again ---------- */
  const MAX_ADDR = 5;
  const addrJson = x => ({ id: String(x.id), label: x.label, address: x.address });
  app.get('/api/addresses', auth, roles('customer'), guard(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!(await featureOn(pool, 'addresses'))) return res.json({ enabled: false, addresses: [] });
    const r = await pool.query('SELECT * FROM saved_addresses WHERE user_id=$1 ORDER BY id', [Number(req.auth.sub)]);
    res.json({ enabled: true, addresses: r.rows.map(addrJson) });
  }));
  app.post('/api/addresses', auth, roles('customer'), guard(async (req, res) => {
    if (!(await featureOn(pool, 'addresses'))) throw fail(409, 'العناوين المحفوظة غير متاحة حاليًا');
    const label = String((req.body || {}).label || '').trim().slice(0, 30);
    const address = String((req.body || {}).address || '').trim().slice(0, 300);
    if (label.length < 2) throw fail(400, 'اكتب اسمًا للعنوان (البيت، الشغل...)');
    if (address.length < 6) throw fail(400, 'اكتب العنوان بالتفصيل');
    const n = await pool.query('SELECT COUNT(*)::int AS c FROM saved_addresses WHERE user_id=$1', [Number(req.auth.sub)]);
    if (n.rows[0].c >= MAX_ADDR) throw fail(409, `الحد الأقصى ${MAX_ADDR} عناوين`);
    const r = await pool.query('INSERT INTO saved_addresses(user_id, label, address) VALUES($1,$2,$3) RETURNING *', [Number(req.auth.sub), label, address]);
    res.status(201).json({ address: addrJson(r.rows[0]) });
  }));
  app.delete('/api/addresses/:id', auth, roles('customer'), guard(async (req, res) => {
    const id = positiveId(req.params.id);
    if (!id) throw fail(400, 'معرّف غير صالح');
    const r = await pool.query('DELETE FROM saved_addresses WHERE id=$1 AND user_id=$2 RETURNING id', [id, Number(req.auth.sub)]);
    if (!r.rowCount) throw fail(404, 'العنوان غير موجود');
    res.json({ ok: true });
  }));
}

module.exports = { cleanBlocks, blocksView, orderShops, register, FEATURES, mergeFeatures, featuresOf, featureOn, effectiveMode, MODES, checkAppLink };
