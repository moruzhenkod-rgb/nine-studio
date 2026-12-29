const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
// Настройки из .env (если файл есть) — до подключения модулей, которые их читают
try { process.loadEnvFile(path.join(__dirname, '.env')); } catch { /* .env необязателен */ }

const db = require('./lib/db');
const auth = require('./lib/auth');
const security = require('./lib/security');
const telegram = require('./lib/telegram');
const items = require('./lib/items');
const proxy = require('./lib/proxy');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const VIEWS = path.join(__dirname, 'views');
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SESSION_SECRET) {
  console.warn('SESSION_SECRET не задан в .env — гостям придётся заново представиться после перезапуска.');
}

// Первый запуск: администратора ещё нет — регистрация на /setup по одноразовому ключу.
// Ключ печатается в консоли сервера (и приходит в Telegram, если бот уже привязан).
let setupKey = null;
const needsSetup = () => !db.load().admin;
function announceSetupKey() {
  setupKey = security.createSetupKey();
  const line = '─'.repeat(54);
  console.log(`\n${line}\n  Администратор ещё не зарегистрирован.\n  Откройте /setup и введите ключ:  ${setupKey}\n  Ключ одноразовый и меняется при каждом запуске сервера.\n${line}\n`);
}
if (needsSetup()) announceSetupKey();

const legal = require('./lib/legal');
const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) { // за nginx/Cloudflare: 1 (число прокси) или список адресов
  const tp = process.env.TRUST_PROXY.trim();
  app.set('trust proxy', /^\d+$/.test(tp) ? Number(tp) : tp);
}
app.use(security.headers);
app.use('/api', security.sameOrigin);
// Демо-проект «Онлайн-запись» работает в своём контейнере (NestJS, GraphQL, WebSocket)
const BOOKING = process.env.BOOKING_URL || 'http://127.0.0.1:3001';
app.all('/api/booking', proxy.forward(BOOKING));
const SALES = process.env.SALES_URL || 'http://127.0.0.1:3002';
app.get('/api/sales/:name', proxy.forward(SALES));
const STATUS = process.env.STATUS_URL || 'http://127.0.0.1:3003';
app.all('/api/status/:name', proxy.forward(STATUS));
const DOCS = process.env.DOCS_URL || 'http://127.0.0.1:3004';
app.all('/api/docs/:name', proxy.forward(DOCS));
// Обычные запросы — маленькие; загрузка скриншотов (base64) — до 12 МБ
const smallJson = express.json({ limit: '50kb' });
const bigJson = express.json({ limit: '12mb' });
app.use((req, res, next) =>
  (req.method === 'POST' && /^\/api\/admin\/projects\/[^/]+\/images$/.test(req.path) ? bigJson : smallJson)(req, res, next));

const UPLOADS = path.join(db.DATA_DIR, 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });
app.use('/uploads', express.static(UPLOADS, { maxAge: '7d', fallthrough: false }));

const isAdmin = (req) => Boolean(security.getSession(req));
const requireAdmin = (req, res, next) => {
  const session = security.getSession(req);
  if (!session) return res.status(401).json({ error: 'unauthorized' });
  req.session = session;
  return next();
};

/* ---------- Публичная часть: проекты и отзывы ---------- */

const publicProject = (p) => ({
  id: p.id, title: p.title, description: p.description, tags: p.tags, areas: p.areas || [], year: p.year, url: p.url,
  images: (p.images || []).map((name) => `/uploads/${name}`),
});

/* ---------- Посещения ---------- */
// Если база счётчика не откроется, сайт работает дальше
const { BLOCKS } = require('./lib/visits');
let visits = null;
try { visits = require('./lib/visits').createVisits(path.join(db.DATA_DIR, 'visits.db')); } catch (e) { console.warn('Счётчик посещений не запустился:', e.message); }
const demoPages = () => { try { return fs.readdirSync(path.join(PUBLIC, 'demos')); } catch { return []; } };
const PAGES = new Set(['/', '/releases/', ...demoPages().map((d) => `/demos/${d}/`)]);

const releases = require('./lib/releases').createReleases(path.join(db.DATA_DIR, 'releases.json'));
app.get('/api/releases', async (req, res) => {
  res.set('Cache-Control', 'no-store').json(await releases());
});

const AREAS = ['frontend', 'backend', 'db', 'mobile', 'ai', 'devops'];
// Что можно нажать на главной (data-click в index.html и main.js). После двоеточия — id проекта или блока
const CLICKS = new Set(['logo', 'menu', 'lang:ru', 'lang:de', 'lang:en', 'hero:projects', 'hero:review', 'hero:scroll', 'reviews:review', 'form:name', 'form:send', 'legal:impressum', 'legal:datenschutz',
  ...['top', 'about', 'projects', 'services', 'reviews'].map((x) => `nav:${x}`), ...['all', ...AREAS].map((x) => `filter:${x}`), ...BLOCKS.map((x) => `miss:${x}`)]);

