// Сообщает серверу, что страницу открыли, что на главной смотрели и нажимали и сколько были в демо.
// Без cookie, без данных о человеке и без введённого текста: см. lib/visits.js
(() => {
  // Браузер, в котором открывали админку, не считается
  try { if (localStorage.getItem('ninestudio.mine')) return; } catch { /* приватный режим */ }
  const send = (body) => fetch('/api/visit', {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }).catch(() => {});
  const query = new URLSearchParams(location.search);
  const opened = () => send({ page: location.pathname, ref: document.referrer.slice(0, 500), from: query.get('from') || query.get('utm_source') || '' });
  // Вкладка, открытая в фоне, считается, когда на неё посмотрят
  if (document.visibilityState === 'visible') opened();
  else document.addEventListener('visibilitychange', opened, { once: true });
  document.addEventListener('project-look', (e) => send({ project: e.detail }));

  /* ---------- Подробности: блоки главной, в демо только время ---------- */
  const blocks = [...document.querySelectorAll('[data-track]')];
  // Кто попросил браузер не следить, того считаем только как посещение
  if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  const PLACE = blocks.length ? 'block' : 'demo';
  const DEMO = location.pathname; // сразу: демо может менять адрес само
  const TICK = 500;
  const STAY = 1000; // меньше секунды — просто пролистали
  const IDLE = 60_000; // минуту ничего не трогали — скорее всего, отошли
  const gallery = document.getElementById('gallery');
  const dialog = document.getElementById('reviewDialog');
  let queue = [];
  let block = null; // { what, ms, counted } — где гость сейчас
  const cards = new Map(); // id проекта → { ms, counted }
  let last = performance.now();
  let active = last;
  let sent = last;

  // Линия, на которую смотрят: середина экрана, а в самом низу страницы она опускается к последнему блоку
  function eyeLine() {
    const h = window.innerHeight;
    const left = document.documentElement.scrollHeight - h - window.scrollY;
    const line = left < h / 2 ? h - Math.max(0, left) : h / 2;
    const end = blocks[blocks.length - 1].getBoundingClientRect().bottom;
    return end > 0 ? Math.min(line, end - 1) : line;
  }
  function current() {
    if (!blocks.length) return { what: DEMO, projects: [] };
    if (gallery.open) return { what: 'gallery', projects: [gallery.dataset.project] };
    if (dialog.open) return { what: 'form', projects: [] };
    const y = eyeLine();
    const on = (node) => { const r = node.getBoundingClientRect(); return r.top <= y && r.bottom > y; };
    // Блок сбоку от другого (технологии на широком экране) отдельно не считается: видны сразу оба
    const beside = (node) => node.offsetWidth < node.parentElement.clientWidth * 0.7;
    return {
      what: blocks.filter((b) => on(b) && !beside(b)).pop()?.dataset.track, // вложенный блок идёт в списке позже внешнего
      projects: [...document.querySelectorAll('[data-project]')].filter((c) => c !== gallery && on(c)).map((c) => c.dataset.project),
    };
  }

  /** Накопленное время — в очередь. force: и меньше секунды, если в блоке нажали */
  function keep(item, kind, what, force) {
    if (!item || item.ms < 1 || !(force || item.counted || item.ms >= STAY)) return;
    queue.push({ kind, what, ms: Math.round(item.ms) });
    item.ms = 0;
    item.counted = true;
  }
  function flush() {
    keep(block, PLACE, block?.what);
    cards.forEach((c, id) => keep(c, 'project', id));
    sent = performance.now();
    while (queue.length) send({ steps: queue.splice(0, 50) });
  }
  function tick() {
    const now = performance.now();
    const passed = Math.min(now - last, TICK * 2);
    last = now;
    if (document.visibilityState !== 'visible' || now - active > IDLE) return;
    const { what, projects } = current();
    if (what !== block?.what) {
      keep(block, PLACE, block?.what);
      block = what ? { what, ms: 0, counted: false } : null;
    }
    if (block) block.ms += passed;
    // Время карточки считается подряд: мелькнувшая несколько раз за просмотр не засчитается
    cards.forEach((c, id) => { if (!projects.includes(id)) { keep(c, 'project', id); cards.delete(id); } });
    projects.forEach((id) => {
      if (!cards.has(id)) cards.set(id, { ms: 0, counted: false });
      cards.get(id).ms += passed;
    });
    // Новое отправляется быстро: телефон может закрыть страницу без предупреждения
    const fresh = queue.length || (block && !block.counted && block.ms >= STAY);
    if (now - sent > (fresh ? 3000 : 10_000)) flush();
  }
  function clicked(what) {
    active = performance.now();
    tick();
    keep(block, 'block', block?.what, true);
    queue.push({ kind: 'click', what });
  }

  setInterval(tick, TICK);
  ['scroll', 'pointermove', 'pointerdown', 'keydown', 'touchmove'].forEach((ev) => window.addEventListener(ev, () => { active = performance.now(); }, { passive: true, capture: true }));
  // capture: раньше обработчиков страницы, пока нажатая кнопка ещё на месте
  if (blocks.length) document.addEventListener('click', (e) => {
    const node = e.target.closest('[data-click]');
    if (node) return clicked(node.dataset.click);
    if (e.target.closest('dialog, a, button, input, textarea')) return undefined;
    const card = e.target.closest('[data-project]');
    if (card) return clicked(`card:${card.dataset.project}`);
    const place = e.target.closest('[data-track]');
    return place && clicked(`miss:${place.dataset.track}`);
  }, true);
  document.addEventListener('project-slide', (e) => clicked(`slide:${e.detail}`));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else active = performance.now(); });
  window.addEventListener('pagehide', flush);
})();
