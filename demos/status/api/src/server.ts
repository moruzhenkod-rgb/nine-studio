import http from 'node:http';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { Lab, MODES } from './lab.ts';
import type { Mode } from './lab.ts';
import { certificate, probe } from './probe.ts';
import type { Target } from './probe.ts';
import { RANGES, Store } from './store.ts';
import type { Range } from './store.ts';
import { level, Watch } from './watch.ts';

type Options = { file: string; site: string; every?: number; labEvery?: number; targets?: Record<string, Target> };
const PATH = '/api/status/', MAX_LIVE = 200, PER_IP = 6, PER_MINUTE = 60;

const defaults = (site: string): Record<string, Target> => ({
  site: { url: `${site}/`, expect: 'Nine Studio' },
  korpus: { url: `${site}/demos/konfigurator/`, expect: 'KORPUS' },
  pauza: { url: `${site}/api/cafe/info` },
  kante: { url: `${site}/api/booking`, body: '{"query":"{ __typename }"}', expect: 'Query' },
  bilanz: { url: `${site}/api/sales/meta`, expect: 'stores' },
});

export function create({ file, site, every = 30_000, labEvery = 2000, targets = defaults(site) }: Options) {
  const store = new Store(file), ids = Object.keys(targets);
  const watches = new Map(ids.map((id) => { const w = new Watch(store.isDown(id)); w.last = store.recent(id, 5).filter((c) => c.at > Date.now() - 5 * 60_000); return [id, w]; }));
  const live = new Map<ServerResponse, { lab: Lab; ip: string }>(), labs = new Map<string, Lab>(), hits = new Map<string, number>();
  let round = 0, cert: number | null = null, cache = new Map<Range, string>(), timers: NodeJS.Timeout[] = [], running = false;

  const snapshot = () => ({
    now: Date.now(), checked: round, every, cert, since: store.since(), incidents: store.incidents(),
    services: ids.map((id) => { const w = watches.get(id)!, c = w.last.at(-1); return { id, state: w.state, ms: c && !c.error ? c.ms : null }; }),
  });
  const send = (res: ServerResponse, event: string, data: unknown) => { if (res.writableLength < 1e5) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); };

  async function checkAll() {
    if (running) return;
    running = true;
    try {
      await Promise.all(ids.map(async (id) => {
        const c = await probe(targets[id]!), change = watches.get(id)!.add(c);
        store.add(id, c);
        if (change?.type === 'open') store.open(id, change.at, change.error);
        if (change?.type === 'close') store.close(id, change.at);
      }));
      round = Date.now(); cache = new Map();
      const s = snapshot();
      for (const res of live.keys()) send(res, 'state', s);
    } finally { running = false; }
  }

  function history(range: Range) {
    let text = cache.get(range);
    if (!text) {
      const now = Date.now(), { step, n } = RANGES[range];
      const services = Object.fromEntries(ids.map((id) => {
        const bins = store.history(id, range, now), seen = bins.filter((b) => b !== null);
        const total = seen.reduce((s, b) => s + b.total, 0), fails = seen.reduce((s, b) => s + b.fails, 0);
        return [id, { uptime: total ? (total - fails) / total : null, bins: bins.map((b) => b && { ...b, level: level(b) }) }];
      }));
      text = JSON.stringify({ range, step, end: (Math.floor(now / step) + 1) * step, n, services });
      cache.set(range, text);
    }
    return text;
  }

  // Последний адрес в цепочке добавляет сам сайт (это nginx), посетитель — перед ним
  const ipOf = (req: IncomingMessage) => { const c = String(req.headers['x-forwarded-for'] ?? '').split(',').map((x) => x.trim()).filter(Boolean); return (c.length > 1 ? c.at(-2) : c[0]) ?? req.socket.remoteAddress ?? ''; };
  const json = (res: ServerResponse, code: number, body: unknown) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(typeof body === 'string' ? body : JSON.stringify(body)); };

  function stream(req: IncomingMessage, res: ServerResponse) {
    const ip = ipOf(req);
    if (live.size >= MAX_LIVE || [...live.values()].filter((v) => v.ip === ip).length >= PER_IP) return json(res, 429, { error: 'busy' });
    const lab = new Lab();
    labs.set(lab.id, lab); live.set(res, { lab, ip });
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
    send(res, 'state', snapshot()); send(res, 'lab', lab.view());
    res.on('close', () => { live.delete(res); labs.delete(lab.id); });
  }

  async function control(req: IncomingMessage, res: ServerResponse) {
    const ip = ipOf(req), n = (hits.get(ip) ?? 0) + 1;
    hits.set(ip, n);
    if (n > PER_MINUTE) return json(res, 429, { error: 'slow' });
    let text = '';
    for await (const part of req) { text += part; if (text.length > 500) return json(res, 413, { error: 'big' }); }
    let body: { room?: unknown; mode?: unknown } | null = null;
    try { body = JSON.parse(text); } catch { /* ответим 400 */ }
    const lab = labs.get(String(body?.room));
    if (!MODES.includes(body?.mode as Mode)) return json(res, 400, { error: 'mode' });
    if (!lab) return json(res, 404, { error: 'room' });
    lab.mode = body!.mode as Mode;
    return json(res, 200, { mode: lab.mode });
  }

  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x'), name = url.pathname.startsWith(PATH) ? url.pathname.slice(PATH.length) : '';
    if (req.method === 'POST' && name === 'lab') return void control(req, res).catch(() => res.destroy());
    if (req.method !== 'GET') return json(res, 405, { error: 'method' });
    if (name === 'live') return stream(req, res);
    if (name === 'health') return json(res, 200, { ok: true });
    if (name === 'history') { const r = url.searchParams.get('range') ?? ''; return Object.hasOwn(RANGES, r) ? json(res, 200, history(r as Range)) : json(res, 400, { error: 'range' }); }
    return json(res, 404, { error: 'not_found' });
  });
  // Учебные сервисы слушают отдельный порт внутри контейнера
  const inner = http.createServer((req, res) => { const lab = labs.get((req.url ?? '').replace('/target/', '')); if (lab) void lab.serve(res); else res.writeHead(404).end(); });

  return {
    server, store, checkAll,
    async start(port: number, host?: string) {
      await new Promise<void>((ok) => { inner.listen(0, '127.0.0.1', ok); });
      const base = `http://127.0.0.1:${(inner.address() as AddressInfo).port}`;
      await new Promise<void>((ok) => { server.listen(port, host, ok); });
      const readCert = async () => { if (site.startsWith('https:')) cert = await certificate(new URL(site).hostname) ?? cert; };
      void readCert(); void checkAll(); store.clean(Date.now());
      timers = [
        setInterval(() => void checkAll(), every),
        setInterval(() => { for (const [res, { lab }] of live) void lab.tick(base).then(() => { if (live.has(res)) send(res, 'lab', lab.view()); }); }, labEvery),
        setInterval(() => hits.clear(), 60_000),
        setInterval(() => { store.clean(Date.now()); void readCert(); }, 6 * 3600_000),
      ];
      return (server.address() as AddressInfo).port;
    },
    async stop() {
      timers.forEach(clearInterval);
      for (const res of live.keys()) res.destroy();
      await Promise.all([server, inner].map((s) => new Promise((ok) => { s.close(ok); s.closeAllConnections(); })));
      store.db.close();
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const app = create({ file: process.env.DB_FILE ?? 'puls.db', site: process.env.SITE_URL ?? 'https://ninestudio.atas-team.com' });
  const port = await app.start(Number(process.env.PORT ?? 3003), process.env.HOST);
  console.log(`PULS: проверки идут, порт ${port}`);
  for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, () => void app.stop().then(() => process.exit(0)));
}