app.post('/api/visit', (req, res) => {
  const { page, project, ref, from, steps } = req.body || {};
  const shown = db.load().projects.filter((p) => p.visible);
  const projectAt = (at) => (PAGES.has(at) && at !== '/' ? shown.find((p) => { try { return new URL(p.url).pathname === at && p.url.includes(req.hostname); } catch { return false; } }) : null);
  if (steps !== undefined) {
    const isProject = (id) => shown.some((p) => p.id === id);
    const known = (kind, what) => (kind === 'block' ? BLOCKS.includes(what) : kind === 'project' || kind === 'demo' ? isProject(what)
      : kind === 'click' && (CLICKS.has(what) || (/^(shots|slide|open|card):/.test(what) && isProject(what.slice(what.indexOf(':') + 1)))));
    // Демо называет свою страницу, в базу идёт id проекта
    const demoSteps = (list) => (Array.isArray(list) ? list.map((s) => (s?.kind === 'demo' ? { ...s, what: projectAt(s.what)?.id } : s)) : list);
    try {
      if (visits && !isAdmin(req)) visits.addSteps({ ip: req.ip, ua: String(req.headers['user-agent'] || '').slice(0, 400), steps: demoSteps(steps), known });
    } catch (e) { console.warn('Действия не записаны:', e.message); }
    return res.status(204).end();
  }
  // Страница демо и её карточка на главной — один и тот же проект
  const hit = typeof project === 'string' ? shown.find((p) => p.id === project)
    : projectAt(page);
  const known = typeof project === 'string' ? Boolean(hit) : PAGES.has(page);
  if (known && visits && !isAdmin(req)) {
    try {
      visits.add({
        ip: req.ip, ua: String(req.headers['user-agent'] || '').slice(0, 400), host: req.hostname,
        page: hit ? `p:${hit.id}` : page, view: typeof project !== 'string', ref, from, lang: String(req.headers['accept-language'] || '').slice(0, 20),
      });
    } catch (e) { console.warn('Посещение не записано:', e.message); }
  }
  return res.status(204).end(); // ответ всегда одинаковый
});

app.get('/api/projects', (req, res) => {
  const list = db.load().projects
    .filter((p) => p.visible)
    .sort((a, b) => a.order - b.order)
    .map(publicProject);
  res.json(list);
});

const publicReview = (r) => ({ id: r.id, name: r.name, rating: r.rating, text: r.text, createdAt: r.createdAt });

app.get('/api/reviews', (req, res) => {
  const list = db.load().reviews
    .filter((r) => r.status === 'approved')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map(publicReview);
  res.json(list);
});

// Гость «входит» только чтобы оставить отзыв: достаточно имени.
app.post('/api/guest/login', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 2 || name.length > 40) return res.status(400).json({ error: 'invalid_name' });
  const guest = { id: db.newId(), name };
  res.setHeader('Set-Cookie', auth.createGuestCookie(guest, SECRET));
  res.json({ name });
});

app.get('/api/guest/me', (req, res) => {
  const guest = auth.getGuest(req, SECRET);
  res.json(guest ? { name: guest.name } : null);
});

app.post('/api/guest/logout', (req, res) => {
  res.setHeader('Set-Cookie', auth.clearGuestCookie());
  res.json({ ok: true });
});

const REVIEW_COOLDOWN_MS = 10 * 60 * 1000;

app.post('/api/reviews', (req, res) => {
  const guest = auth.getGuest(req, SECRET);
  if (!guest) return res.status(401).json({ error: 'guest_required' });
  const rating = Number(req.body?.rating);
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'invalid_rating' });
  if (text.length < 5 || text.length > 1000) return res.status(400).json({ error: 'invalid_text' });

  const state = db.load();
  const last = state.reviews.find((r) => r.guestId === guest.id);
  if (last && Date.now() - Date.parse(last.createdAt) < REVIEW_COOLDOWN_MS) {
    return res.status(429).json({ error: 'too_soon' });
  }
  const review = {
    id: db.newId(), guestId: guest.id, name: guest.name, rating, text,
    status: 'pending', createdAt: new Date().toISOString(),
  };
  state.reviews.unshift(review);
  db.save();
  telegram.notifyReview(review);
  res.status(201).json({ ok: true });
});

/* ---------- Регистрация администратора (один раз) ---------- */

const who = (req) => [security.shortUa(req), `IP ${security.clientIp(req)}`].filter(Boolean).join(' · ');
const setupFails = new Map();

app.get('/api/setup/status', (req, res) => {
  res.json({ needed: needsSetup(), telegram: needsSetup() && telegram.securityReady() });
});

