// Передаёт запросы демо-проекта в его отдельный контейнер: обычные и WebSocket.
const http = require('http');

const HOP = ['connection', 'upgrade', 'keep-alive', 'transfer-encoding', 'host', 'content-length'];
function headers(req, extra) {
  const h = { ...req.headers };
  for (const k of HOP) delete h[k];
  const from = req.socket.remoteAddress || '';
  h['x-forwarded-for'] = h['x-forwarded-for'] ? `${h['x-forwarded-for']}, ${from}` : from;
  return Object.assign(h, extra);
}

/** Подключать до разбора JSON: тело запроса идёт дальше как есть */
function forward(target) {
  return (req, res) => {
    const length = req.headers['content-length'];
    const out = http.request(target + req.originalUrl, { method: req.method, headers: headers(req, length ? { 'content-length': length } : {}), timeout: 15000 }, (r) => {
      res.status(r.statusCode);
      for (const k of ['content-type', 'content-length', 'cache-control', 'content-disposition', 'x-accel-buffering', 'allow']) if (r.headers[k]) res.setHeader(k, r.headers[k]);
      r.pipe(res);
    });
    const fail = () => {
      if (res.headersSent) return res.destroy();
      return res.status(502).json({ errors: [{ message: 'OFFLINE', extensions: { code: 'OFFLINE' } }] });
    };
    out.on('timeout', () => out.destroy());
    out.on('error', fail);
    res.on('close', () => out.destroy());
    req.pipe(out);
  };
}

function upgrades(server, prefix, target) {
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    let origin = '';
    try { origin = new URL(req.headers.origin).host; } catch { /* нет или неверный Origin */ }
    if (req.url.split('?')[0] !== prefix || origin !== req.headers.host) return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    const out = http.request(target + prefix, { headers: headers(req, { connection: 'Upgrade', upgrade: 'websocket' }) });
    out.on('upgrade', (r, up, first) => {
      up.on('error', () => socket.destroy());
      socket.on('close', () => up.destroy());
      up.on('close', () => socket.destroy());
      const lines = Object.entries(r.headers).map(([k, v]) => `${k}: ${v}`).join('\r\n');
      socket.write(`HTTP/1.1 101 Switching Protocols\r\n${lines}\r\n\r\n`);
      if (first.length) socket.write(first);
      if (head.length) up.write(head);
      up.pipe(socket).pipe(up);
    });
    out.on('response', () => socket.end('HTTP/1.1 502 Bad Gateway\r\nConnection: close\r\n\r\n'));
    out.on('error', () => socket.destroy());
    return out.end();
  });
}

module.exports = { forward, upgrades };
