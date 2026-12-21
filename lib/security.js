// Безопасность админки Nine Studio:
// регистрация администратора по одноразовому ключу, хранение паролей (scrypt),
// серверные сессии, защита от перебора, подтверждение входа кодом из Telegram и журнал событий.
const crypto = require('crypto');
const db = require('./db');

/* ---------- Пароли ---------- */
// scrypt с усиленными параметрами: один подбор пароля стоит ~32 МБ памяти и десятки миллисекунд
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 };
const KEYLEN = 64;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password.normalize('NFKC'), salt, KEYLEN, SCRYPT).toString('hex');
  return { algo: 'scrypt2', salt, hash };
}

function verifyPassword(password, record) {
  if (typeof password !== 'string' || !record?.salt || !record?.hash) return false;
  const v2 = record.algo === 'scrypt2';
  const actual = crypto.scryptSync(v2 ? password.normalize('NFKC') : password, record.salt, KEYLEN, v2 ? SCRYPT : {});
  const expected = Buffer.from(record.hash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

// Подставной хеш: проверяем пароль даже при неверном логине, чтобы время ответа не выдавало,
// существует ли такой логин
const DUMMY = hashPassword(crypto.randomBytes(12).toString('hex'));

const COMMON = new Set([
  'password', 'password1', 'password123', 'passwort', 'passwort1', 'qwerty', 'qwerty123', 'qwertyuiop',
  '123456', '12345678', '123456789', '1234567890', '1q2w3e4r', '1q2w3e4r5t', 'qwe123', 'admin', 'admin123',
  'administrator', 'letmein', 'welcome', 'iloveyou', 'monkey', 'dragon', 'football', 'baseball', 'abc123',
  'zaq12wsx', 'asdfghjkl', 'йцукенгшщз', 'пароль', 'пароль123', 'nine', 'ninestudio', 'nine studio', 'nein2nine',
]);

// Возвращает код ошибки или null, если пароль подходит
function checkPassword(password, login = '') {
  if (typeof password !== 'string' || password.length < 10) return 'pw_short';
  if (password.length > 200) return 'pw_long';
  const lower = password.toLowerCase();
  if (COMMON.has(lower) || COMMON.has(lower.replace(/[\d!@#$%^&*.]+$/, ''))) return 'pw_common';
  if (login && login.length >= 3 && lower.includes(login.toLowerCase())) return 'pw_login';
  if (new Set(password).size < 5) return 'pw_simple';
  const classes = [/[a-zа-яäöüß]/, /[A-ZА-ЯÄÖÜ]/, /\d/, /[^\p{L}\d]/u].filter((re) => re.test(password)).length;
  if (classes < 3 && password.length < 16) return 'pw_simple';
  return null;
}

const LOGIN_RE = /^[A-Za-z0-9_.-]{3,32}$/;

/* ---------- Журнал безопасности ---------- */
const LOG_MAX = 200;

function log(type, req, extra = {}) {
  const state = db.load();
  if (!Array.isArray(state.securityLog)) state.securityLog = [];
  state.securityLog.unshift({ type, at: new Date().toISOString(), ip: clientIp(req), ua: shortUa(req), ...extra });
  state.securityLog.length = Math.min(state.securityLog.length, LOG_MAX);
  db.save();
}

function clientIp(req) {
  return req ? String(req.ip || req.socket?.remoteAddress || '').replace(/^::ffff:/, '') : '';
}

// «Chrome · Windows» вместо длинной строки User-Agent
function shortUa(req) {
  const ua = String(req?.headers?.['user-agent'] || '');
  if (!ua) return '';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : ua.split(/[\s/]/)[0].slice(0, 20);
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${browser} · ${os}` : browser;
}

/* ---------- Ключ первичной регистрации ---------- */
// Пока администратора нет, зарегистрироваться можно только с ключом, который сервер
// показывает в своей консоли (и присылает владельцу в Telegram, если бот уже привязан).
let setupKeyHash = null;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // без похожих 0/O и 1/I

function createSetupKey() {
  const bytes = crypto.randomBytes(16);
  let raw = '';
  for (const b of bytes) raw += ALPHABET[b % ALPHABET.length];
  const key = raw.match(/.{4}/g).join('-');
  setupKeyHash = sha256(normalizeKey(key));
  return key;
}

const normalizeKey = (k) => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const sha256 = (s) => crypto.createHash('sha256').update(s).digest();

function checkSetupKey(key) {
  if (!setupKeyHash) return false;
  return crypto.timingSafeEqual(sha256(normalizeKey(key)), setupKeyHash);
}

function clearSetupKey() {
  setupKeyHash = null;
}

/* ---------- Сессии (на сервере, их можно отозвать) ---------- */
const COOKIE = 'nt_session';
const IDLE_MS = 12 * 60 * 60 * 1000; // без активности — 12 часов
const ABSOLUTE_MS = 7 * 24 * 60 * 60 * 1000; // в любом случае — не дольше недели
const TOUCH_MS = 60 * 1000;

const sessions = () => {
  const state = db.load();
  if (!Array.isArray(state.sessions)) state.sessions = [];
  return state.sessions;
};
const tokenHash = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

function cookieFlags(req) {
  const secure = req.secure || process.env.COOKIE_SECURE === '1';
  return `HttpOnly; SameSite=Strict; Path=/${secure ? '; Secure' : ''}`;
}

function createSession(req, res) {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  const admin = db.load().admin;
  const list = sessions().filter((s) => s.exp > now);
  list.unshift({
    id: crypto.randomBytes(8).toString('hex'),
    hash: tokenHash(token),
    v: admin.version,
    ip: clientIp(req),
    ua: shortUa(req),
    createdAt: new Date(now).toISOString(),
    lastSeen: now,
    exp: now + ABSOLUTE_MS,
  });
  db.load().sessions = list.slice(0, 20);
  db.save();
  res.append('Set-Cookie', `${COOKIE}=${token}; ${cookieFlags(req)}; Max-Age=${ABSOLUTE_MS / 1000}`);
  return list[0];
}

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return '';
}

// Находит действующую сессию запроса (и продлевает её); null — если сессии нет
function getSession(req) {
  const token = readCookie(req, COOKIE);
  if (!token || token.length > 100) return null;
  const admin = db.load().admin;
  if (!admin) return null;
  const hash = Buffer.from(tokenHash(token), 'hex');
  const now = Date.now();
  const session = sessions().find((s) => {
    const h = Buffer.from(s.hash, 'hex');
    return h.length === hash.length && crypto.timingSafeEqual(h, hash);
  });
  if (!session) return null;
  if (session.v !== admin.version || session.exp <= now || now - session.lastSeen > IDLE_MS) {
    revokeSession(session.id);
    return null;
  }
  if (now - session.lastSeen > TOUCH_MS) {
    session.lastSeen = now;
    session.ip = clientIp(req);
    db.save();
  }
  return session;
}

function revokeSession(id) {
  const state = db.load();
  const before = sessions().length;
  state.sessions = sessions().filter((s) => s.id !== id);
  if (state.sessions.length !== before) db.save();
}

function revokeAll(exceptId = null) {
  const state = db.load();
  const before = sessions().length;
  state.sessions = sessions().filter((s) => s.id === exceptId);
  if (state.sessions.length !== before) db.save();
  return before - state.sessions.length;
}

function clearCookie(req, res) {
  res.append('Set-Cookie', `${COOKIE}=; ${cookieFlags(req)}; Max-Age=0`);
}

function listSessions(currentId) {
  const now = Date.now();
  return sessions()
    .filter((s) => s.exp > now && now - s.lastSeen <= IDLE_MS)
    .map((s) => ({ id: s.id, ip: s.ip, ua: s.ua, createdAt: s.createdAt, lastSeen: new Date(s.lastSeen).toISOString(), current: s.id === currentId }));
}

/* ---------- Защита от перебора ---------- */
// По IP: 10 неудач за 15 минут → пауза до конца окна.
// По учётной записи: после 5 неудач подряд вход закрывается на 1 минуту, дальше пауза удваивается (до 15 минут).
const ipFails = new Map();
const IP_WINDOW = 15 * 60 * 1000;
const IP_MAX = 10;
const account = { fails: 0, lockedUntil: 0 };
const ACC_FREE = 5;
const ACC_MAX_LOCK = 15 * 60 * 1000;

function lockedFor(req) {
  const now = Date.now();
  const f = ipFails.get(clientIp(req));
  if (f && now - f.first <= IP_WINDOW && f.count >= IP_MAX) return f.first + IP_WINDOW - now;
  if (account.lockedUntil > now) return account.lockedUntil - now;
  return 0;
}

// Возвращает true, если эта неудача только что закрыла вход
function registerFailure(req) {
  const now = Date.now();
  const ip = clientIp(req);
  const f = ipFails.get(ip);
  if (!f || now - f.first > IP_WINDOW) ipFails.set(ip, { count: 1, first: now });
  else f.count += 1;
  if (ipFails.size > 5000) ipFails.clear(); // не даём таблице разрастись

  account.fails += 1;
  if (account.fails >= ACC_FREE) {
    const lock = Math.min(ACC_MAX_LOCK, 60 * 1000 * 2 ** (account.fails - ACC_FREE));
    account.lockedUntil = now + lock;
    return true;
  }
  return false;
}

function clearFailures(req) {
  ipFails.delete(clientIp(req));
  account.fails = 0;
  account.lockedUntil = 0;
}

function lockAccount(ms) {
  account.lockedUntil = Math.max(account.lockedUntil, Date.now() + ms);
}

/* ---------- Подтверждение входа кодом ---------- */
const pending = new Map();
const CODE_TTL = 5 * 60 * 1000;
const CODE_TRIES = 5;

function createPending(req) {
  const id = crypto.randomBytes(16).toString('base64url');
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const now = Date.now();
  for (const [key, p] of pending) if (p.exp <= now) pending.delete(key);
  pending.set(id, { codeHash: sha256(code), exp: now + CODE_TTL, tries: 0, ip: clientIp(req), ua: shortUa(req) });
  return { id, code };
}

// 'ok' | 'wrong' | 'expired'
function checkPending(id, code) {
  const p = pending.get(String(id || ''));
  if (!p || p.exp <= Date.now() || p.denied) {
    pending.delete(String(id || ''));
    return p?.denied ? 'denied' : 'expired';
  }
  const ok = /^\d{6}$/.test(String(code || '')) && crypto.timingSafeEqual(sha256(String(code)), p.codeHash);
  if (ok) {
    pending.delete(id);
    return 'ok';
  }
  p.tries += 1;
  if (p.tries >= CODE_TRIES) pending.delete(id);
  return 'wrong';
}

function denyPending(id) {
  const p = pending.get(id);
  if (!p) return null;
  p.denied = true;
  return p;
}

const pendingInfo = (id) => pending.get(id) || null;

/* ---------- Подделка запросов с чужих сайтов ---------- */
// Изменяющие запросы принимаем только со своего сайта
function sameOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const site = req.headers['sec-fetch-site'];
  if (site && !['same-origin', 'none'].includes(site)) return res.status(403).json({ error: 'forbidden' });
  const origin = req.headers.origin;
  if (origin && origin !== 'null') {
    let host = '';
    try { host = new URL(origin).host; } catch { /* неверный Origin */ }
    if (host !== req.headers.host) return res.status(403).json({ error: 'forbidden' });
  } else if (origin === 'null') {
    return res.status(403).json({ error: 'forbidden' });
  }
  return next();
}

/* ---------- Заголовки безопасности ---------- */
function headers(req, res, next) {
  res.setHeader('Content-Security-Policy', [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "connect-src 'self'",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '));
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  if (req.secure) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  next();
}

module.exports = {
  hashPassword, verifyPassword, checkPassword, DUMMY, LOGIN_RE,
  log, clientIp, shortUa,
  createSetupKey, checkSetupKey, clearSetupKey,
  createSession, getSession, revokeSession, revokeAll, clearCookie, listSessions,
  lockedFor, registerFailure, clearFailures, lockAccount,
  createPending, checkPending, denyPending, pendingInfo, CODE_TTL,
  sameOrigin, headers,
};
