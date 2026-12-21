// Гостевой вход (только чтобы оставить отзыв). Вход администратора — в lib/security.js
const crypto = require('crypto');

function sign(payload, secret) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${mac}`;
}

function unsign(token, secret) {
  if (typeof token !== 'string' || !token.includes('.')) return null;
  const [body, mac] = token.split('.');
  const expected = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(Buffer.from(body, 'base64url').toString());
  } catch {
    return null;
  }
}

function parseCookies(header = '') {
  const out = {};
  header.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  });
  return out;
}

/* ---------- Гость (нужен только для отзывов) ---------- */
const GUEST_COOKIE = 'nt_guest';
const GUEST_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 дней

function createGuestCookie(guest, secret) {
  const token = sign({ ...guest, exp: Date.now() + GUEST_TTL_MS }, secret);
  return `${GUEST_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${GUEST_TTL_MS / 1000}`;
}

function clearGuestCookie() {
  return `${GUEST_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

function getGuest(req, secret) {
  const data = unsign(parseCookies(req.headers.cookie)[GUEST_COOKIE], secret);
  return data && data.exp > Date.now() && data.id && data.name ? { id: data.id, name: data.name } : null;
}

module.exports = { createGuestCookie, clearGuestCookie, getGuest };
