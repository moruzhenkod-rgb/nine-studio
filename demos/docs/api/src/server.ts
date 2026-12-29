import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import { loadModels } from './model.ts';
import { ask, build, type Index } from './search.ts';
import { fromMarkdown, fromText } from './text.ts';

const PORT = Number(process.env.PORT || 3004);
const HOST = process.env.HOST || '127.0.0.1';
const OWN_TTL = 30 * 60_000;
const MAX_TEXT = 40_000;
const LIBRARY = ['leave', 'coffee', 'bikes'];

const models = await loadModels();
const LANGS = ['ru', 'de', 'en'] as const;
const library = {} as Record<(typeof LANGS)[number], Index>;
for (const lang of LANGS) library[lang] = await build(models, LIBRARY.map((id) => fromMarkdown(id, readFileSync(new URL(`../library/${lang}/${id}.md`, import.meta.url), 'utf8'))));

class Refuse extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string) { super(code); this.status = status; this.code = code; }
}

// Модель считает один вопрос за раз, остальные ждут в очереди
let tail: Promise<unknown> = Promise.resolve();
let waiting = 0;
function inLine<T>(job: () => Promise<T>): Promise<T> {
  if (waiting >= 12) throw new Refuse(503, 'BUSY');
  waiting++;
  const run = tail.then(job).finally(() => { waiting--; });
  tail = run.catch(() => {});
  return run;
}

// Документы гостей живут только в памяти и удаляются через полчаса
const own = new Map<string, { index: Index; ip: string; until: number }>();
const hits = new Map<string, number[]>();
function limit(key: string, max: number, span: number) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < span);
  if (list.length >= max) throw new Refuse(429, 'LIMIT');
  hits.set(key, [...list, now]);
}
setInterval(() => {
  const now = Date.now();
  for (const [id, d] of own) if (d.until < now) own.delete(id);
  for (const [k, list] of hits) if (now - list.at(-1)! > 600_000) hits.delete(k);
}, 30_000).unref();

const ipOf = (req: IncomingMessage) => { const c = String(req.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean); return (c.length > 1 ? c.at(-2) : c[0]) ?? req.socket.remoteAddress ?? ''; };
async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  if (!String(req.headers['content-type']).startsWith('application/json')) throw new Refuse(415, 'TYPE');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) { size += c.length; if (size > 200_000) throw new Refuse(413, 'LONG'); chunks.push(c); }
  try { const v = JSON.parse(Buffer.concat(chunks).toString()); if (v && typeof v === 'object') return v; } catch { /* ниже */ }
  throw new Refuse(400, 'JSON');
}
const text = (v: unknown, max: number) => { const s = typeof v === 'string' ? v.trim() : ''; if (!s) throw new Refuse(400, 'EMPTY'); if (s.length > max) throw new Refuse(413, 'LONG'); return s; };
const langOf = (v: unknown) => LANGS.find((l) => l === v) ?? 'ru';

/** «А на второй год?» понятно только вместе с прошлым вопросом */
export const withPrevious = (q: string, prev: unknown) => (typeof prev === 'string' && prev && (/^(а|и|und|aber|and|but|what about|how about)\s/i.test(q) || q.split(/\s+/).length <= 2) ? `${prev.slice(0, 300)} ${q}` : q);

const routes: Record<string, (req: IncomingMessage, url: URL) => Promise<unknown>> = {
  'GET /api/docs/health': async () => ({ ok: true, awake: models.awake(), own: own.size }),
  'GET /api/docs/library': async (_req, url) => { models.warm(); return { docs: library[langOf(url.searchParams.get('lang'))].docs }; },
  'POST /api/docs/ask': async (req) => {
    const b = await body(req);
    const q = text(b.q, 300);
    limit(`ask ${ipOf(req)}`, 20, 60_000);
    let index = library[langOf(b.lang)];
    if (typeof b.doc === 'string') {
      const mine = own.get(b.doc);
      if (!mine || mine.until < Date.now()) throw new Refuse(404, 'GONE');
      mine.until = Date.now() + OWN_TTL;
      index = mine.index;
    }
    const from = performance.now();
    const { state, quotes } = await inLine(() => ask(models, index, withPrevious(q, b.prev)));
    return { state, quotes, ms: Math.round(performance.now() - from) };
  },
  'POST /api/docs/add': async (req) => {
    const b = await body(req);
    const source = text(b.text, MAX_TEXT);
    const ip = ipOf(req);
    limit(`add ${ip}`, 6, 600_000);
    const id = randomUUID();
    const doc = fromText(id, text(b.title, 120), source);
    if (!doc.sections.length) throw new Refuse(400, 'EMPTY');
    const index = await build(models, [doc], inLine);
    for (const [k, d] of own) if (d.ip === ip) own.delete(k);
    if (own.size >= 30) own.delete(own.keys().next().value!);
    own.set(id, { index, ip, until: Date.now() + OWN_TTL });
    return { doc };
  },
  'POST /api/docs/forget': async (req) => { const b = await body(req); own.delete(String(b.id)); return { ok: true }; },
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  const send = (status: number, v: unknown) => { if (!res.headersSent) res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(v)); };
  try {
    const route = routes[`${req.method} ${url.pathname}`];
    if (!route) throw new Refuse(404, 'NOT_FOUND');
    send(200, await route(req, url));
  } catch (e) {
    if (e instanceof Refuse) return send(e.status, { error: e.code });
    console.error(e instanceof Error ? e.message : e); // без текста вопросов и документов
    send(500, { error: 'FAIL' });
  }
});
server.requestTimeout = 20_000;
server.listen(PORT, HOST, () => console.log(`ZITAT: http://${HOST}:${PORT}`));
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => { models.stop(); server.close(); server.closeAllConnections(); process.exit(0); });
