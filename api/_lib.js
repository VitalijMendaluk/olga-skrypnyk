/* Shared helpers for the admin API.
 * Storage auto-switches: Vercel Blob in production (BLOB_READ_WRITE_TOKEN set),
 * local files in development.
 *
 * Env vars (Vercel → Settings → Environment Variables):
 *   ADMIN_USER            (optional, default "admin")
 *   ADMIN_PASSWORD        (set your own!)
 *   ADMIN_SECRET          (optional, any random string for cookie signing)
 *   BLOB_READ_WRITE_TOKEN (auto-added when you create a Vercel Blob store)
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ADMIN_USER     = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'OlgaLashes2026!';
const SECRET         = process.env.ADMIN_SECRET || ADMIN_PASSWORD || 'olga-fallback-secret';
const BLOB_TOKEN     = process.env.BLOB_READ_WRITE_TOKEN || process.env.OLGA_READ_WRITE_TOKEN || '';const CONTENT_KEY    = 'content.json';
const LOCAL_CONTENT  = path.join(process.cwd(), 'data', 'content.local.json'); // dev write target

let _defaults = null;
function readDefault() {
  if (_defaults) return _defaults;
  // require() so Vercel bundles the seed file into every function
  try { _defaults = require('../data/content.default.json'); }
  catch (_) {
    try { _defaults = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'data', 'content.default.json'), 'utf8')); }
    catch (__) { _defaults = {}; }
  }
  return _defaults;
}

/* ---------- auth (signed cookie, no DB) ---------- */
function b64url(buf) { return Buffer.from(buf).toString('base64url'); }
function sign(payload) {
  const data = b64url(JSON.stringify(payload));
  const mac = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  return data + '.' + mac;
}
function verifyToken(tok) {
  if (!tok) return false;
  const [data, mac] = String(tok).split('.');
  if (!data || !mac) return false;
  const good = crypto.createHmac('sha256', SECRET).update(data).digest('base64url');
  const a = Buffer.from(mac), b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try { const p = JSON.parse(Buffer.from(data, 'base64url').toString()); return p.exp > Date.now(); }
  catch (_) { return false; }
}
function getCookie(req, name) {
  const c = req.headers.cookie || '';
  const m = c.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : null;
}
function isAuthed(req) { return verifyToken(getCookie(req, 'olga_admin')); }
function checkLogin(user, pass) { return user === ADMIN_USER && pass === ADMIN_PASSWORD; }
function sessionCookie() {
  const tok = sign({ u: ADMIN_USER, exp: Date.now() + 7 * 24 * 3600 * 1000 });
  const secure = BLOB_TOKEN ? ' Secure;' : ''; // Secure only in prod (localhost is http)
  return `olga_admin=${encodeURIComponent(tok)}; HttpOnly; Path=/; SameSite=Lax;${secure} Max-Age=${7 * 24 * 3600}`;
}
function clearCookie() { return 'olga_admin=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax'; }

/* ---------- content storage ---------- */
async function readContent() {
  if (BLOB_TOKEN) {
    try {
      const { list } = require('@vercel/blob');
      const { blobs } = await list({ prefix: CONTENT_KEY, token: BLOB_TOKEN, limit: 10 });
      const hit = blobs.find(b => b.pathname === CONTENT_KEY) || blobs[0];
      if (hit) {
        const r = await fetch(hit.url + '?t=' + Date.now(), { cache: 'no-store' });
        if (r.ok) return await r.json();
      }
    } catch (e) { console.error('blob read failed', e); }
    return readDefault();
  }
  try { return JSON.parse(fs.readFileSync(LOCAL_CONTENT, 'utf8')); } catch (_) { return readDefault(); }
}
async function writeContent(obj) {
  if (BLOB_TOKEN) {
    const { put } = require('@vercel/blob');
    await put(CONTENT_KEY, JSON.stringify(obj), {
      access: 'public', token: BLOB_TOKEN, contentType: 'application/json',
      addRandomSuffix: false, allowOverwrite: true
    });
    return;
  }
  fs.writeFileSync(LOCAL_CONTENT, JSON.stringify(obj, null, 2));
}
async function saveImage(filename, buffer, contentType) {
  if (BLOB_TOKEN) {
    const { put } = require('@vercel/blob');
    const res = await put('uploads/' + filename, buffer, {
      access: 'public', token: BLOB_TOKEN, contentType, addRandomSuffix: true
    });
    return res.url;
  }
  const dir = path.join(process.cwd(), 'assets', 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, filename), buffer);
  return 'assets/uploads/' + filename;
}

function readJsonBody(req) {
  let b = req.body;
  if (b && typeof b === 'object') return b;
  if (typeof b === 'string') { try { return JSON.parse(b); } catch (_) { return null; } }
  return null;
}

module.exports = {
  isAuthed, checkLogin, sessionCookie, clearCookie,
  readDefault, readContent, writeContent, saveImage, readJsonBody
};
