'use strict';
/**
 * Production log for the API: one JSON line per failed or slow request, and every push failure by type.
 * Nothing secret is written: no headers, no tokens, no passwords, no customer content — and a query
 * string is reduced to its parameter names only. The file is rotated (5 MB, three kept) so the disk
 * can never fill up, and the same line still goes to the container log.
 */
const fs = require('fs');
const path = require('path');

const DIR = process.env.LOG_DIR || '/var/log/otlob';
const FILE = path.join(DIR, 'api.log');
const MAX_BYTES = Number(process.env.LOG_MAX_BYTES) || 5 * 1024 * 1024;
const KEEP = 3;
const SLOW_MS = Number(process.env.SLOW_MS) || 1000;

let fd = null;
let size = 0;

function open() {
  if (fd !== null) return true;
  try {
    fs.mkdirSync(DIR, { recursive: true });
    try { size = fs.statSync(FILE).size; } catch { size = 0; }
    fd = fs.openSync(FILE, 'a');
    return true;
  } catch { return false; } // no log directory: the console line still happens
}

function rotate() {
  try {
    try { fs.closeSync(fd); } catch { /* already closed */ }
    for (let i = KEEP - 1; i >= 1; i--) {
      try { fs.renameSync(FILE + '.' + i, FILE + '.' + (i + 1)); } catch { /* not there */ }
    }
    try { fs.renameSync(FILE, FILE + '.1'); } catch { /* not there */ }
  } catch { /* ignore */ }
  fd = null;
  size = 0;
  open();
}

/** Removes anything that could be a credential, a token or a long identifier, and caps the length. */
const scrub = (s) => String(s == null ? '' : s)
  .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***')
  .replace(/eyJ[A-Za-z0-9._-]{20,}/g, '***')
  .replace(/\b[A-Za-z0-9_-]{28,}\b/g, '***')
  .replace(/\b\d{8,}\b/g, '#')
  .slice(0, 300);

function write(entry) {
  const line = JSON.stringify(Object.assign({ t: new Date().toISOString() }, entry));
  if (open()) {
    try {
      const buf = Buffer.from(line + '\n');
      if (size + buf.length > MAX_BYTES) rotate();
      fs.writeSync(fd, buf);
      size += buf.length;
    } catch { /* the log must never break a request */ }
  }
  return line;
}

/** How often the same failure happened, so one repeated error says its own count. */
const counts = new Map();
const bump = (key) => { const n = (counts.get(key) || 0) + 1; counts.set(key, n); return n; };

/** Express middleware: logs every 4xx/5xx and every request slower than SLOW_MS. Healthy fast requests write nothing. */
function requestLogger() {
  return (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      try {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        const status = res.statusCode;
        const slow = ms >= SLOW_MS;
        if (status < 400 && !slow) return;
        const entry = {
          kind: status >= 500 ? 'error' : (status >= 400 ? 'warn' : 'slow'),
          method: req.method,
          path: req.path,
          status: status,
          ms: Math.round(ms),
        };
        const q = String(req.originalUrl || '').split('?')[1];
        if (q) entry.query = q.split('&').map((p) => p.split('=')[0]).slice(0, 12).join(',');
        if (res.locals && res.locals.errMsg) entry.msg = scrub(res.locals.errMsg);
        if (res.locals && res.locals.errCode) entry.code = scrub(res.locals.errCode);
        const line = write(entry);
        if (status >= 500) console.error(line);
      } catch { /* never break the response */ }
    });
    next();
  };
}

/** A failed notification: which channel, which kind of failure, and how many times so far. No message content. */
function pushFailure(channel, e) {
  const code = (e && (e.statusCode || e.code || (e.errorInfo && e.errorInfo.code))) || 'unknown';
  const key = 'push:' + channel + ':' + code;
  const line = write({
    kind: 'push',
    channel: channel,
    code: String(code),
    count: bump(key),
    msg: scrub(e && (e.message || (e.errorInfo && e.errorInfo.message) || e.error)),
  });
  console.error(line);
}

/** What the owner panel (or an agent) reads: totals per failure kind plus the log's size. */
function summary() {
  const out = { file: FILE, bytes: size, lines: 0, counts: {} };
  for (const [k, v] of counts) out.counts[k] = v;
  try {
    const text = fs.readFileSync(FILE, 'utf8').trim();
    out.lines = text ? text.split('\n').length : 0;
  } catch { /* no file yet */ }
  return out;
}

/** The last N log lines, newest first, for a quick look without shell access. */
function tail(limit) {
  const n = Math.max(1, Math.min(500, Number(limit) || 100));
  try {
    const text = fs.readFileSync(FILE, 'utf8').trim();
    if (!text) return [];
    return text.split('\n').slice(-n).reverse();
  } catch { return []; }
}

module.exports = { requestLogger: requestLogger, pushFailure: pushFailure, summary: summary, tail: tail, write: write, scrub: scrub };