// Повторно прислать ключ владельцу в Telegram (если бот привязан)
app.post('/api/setup/send-key', async (req, res) => {
  if (!needsSetup()) return res.status(404).json({ error: 'not_found' });
  if (!telegram.securityReady()) return res.status(400).json({ error: 'no_telegram' });
  announceSetupKey();
  const ok = await telegram.sendSecurity('setupKey', { key: setupKey });
  res.status(ok ? 200 : 502).json(ok ? { ok: true } : { error: 'send_failed' });
});

app.post('/api/setup', (req, res) => {
  if (!needsSetup()) return res.status(404).json({ error: 'not_found' });
  const ip = security.clientIp(req);
  const fails = setupFails.get(ip) || 0;
  if (fails >= 10) return res.status(429).json({ error: 'too_many_attempts' });

  const { login, password, key } = req.body || {};
  if (!security.checkSetupKey(key)) {
    setupFails.set(ip, fails + 1);
    security.log('setup_bad_key', req);
    return res.status(403).json({ error: 'bad_key' });
  }
  const name = typeof login === 'string' ? login.trim() : '';
  if (!security.LOGIN_RE.test(name)) return res.status(400).json({ error: 'bad_login' });
  const weak = security.checkPassword(password, name);
  if (weak) return res.status(400).json({ error: weak });

  const state = db.load();
  state.admin = { login: name, ...security.hashPassword(password), version: 1, twoFactor: true, registeredAt: new Date().toISOString() };
  state.sessions = [];
  db.save();
  security.clearSetupKey();
  setupKey = null;
  setupFails.clear();
  security.log('registered', req, { login: name });
  security.createSession(req, res);
  telegram.sendSecurity('registered', { login: name, who: who(req) });
  res.json({ ok: true });
});

/* ---------- Вход / выход администратора ---------- */

const lockedMinutes = (ms) => Math.max(1, Math.ceil(ms / 60000));
const twoFactorOn = () => db.load().admin?.twoFactor !== false && telegram.securityReady();

function finishLogin(req, res) {
  security.clearFailures(req);
  const session = security.createSession(req, res);
  security.log('login', req);
  telegram.sendSecurity('loginOk', { who: who(req) }, [[{ key: 'btnKill', data: `sec:kill:${session.id}` }]]);
  res.json({ ok: true });
}

app.post('/api/admin/login', async (req, res) => {
  if (needsSetup()) return res.status(409).json({ error: 'setup_required' });
  const wait = security.lockedFor(req);
  if (wait) return res.status(429).json({ error: 'too_many_attempts', minutes: lockedMinutes(wait) });

  const { login, password } = req.body || {};
  const admin = db.load().admin;
  const loginOk = typeof login === 'string' && login.trim().toLowerCase() === admin.login.toLowerCase();
  // Пароль проверяем всегда, даже при неверном логине — по времени ответа нельзя угадать логин
  const passOk = security.verifyPassword(typeof password === 'string' ? password : '', loginOk ? admin : security.DUMMY);

  if (!loginOk || !passOk) {
    const locked = security.registerFailure(req);
    security.log('login_failed', req, { login: String(login || '').slice(0, 40) });
    if (locked) {
      const minutes = lockedMinutes(security.lockedFor(req));
      security.log('locked', req, { minutes });
      telegram.sendSecurity('locked', { min: minutes, who: who(req) });
    }
    return res.status(401).json({ error: 'invalid_credentials' });
  }

  // Старый формат хеша (пароль из .env) — переводим на усиленный
  if (admin.algo !== 'scrypt2') {
    Object.assign(admin, security.hashPassword(password));
    db.save();
  }

  if (!twoFactorOn()) return finishLogin(req, res);

  const { id, code } = security.createPending(req);
  const sent = await telegram.sendSecurity('loginCode', { code, who: who(req) }, [[{ key: 'btnDeny', data: `sec:deny:${id}` }]]);
  if (!sent) return res.status(502).json({ error: 'code_send_failed' });
  security.log('code_sent', req);
  res.json({ step: 'code', pending: id, ttl: security.CODE_TTL });
});

app.post('/api/admin/login/code', (req, res) => {
  if (security.pendingInfo(String(req.body?.pending || ''))?.denied) {
    security.checkPending(req.body.pending, ''); // удаляет отклонённый запрос
    return res.status(410).json({ error: 'denied' });
  }
  const wait = security.lockedFor(req);
  if (wait) return res.status(429).json({ error: 'too_many_attempts', minutes: lockedMinutes(wait) });
  const { pending, code } = req.body || {};
  const result = security.checkPending(pending, String(code || '').replace(/\D/g, ''));
  if (result === 'ok') return finishLogin(req, res);
  if (result === 'wrong') {
    security.registerFailure(req);
    security.log('code_failed', req);
    return res.status(401).json({ error: 'wrong_code' });
  }
  return res.status(410).json({ error: result === 'denied' ? 'denied' : 'code_expired' });
});

