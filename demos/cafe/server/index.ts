import express, { type Router } from 'express';
import { AUTO, Orders } from './orders.ts';
import { checkInitData, guest, sign, verify, type Session } from './session.ts';
import { Bot } from './bot.ts';
import { LANGS } from '../shared/menu.ts';

interface Setup { secret: string; url: string; botToken?: string; telegramApi?: string }

/** Не больше limit действий с одного адреса за окно времени */
function limiter(limit: number, windowMs: number) {
  const hits = new Map<string, { n: number; until: number }>();
  return (ip: string) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
    const h = hits.get(ip);
    if (!h || h.until < now) { hits.set(ip, { n: 1, until: now + windowMs }); return true; }
    return ++h.n <= limit;
  };
}

export function createCafe({ secret, url, botToken = '', telegramApi }: Setup): Router {
  const r = express.Router();
  const orders = new Orders();
  const bot = botToken ? new Bot(botToken, url, telegramApi) : null;
  bot?.start();
  const mayStart = limiter(60, 3600e3);
  const mayOrder = limiter(40, 3600e3);
  const who = (req: express.Request): Session | null => verify(req.get('x-cafe-session'), secret);

  r.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  r.get('/info', (_req, res) => { res.json({ bot: bot?.username || null }); });

  r.post('/session', (req, res) => {
    if (!mayStart(req.ip ?? '')) { res.status(429).json({ error: 'slow_down' }); return; }
    const init = req.body?.initData;
    const user = typeof init === 'string' && init ? checkInitData(init, botToken) : null;
    res.json({ token: sign(user ? { id: `t${user.id}`, tg: user.id } : guest(), secret), telegram: Boolean(user) });
  });

  r.get('/orders', (req, res) => {
    const s = who(req);
    if (!s) { res.status(401).json({ error: 'no_session' }); return; }
    res.json({ orders: orders.own(s.id) });
  });
  r.post('/orders', (req, res) => {
    const s = who(req);
    if (!s) { res.status(401).json({ error: 'no_session' }); return; }
    if (!mayOrder(req.ip ?? '')) { res.status(429).json({ error: 'too_many' }); return; }
    const made = orders.create(s.id, s.tg ? { ...req.body, manual: false } : req.body);
    if ('error' in made) { res.status(made.error === 'too_many' ? 429 : 400).json(made); return; }
    if (made.fresh && s.tg && bot) void bot.notify(s.tg, made.order, LANGS.find((l) => l === req.body.lang) ?? 'en', AUTO.ready);
    res.status(made.fresh ? 201 : 200).json({ order: made.order });
  });
  r.post('/orders/:id/advance', (req, res) => {
    const s = who(req);
    const order = s && orders.advance(s.id, req.params.id);
    if (!order) { res.status(404).json({ error: 'not_found' }); return; }
    res.json({ order });
  });
  return r;
}
