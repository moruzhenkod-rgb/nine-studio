import crypto from 'node:crypto';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LANGS, MENU, cleanLines, defaults, lineKey, total, unitPrice } from '../shared/menu.ts';
import { AUTO, Orders } from './orders.ts';
import { checkInitData, sign, verify } from './session.ts';
import { createCafe } from './index.ts';

const BOT = '123:test-token';
function initData(user: object, bot = BOT, date = Math.floor(Date.now() / 1000)) {
  const q = new URLSearchParams({ user: JSON.stringify(user), auth_date: String(date), query_id: 'x' });
  const text = [...q].map(([k, v]) => `${k}=${v}`).sort().join('\n');
  const key = crypto.createHmac('sha256', 'WebAppData').update(bot).digest();
  q.set('hash', crypto.createHmac('sha256', key).update(text).digest('hex'));
  return q.toString();
}
const latte = { item: 'latte', options: { size: 'l', milk: 'oat', syrup: 'vanilla', shot: true }, qty: 2 };

describe('меню и цена', () => {
  it('у каждой позиции есть оба языка и цена', () => {
    for (const i of MENU) { expect(LANGS.every((l) => i.name[l] && i.note[l])).toBeTruthy(); expect(unitPrice(i, defaults(i))).toBeGreaterThan(0); }
    expect(new Set(MENU.map((i) => i.id)).size).toBe(MENU.length);
  });
  it('добавки складываются', () => expect(total(cleanLines([latte])!)).toBe(2 * (390 + 110 + 50 + 60 + 80)));
  it('лишнее и поддельное не проходит', () => {
    for (const bad of [[], null, 'x', [{ item: 'gold', qty: 1 }], [{ ...latte, qty: 0 }], [{ ...latte, qty: 1.5 }], [{ ...latte, qty: 99 }],
      [{ ...latte, options: { ...latte.options, size: 'constructor' } }], Array(21).fill(latte)]) expect(cleanLines(bad)).toBeNull();
    expect(cleanLines([{ item: 'cheesecake', qty: 1, options: { shot: true, price: -5 } }])![0].options).toEqual({});
  });
  it('разные добавки — разные строки корзины', () => expect(lineKey({ item: 'latte', options: { size: 'm' } })).not.toBe(lineKey({ item: 'latte', options: { size: 'l' } })));
});

describe('вход из Telegram', () => {
  it('принимает настоящую подпись', () => expect(checkInitData(initData({ id: 7 }), BOT)?.id).toBe(7));
  it('отклоняет чужой ключ, подмену, старые данные и пустой ключ', () => {
    expect(checkInitData(initData({ id: 7 }, 'other'), BOT)).toBeNull();
    expect(checkInitData(initData({ id: 7 }).replace('%3A7', '%3A8'), BOT)).toBeNull();
    expect(checkInitData(initData({ id: 7 }, BOT, 1), BOT)).toBeNull();
    expect(checkInitData(initData({ id: 7 }, ''), '')).toBeNull();
  });
  it('ключ посетителя нельзя подделать', () => {
    const t = sign({ id: 'g1' }, 's');
    expect(verify(t, 's')).toEqual({ id: 'g1' });
    expect(verify(t, 'z')).toBeNull();
    expect(verify(Buffer.from('{"id":"t7"}').toString('base64url') + '.' + t.split('.')[1], 's')).toBeNull();
    expect(verify('', 's')).toBeNull();
  });
});

describe('заказы', () => {
  it('без бариста готовится сам, с бариста — по кнопке', () => {
    let now = 1e6;
    const o = new Orders(() => now);
    const make = (manual: boolean) => (o.create('a', { lines: [latte], manual }) as any).order;
    const auto = make(false);
    const hand = make(true);
    now += AUTO.ready;
    expect(o.own('a').find((x) => x.id === auto.id)!.status).toBe('ready');
    expect(o.own('a').find((x) => x.id === hand.id)!.status).toBe('new');
    expect(o.advance('a', hand.id)!.status).toBe('making');
    expect(o.advance('b', hand.id)).toBeNull();
    expect(o.own('b')).toEqual([]);
    now += 3 * 3600e3;
    expect(o.own('a')).toEqual([]);
  });
  it('повторная отправка не создаёт второй заказ, а спам останавливается', () => {
    const o = new Orders();
    const a = o.create('a', { lines: [latte], key: 'k' }) as any;
    const b = o.create('a', { lines: [latte], key: 'k' }) as any;
    expect(b.order.id).toBe(a.order.id);
    expect(b.fresh).toBe(false);
    for (let i = 0; i < 14; i++) o.create('a', { lines: [latte] });
    expect(o.create('a', { lines: [latte] })).toEqual({ error: 'too_many' });
  });
});

describe('сервер и бот', () => {
  const sent: { method: string; body: any }[] = [];
  let polls = 0;
  const tg = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (d) => { raw += d; }).on('end', () => {
      const method = req.url!.split('/').pop()!;
      const body = JSON.parse(raw);
      const reply = (result: unknown) => res.end(JSON.stringify({ ok: true, result }));
      if (method === 'getMe') return reply({ username: 'pauza_test_bot' });
      if (method === 'getUpdates') {
        if (polls++) return void setTimeout(() => reply([]), 300);
        return reply([{ update_id: 5, message: { chat: { id: 7, type: 'private' }, from: { language_code: 'de' }, text: '/start' } }]);
      }
      sent.push({ method, body });
      reply(true);
    });
  });
  let site: http.Server;
  let base = '';
  const post = (p: string, body: unknown, s = '') => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cafe-session': s }, body: JSON.stringify(body) });
  beforeAll(async () => {
    await new Promise<void>((r) => tg.listen(0, '127.0.0.1', r));
    const app = express();
    app.use(express.json());
    app.use('/api', createCafe({ secret: 's', url: 'https://x.test/', botToken: BOT, telegramApi: `http://127.0.0.1:${(tg.address() as AddressInfo).port}` }));
    await new Promise<void>((r) => { site = app.listen(0, '127.0.0.1', r); });
    base = `http://127.0.0.1:${(site.address() as AddressInfo).port}/api`;
  });
  afterAll(() => { site.closeAllConnections(); site.close(); tg.closeAllConnections(); tg.close(); });

  it('заказ из Telegram: сервер считает цену сам, бот присылает чек', async () => {
    const s = await (await post('/session', { initData: initData({ id: 7 }) })).json() as any;
    expect(s.telegram).toBe(true);
    const r = await post('/orders', { lines: [latte], total: 1, lang: 'de', manual: true }, s.token);
    expect(r.status).toBe(201);
    const { order } = await r.json() as any;
    expect(order.total).toBe(1380);
    expect(order.manual).toBe(false);
    expect(order).not.toHaveProperty('owner');
    await expect.poll(() => sent.some((m) => m.method === 'sendMessage' && m.body.text.includes(order.number) && m.body.chat_id === 7)).toBe(true);
    await expect.poll(() => sent.some((m) => m.body.text?.startsWith('☕ Hallo') && m.body.reply_markup.inline_keyboard[0][0].web_app.url === 'https://x.test/')).toBe(true);
    expect((await (await fetch(base + '/info')).json() as any).bot).toBe('pauza_test_bot');
  });
  it('поддельный Telegram становится гостем, без ключа заказать нельзя', async () => {
    expect((await (await post('/session', { initData: initData({ id: 7 }, 'fake') })).json() as any).telegram).toBe(false);
    expect((await post('/orders', { lines: [latte] })).status).toBe(401);
  });
});