app.post('/api/admin/logout', (req, res) => {
  const session = security.getSession(req);
  if (session) security.revokeSession(session.id);
  security.clearCookie(req, res);
  res.json({ ok: true });
});

// Кнопки в Telegram: «Это не я» (отклонить вход) и «Завершить все сессии»
telegram.onSecurity((data) => {
  const [, action, id] = data.split(':');
  if (action === 'deny') {
    const p = security.denyPending(id);
    if (!p) return { key: 'gone' };
    security.lockAccount(30 * 60 * 1000);
    security.log('denied', null, { ip: p.ip, ua: p.ua });
    return { key: 'denied' };
  }
  if (action === 'kill') {
    const n = security.revokeAll();
    security.log('revoked_all', null, { count: n });
    return { key: 'killed', vars: { n } };
  }
  return null;
});

app.use('/api/admin', requireAdmin);

app.get('/api/admin/visits', (req, res) => {
  if (!visits) return res.status(503).json({ error: 'visits_off' });
  const days = [1, 7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  return res.json(visits.report(days));
});

// Impressum и Datenschutz: данные владельца
app.get('/api/admin/legal', (req, res) => res.json(db.load().legal || null));
app.put('/api/admin/legal', (req, res) => {
  const { owner, error } = legal.clean(req.body);
  if (error) return res.status(400).json({ error: `invalid_${error}` });
  db.load().legal = owner;
  db.save();
  return res.json(owner);
});

app.get('/api/admin/me', (req, res) => res.json({ login: db.load().admin.login }));

// Живые обновления (Server-Sent Events): вкладка админки узнаёт об изменениях сразу,
// например когда задачу отметили «Готово» в Telegram
app.get('/api/admin/events', (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 3000\n\n');
  const onChange = () => res.write(`event: change\ndata: ${Date.now()}\n\n`);
  const ping = setInterval(() => res.write(': ping\n\n'), 25000); // держим соединение живым
  const onVisit = () => res.write('event: visit\ndata: 1\n\n');
  db.events.on('change', onChange);
  visits?.events.on('visit', onVisit);
  req.on('close', () => {
    clearInterval(ping);
    db.events.off('change', onChange);
    visits?.events.off('visit', onVisit);
  });
});

app.post('/api/admin/password', (req, res) => {
  const { current, next } = req.body || {};
  const state = db.load();
  if (typeof current !== 'string' || !security.verifyPassword(current, state.admin)) {
    security.log('password_failed', req);
    return res.status(400).json({ error: 'wrong_password' });
  }
  const weak = security.checkPassword(next, state.admin.login);
  if (weak) return res.status(400).json({ error: weak });
  Object.assign(state.admin, security.hashPassword(next), { version: state.admin.version + 1 });
  db.save();
  // Все сессии, включая чужие, становятся недействительными — текущему админу выдаём новую
  security.revokeAll();
  security.createSession(req, res);
  security.log('password_changed', req);
  telegram.sendSecurity('pwChanged', { who: who(req) });
  res.json({ ok: true });
});

app.get('/api/admin/security', (req, res) => {
  const state = db.load();
  res.json({
    login: state.admin.login,
    registeredAt: state.admin.registeredAt || null,
    twoFactor: state.admin.twoFactor !== false,
    telegramReady: telegram.securityReady(),
    sessions: security.listSessions(req.session.id),
    log: (state.securityLog || []).slice(0, 30),
  });
});

app.delete('/api/admin/sessions/:id', (req, res) => {
  security.revokeSession(req.params.id);
  if (req.params.id === req.session.id) security.clearCookie(req, res);
  security.log('session_revoked', req);
  res.json({ ok: true });
});

app.post('/api/admin/sessions/revoke-others', (req, res) => {
  const n = security.revokeAll(req.session.id);
  security.log('revoked_others', req, { count: n });
  res.json({ ok: true, count: n });
});

// Выключить подтверждение входа можно только паролем
app.put('/api/admin/security/2fa', (req, res) => {
  const { enabled, password } = req.body || {};
  const state = db.load();
  if (!enabled && !security.verifyPassword(password, state.admin)) {
    security.log('password_failed', req);
    return res.status(400).json({ error: 'wrong_password' });
  }
  state.admin.twoFactor = Boolean(enabled);
  db.save();
  security.log(enabled ? 'tfa_on' : 'tfa_off', req);
  telegram.sendSecurity(enabled ? 'tfaOn' : 'tfaOff', { who: who(req) });
  res.json({ ok: true, twoFactor: state.admin.twoFactor });
});

/* ---------- Задачи ---------- */

const PRIORITIES = ['low', 'medium', 'high'];
const STATUSES = ['open', 'done'];

function cleanTask(body, existing = {}) {
  const t = { ...existing };
  if ('title' in body || !existing.id) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title || title.length > 200) return { error: 'invalid_title' };
    t.title = title;
  }
  if ('description' in body) {
    const d = typeof body.description === 'string' ? body.description.trim() : '';
    if (d.length > 2000) return { error: 'invalid_description' };
    t.description = d;
  }
  if ('priority' in body) {
    if (!PRIORITIES.includes(body.priority)) return { error: 'invalid_priority' };
    t.priority = body.priority;
  }
  if ('status' in body) {
    if (!STATUSES.includes(body.status)) return { error: 'invalid_status' };
    t.status = body.status;
  }
  if ('due' in body) {
    if (body.due === null || body.due === '') t.due = null;
    else if (typeof body.due === 'string' && !Number.isNaN(Date.parse(body.due))) t.due = new Date(body.due).toISOString();
    else return { error: 'invalid_due' };
    // Срок поменяли в админке — напоминание из Telegram («Напомни …», «Отложить») больше не актуально
    if (t.due !== existing.due) delete t.remindAt;
  }
  return { task: t };
}

