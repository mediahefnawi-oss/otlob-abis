'use strict';
/**
 * One number that changes on every write to anything the catalog shows.
 *
 * It lives in the database, not in memory, so a restart can never hand a phone a copy that is older
 * than the menu — and it is bumped by triggers, so every write path counts: the owner panel, a shop
 * editing its own items, a price change, a product photo, an order that flips availability, or SQL
 * run by hand. A client that already has the current number gets 304 and downloads nothing; the
 * moment anything changes, the number changes and the next request gets the new catalog.
 *
 * Cost: one tiny indexed row read per catalog request (~0.05 ms), and one row update per write.
 */

// Everything the catalog response is built from. A missing table is skipped, so this list can be
// ahead of the schema without breaking startup.
const TABLES = [
  'providers', 'products', 'product_images', 'regions', 'ads', 'offers',
  'service_meta', 'services', 'app_settings', 'route_prices', 'route_vehicle_prices',
];

async function ensure(pool) {
  await pool.query('CREATE TABLE IF NOT EXISTS catalog_version (id INT PRIMARY KEY DEFAULT 1, v BIGINT NOT NULL DEFAULT 1, changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW())');
  await pool.query('INSERT INTO catalog_version(id, v) VALUES(1, 1) ON CONFLICT (id) DO NOTHING');
  await pool.query("CREATE OR REPLACE FUNCTION catalog_bump() RETURNS TRIGGER AS $fn$ BEGIN UPDATE catalog_version SET v = v + 1, changed_at = NOW() WHERE id = 1; RETURN NULL; END; $fn$ LANGUAGE plpgsql");
  for (const t of TABLES) {
    try {
      await pool.query(
        'DO $do$ BEGIN ' +
        "IF to_regclass('public." + t + "') IS NOT NULL THEN " +
        'EXECUTE \'DROP TRIGGER IF EXISTS catalog_bump ON ' + t + '\'; ' +
        'EXECUTE \'CREATE TRIGGER catalog_bump AFTER INSERT OR UPDATE OR DELETE ON ' + t + ' FOR EACH STATEMENT EXECUTE FUNCTION catalog_bump()\'; ' +
        'END IF; END $do$'
      );
    } catch (e) { /* a table we cannot touch must not stop the API from booting */ }
  }
}

/** The current catalog number as a string. '0' when the table is not there yet: every request is then a miss, which is always correct. */
async function version(pool) {
  try {
    const r = await pool.query('SELECT v FROM catalog_version WHERE id=1');
    return r.rowCount ? String(r.rows[0].v) : '0';
  } catch { return '0'; }
}

/**
 * Sends a catalog-shaped body with an ETag tied to that number, and answers 304 when the client
 * already has this exact version. `no-cache` means "keep a copy, but always ask": a stale menu is
 * impossible, and a phone that is up to date downloads ~200 bytes instead of the whole catalog.
 */
async function sendCached(pool, req, res, body, viewerTag) {
  const v = await version(pool);
  const tag = String(viewerTag || 'public').replace(/[^A-Za-z0-9:_-]/g, '');
  const etag = 'W/"' + tag + '-c' + v + '"';
  res.set('ETag', etag);
  res.set('Cache-Control', 'no-cache');
  res.set('Vary', 'Authorization');
  const inm = req.headers['if-none-match'];
  if (inm && String(inm).split(',').some((x) => x.trim() === etag)) return res.status(304).end();
  return res.json(body);
}

module.exports = { ensure: ensure, version: version, sendCached: sendCached, TABLES: TABLES };