app.get('/api/admin/tasks', (req, res) => res.json(db.load().tasks));

app.post('/api/admin/tasks', (req, res) => {
  const { task, error } = cleanTask(req.body || {});
  if (error) return res.status(400).json({ error });
  const now = new Date().toISOString();
  const created = {
    id: db.newId(),
    description: '',
    priority: 'medium',
    status: 'open',
    due: null,
    ...task,
    createdAt: now,
    updatedAt: now,
  };
  db.load().tasks.unshift(created);
  db.save();
  res.status(201).json(created);
});

// Быстрое добавление строкой: «купить домен завтра в 15 срочно»
const quickText = (body) => (typeof body?.text === 'string' ? body.text.trim().slice(0, 2200) : '');

app.post('/api/admin/tasks/parse', (req, res) => {
  const text = quickText(req.body);
  if (!text) return res.json({ title: '', due: null, priority: 'medium' });
  const p = items.parseTaskText(text);
  res.json({ title: p.title, due: p.due ? p.due.toISOString() : null, priority: p.priority });
});

app.post('/api/admin/tasks/quick', (req, res) => {
  const text = quickText(req.body);
  if (!text) return res.status(400).json({ error: 'invalid_title' });
  const p = items.parseTaskText(text);
  const task = items.addTask(p.title, { source: 'admin', description: p.description, due: p.due, priority: p.priority });
  if (!task) return res.status(400).json({ error: 'invalid_title' });
  res.status(201).json(task);
});

app.patch('/api/admin/tasks/:id', (req, res) => {
  const tasks = db.load().tasks;
  const i = tasks.findIndex((t) => t.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'not_found' });
  const { task, error } = cleanTask(req.body || {}, tasks[i]);
  if (error) return res.status(400).json({ error });
  tasks[i] = { ...task, updatedAt: new Date().toISOString() };
  db.save();
  res.json(tasks[i]);
});

app.delete('/api/admin/tasks/:id', (req, res) => {
  const state = db.load();
  const before = state.tasks.length;
  state.tasks = state.tasks.filter((t) => t.id !== req.params.id);
  if (state.tasks.length === before) return res.status(404).json({ error: 'not_found' });
  db.save();
  res.json({ ok: true });
});

/* ---------- Идеи ---------- */

app.get('/api/admin/ideas', (req, res) => res.json(db.load().ideas));

app.post('/api/admin/ideas', (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text : '';
  if (text.trim().length > items.MAX_IDEA) return res.status(400).json({ error: 'too_long' });
  const idea = items.addIdea(text);
  if (!idea) return res.status(400).json({ error: 'invalid_text' });
  res.status(201).json(idea);
});

app.patch('/api/admin/ideas/:id', (req, res) => {
  const idea = db.load().ideas.find((x) => x.id === req.params.id);
  if (!idea) return res.status(404).json({ error: 'not_found' });
  const text = typeof req.body?.text === 'string' ? req.body.text.replace(/\r/g, '').trim() : '';
  if (!text || text.length > items.MAX_IDEA) return res.status(400).json({ error: 'invalid_text' });
  idea.text = text;
  idea.updatedAt = new Date().toISOString();
  db.save();
  res.json(idea);
});

app.delete('/api/admin/ideas/:id', (req, res) => {
  const state = db.load();
  const before = state.ideas.length;
  state.ideas = state.ideas.filter((x) => x.id !== req.params.id);
  if (state.ideas.length === before) return res.status(404).json({ error: 'not_found' });
  db.save();
  res.json({ ok: true });
});

app.post('/api/admin/ideas/:id/to-task', (req, res) => {
  const task = items.ideaToTask(req.params.id);
  if (!task) return res.status(404).json({ error: 'not_found' });
  res.status(201).json(task);
});

/* ---------- Проекты (портфолио) ---------- */

// Направления для фильтра на сайте

function cleanProject(body, existing = {}) {
  const p = { ...existing };
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  if ('title' in body || !existing.id) {
    const title = str(body.title, 80);
    if (!title) return { error: 'invalid_title' };
    p.title = title;
  }
  if ('description' in body) {
    const d = body.description || {};
    p.description = { ru: str(d.ru, 600), de: str(d.de, 600), en: str(d.en, 600) };
  }
  if ('tags' in body) {
    if (!Array.isArray(body.tags)) return { error: 'invalid_tags' };
    p.tags = body.tags.map((t) => str(t, 24)).filter(Boolean).slice(0, 8);
  }
  if ('areas' in body) {
    if (!Array.isArray(body.areas)) return { error: 'invalid_areas' };
    p.areas = AREAS.filter((a) => body.areas.includes(a));
  }
  if ('year' in body) {
    const y = body.year === '' || body.year === null ? null : Number(body.year);
    if (y !== null && (!Number.isInteger(y) || y < 2000 || y > 2100)) return { error: 'invalid_year' };
    p.year = y;
  }
  if ('url' in body) {
    const url = str(body.url, 300);
    if (url && !/^https?:\/\/\S+$/i.test(url)) return { error: 'invalid_url' };
    p.url = url;
  }
  if ('visible' in body) p.visible = Boolean(body.visible);
  if ('order' in body && Number.isInteger(body.order)) p.order = body.order;
  return { project: p };
}

app.get('/api/admin/projects', (req, res) =>
  res.json([...db.load().projects].sort((a, b) => a.order - b.order)));

app.post('/api/admin/projects', (req, res) => {
  const { project, error } = cleanProject(req.body || {});
  if (error) return res.status(400).json({ error });
  const state = db.load();
  const created = {
    id: db.newId(), description: { ru: '', de: '', en: '' }, tags: [], areas: [], images: [], year: null, url: '', visible: true,
    order: state.projects.reduce((m, p) => Math.max(m, p.order), -1) + 1,
    ...project, createdAt: new Date().toISOString(),
  };
  state.projects.push(created);
  db.save();
  res.status(201).json(created);
});

app.patch('/api/admin/projects/:id', (req, res) => {
  const list = db.load().projects;
  const i = list.findIndex((p) => p.id === req.params.id);
  if (i < 0) return res.status(404).json({ error: 'not_found' });
  const { project, error } = cleanProject(req.body || {}, list[i]);
  if (error) return res.status(400).json({ error });
  list[i] = project;
  db.save();
  res.json(project);
});

// Поменять местами с соседом: { direction: -1 | 1 }
app.post('/api/admin/projects/:id/move', (req, res) => {
  const list = [...db.load().projects].sort((a, b) => a.order - b.order);
  const i = list.findIndex((p) => p.id === req.params.id);
  const j = i + (req.body?.direction === -1 ? -1 : 1);
  if (i < 0) return res.status(404).json({ error: 'not_found' });
  if (j >= 0 && j < list.length) {
    [list[i].order, list[j].order] = [list[j].order, list[i].order];
    db.save();
  }
  res.json(list.sort((a, b) => a.order - b.order));
});

const removeUpload = (name) => fs.rm(path.join(UPLOADS, path.basename(name)), { force: true }, () => {});

app.delete('/api/admin/projects/:id', (req, res) => {
  const state = db.load();
  const project = state.projects.find((p) => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'not_found' });
  state.projects = state.projects.filter((p) => p !== project);
  db.save();
  (project.images || []).forEach(removeUpload);
  res.json({ ok: true });
});

/* ---------- Скриншоты проектов ---------- */

const MAX_IMAGES = 10;
// Тип файла определяем по содержимому, а не по имени
function detectImage(buf) {
  if (buf.length > 8 && buf.readUInt32BE(0) === 0x89504e47) return 'png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

app.post('/api/admin/projects/:id/images', (req, res) => {
  const project = db.load().projects.find((p) => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'not_found' });
  project.images = project.images || [];
  if (project.images.length >= MAX_IMAGES) return res.status(400).json({ error: 'too_many_images' });

  const match = typeof req.body?.data === 'string' && req.body.data.match(/^data:image\/[a-z+]+;base64,(.+)$/);
  if (!match) return res.status(400).json({ error: 'invalid_image' });
  const buf = Buffer.from(match[1], 'base64');
  const ext = detectImage(buf);
  if (!ext) return res.status(400).json({ error: 'invalid_image' });
  if (buf.length > 8 * 1024 * 1024) return res.status(400).json({ error: 'image_too_big' });

  const name = `${db.newId()}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS, name), buf);
  project.images.push(name);
  db.save();
  res.status(201).json(project);
});

// Сделать скриншот обложкой (первым)
app.post('/api/admin/projects/:id/images/:name/cover', (req, res) => {
  const project = db.load().projects.find((p) => p.id === req.params.id);
  if (!project || !(project.images || []).includes(req.params.name)) return res.status(404).json({ error: 'not_found' });
  project.images = [req.params.name, ...project.images.filter((n) => n !== req.params.name)];
  db.save();
  res.json(project);
});

app.delete('/api/admin/projects/:id/images/:name', (req, res) => {
  const project = db.load().projects.find((p) => p.id === req.params.id);
  if (!project || !(project.images || []).includes(req.params.name)) return res.status(404).json({ error: 'not_found' });
  project.images = project.images.filter((n) => n !== req.params.name);
  db.save();
  removeUpload(req.params.name);
  res.json(project);
});

/* ---------- Отзывы (модерация) ---------- */

app.get('/api/admin/reviews', (req, res) => res.json(db.load().reviews));

app.patch('/api/admin/reviews/:id', (req, res) => {
  const review = db.load().reviews.find((r) => r.id === req.params.id);
  if (!review) return res.status(404).json({ error: 'not_found' });
  if (!['pending', 'approved', 'hidden'].includes(req.body?.status)) return res.status(400).json({ error: 'invalid_status' });
  review.status = req.body.status;
  db.save();
  res.json(review);
});

app.delete('/api/admin/reviews/:id', (req, res) => {
  const state = db.load();
  const before = state.reviews.length;
  state.reviews = state.reviews.filter((r) => r.id !== req.params.id);
  if (state.reviews.length === before) return res.status(404).json({ error: 'not_found' });
  db.save();
  res.json({ ok: true });
});

/* ---------- Сводка ---------- */

app.get('/api/admin/stats', (req, res) => {
  const { tasks, users } = db.load();
  const now = Date.now();
  res.json({
    total: tasks.length,
    open: tasks.filter((t) => t.status === 'open').length,
    done: tasks.filter((t) => t.status === 'done').length,
    overdue: tasks.filter((t) => t.status === 'open' && t.due && Date.parse(t.due) < now).length,
    users: users.length,
    telegramConnected: telegram.status().running,
  });
});

/* ---------- Пользователи (все, кто писал Telegram-боту) ---------- */

app.get('/api/admin/users', (req, res) =>
  res.json([...db.load().users].sort((a, b) => Date.parse(b.linkedAt) - Date.parse(a.linkedAt))));

/* ---------- Telegram ---------- */

const maskToken = (t) => (t ? `${t.slice(0, 4)}…${t.slice(-4)}` : '');

function telegramView() {
  const s = telegram.settings();
  const codeValid = s.linkCode && Date.now() < s.linkCodeExp;
  return {
    ...telegram.status(),
    tokenMasked: maskToken(s.botToken),
    linked: Boolean(s.adminChatId),
    adminName: s.adminName,
    adminUsername: s.adminUsername,
    ownerUsername: s.ownerUsername,
    linkedAt: s.linkedAt,
    linkCode: codeValid ? s.linkCode : null,
    linkCodeExp: codeValid ? new Date(s.linkCodeExp).toISOString() : null,
    lang: s.lang,
    notify: s.notify,
  };
}

app.get('/api/admin/telegram', (req, res) => res.json(telegramView()));

// Сохранить токен: сначала проверяем его у Telegram (getMe)
app.put('/api/admin/telegram', async (req, res) => {
  const { botToken } = req.body || {};
  const s = telegram.settings();
  if (botToken === null) {
    telegram.unlink();
    Object.assign(s, { botToken: '', botUsername: '', botName: '' });
    db.save();
    telegram.restart();
    return res.json(telegramView());
  }
  const token = typeof botToken === 'string' ? botToken.trim() : '';
  if (!/^\d{5,}:[A-Za-z0-9_-]{30,}$/.test(token)) return res.status(400).json({ error: 'invalid_token' });
  let me;
  try {
    me = await telegram.verifyToken(token);
  } catch (err) {
    const unreachable = err.status === 0 || err.status >= 500;
    return res.status(unreachable ? 502 : 400).json({ error: unreachable ? 'telegram_unreachable' : 'invalid_token' });
  }
  // Другой бот — старая привязка чата к нему не относится
  if (s.botUsername && s.botUsername !== me.username) telegram.unlink();
  Object.assign(s, { botToken: token, botUsername: me.username, botName: me.name });
  db.save();
  telegram.restart();
  res.json(telegramView());
});

// Язык бота и какие уведомления присылать
app.put('/api/admin/telegram/settings', (req, res) => {
  const s = telegram.settings();
  const { lang, notify } = req.body || {};
  if (lang !== undefined) {
    if (!['ru', 'de'].includes(lang)) return res.status(400).json({ error: 'invalid_lang' });
    const changed = s.lang !== lang;
    s.lang = lang;
    if (changed) telegram.syncCommands();
  }
  if (notify && typeof notify === 'object') {
    for (const k of ['reviews', 'reminders', 'digest']) if (k in notify) s.notify[k] = Boolean(notify[k]);
    if ('digestHour' in notify) {
      const h = Number(notify.digestHour);
      if (!Number.isInteger(h) || h < 0 || h > 23) return res.status(400).json({ error: 'invalid_hour' });
      s.notify.digestHour = h;
    }
  }
  db.save();
  res.json(telegramView());
});

// Одноразовый код: админ отправляет боту /start <код>, и бот запоминает его чат
app.post('/api/admin/telegram/link', (req, res) => {
  if (!telegram.settings().botToken) return res.status(400).json({ error: 'no_token' });
  telegram.createLinkCode();
  res.json(telegramView());
});

// Владелец по нику из Telegram (@username): бот привяжет чат, когда этот человек напишет
app.put('/api/admin/telegram/owner', async (req, res) => {
  if (!telegram.settings().botToken) return res.status(400).json({ error: 'no_token' });
  const name = typeof req.body?.username === 'string'
    ? req.body.username.trim().replace(/^https?:\/\/t\.me\//i, '').replace(/^@/, '')
    : '';
  if (!/^[A-Za-z0-9_]{5,32}$/.test(name)) return res.status(400).json({ error: 'invalid_username' });
  const result = await telegram.setOwner(name);
  res.json({ ...telegramView(), ownerResult: result });
});

app.delete('/api/admin/telegram/link', (req, res) => {
  telegram.unlink();
  res.json(telegramView());
});

app.post('/api/admin/telegram/test', async (req, res) => {
  if (!telegram.settings().adminChatId) return res.status(400).json({ error: 'not_linked' });
  const ok = await telegram.sendTest();
  res.status(ok ? 200 : 502).json(ok ? { ok: true } : { error: 'send_failed' });
});

/* ---------- Страницы ---------- */

const noStore = (res) => res.setHeader('Cache-Control', 'no-store');

app.get('/admin', (req, res) => {
  if (needsSetup()) return res.redirect('/setup');
  if (!isAdmin(req)) return res.redirect('/login');
  noStore(res);
  res.sendFile(path.join(VIEWS, 'admin.html'));
});

// Вход в админку — отдельная страница, на сайте на неё нет заметных ссылок
app.get('/login', (req, res) => {
  if (needsSetup()) return res.redirect('/setup');
  if (isAdmin(req)) return res.redirect('/admin');
  noStore(res);
  res.sendFile(path.join(VIEWS, 'login.html'));
});

// Регистрация доступна, только пока администратора нет
app.get('/setup', (req, res) => {
  if (!needsSetup()) return res.status(404).sendFile(path.join(PUBLIC, '404.html'));
  noStore(res);
  res.sendFile(path.join(VIEWS, 'setup.html'));
});

// Демо-проект «Кафе в Telegram»: заказы и свой бот. Если он не запустится, сайт работает дальше
try {
  const { createCafe } = require('./demos/cafe/server/index.ts');
  app.use('/api/cafe', createCafe({
    secret: SECRET,
    url: process.env.CAFE_URL || 'https://ninestudio.atas-team.com/demos/cafe/',
    botToken: process.env.CAFE_BOT_TOKEN,
    telegramApi: process.env.TELEGRAM_API_BASE,
  }));
} catch (e) { console.warn('Кафе не запустилось:', e.message); }
// Веб-версия Telegram открывает приложение во фрейме — разрешаем это только ей и только здесь
app.use('/demos/cafe', (req, res, next) => {
  res.removeHeader('X-Frame-Options');
  res.setHeader('Content-Security-Policy', String(res.getHeader('Content-Security-Policy')).replace("frame-ancestors 'none'", 'frame-ancestors https://web.telegram.org'));
  next();
});

// Пока данные владельца не заполнены, этих страниц нет, и ссылки на них скрыты
app.get('/api/legal', (req, res) => { noStore(res); res.json({ ready: Boolean(db.load().legal) }); });
for (const name of legal.PAGES) {
  app.get(`/${name}`, (req, res, next) => {
    const owner = db.load().legal;
    if (!owner) return next();
    noStore(res);
    return res.type('html').send(legal.render(name, owner));
  });
}

app.use(express.static(PUBLIC, { extensions: ['html'], index: 'index.html' }));

app.use('/api', (req, res) => res.status(404).json({ error: 'not_found' }));
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC, '404.html')));

const HOST = process.env.HOST || undefined; // на сервере: 127.0.0.1 — снаружи только через nginx
const server = app.listen(PORT, HOST, () => {
  console.log(`Nine Studio: http://localhost:${PORT}`);
  telegram.start();
  if (needsSetup()) {
    setTimeout(() => {
      if (needsSetup() && setupKey && telegram.securityReady()) telegram.sendSecurity('setupKey', { key: setupKey });
    }, 4000);
  }
});
proxy.upgrades(server, '/api/booking', BOOKING);
