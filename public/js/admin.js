// Панель администратора Nine Studio — «командный центр»
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const lang = () => document.documentElement.lang || 'ru';
  const locale = () => (lang() === 'de' ? 'de-DE' : 'ru-RU');

  const VIEWS = ['overview', 'tasks', 'ideas', 'reviews', 'projects', 'telegram', 'users', 'settings', 'visits'];
  // Собственные визиты владельца счётчик не считает (public/js/visit.js)
  try { localStorage.setItem('ninestudio.mine', '1'); } catch { /* приватный режим */ }

  const state = {
    visits: null, visitDays: 30,
    tasks: [], ideas: [], users: [], projects: [], reviews: [], telegram: null, editingIdeaId: null,
    editingId: null, editingProjectId: null, reviewTab: 'pending', taskFilter: 'open', selTask: null,
    closedGroups: new Set(['done']), me: '',
  };

  /* ---------- Запросы к серверу ---------- */
  async function api(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    if (res.status === 401) {
      location.href = '/login';
      throw new Error('unauthorized');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'error'), { code: data.error });
    return data;
  }

  /* ---------- Мелкие помощники ---------- */
  function toast(key, type = 'ok') {
    const node = document.createElement('div');
    node.className = `toast${type === 'error' ? ' toast--error' : ''}`;
    node.textContent = t(key);
    $('#toasts').append(node);
    setTimeout(() => node.remove(), 3200);
  }

  const DAY = 86400000;
  const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const dayDiff = (iso) => Math.round((startOfDay(new Date(iso)) - startOfDay()) / DAY);
  const isLate = (task) => task.status === 'open' && task.due && Date.parse(task.due) < Date.now();
  const isOpen = (task) => task.status === 'open';

  function formatDue(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleString(locale(), {
      day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }),
      hour: '2-digit', minute: '2-digit',
    });
  }

  // «сегодня, 15:00», «завтра, 09:30», «пт, 10:00», «25 дек.»
  function humanDue(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const time = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
    const diff = dayDiff(iso);
    if (diff === 0) return `${t('adm.due.today')}, ${time}`;
    if (diff === 1) return `${t('adm.due.tomorrow')}, ${time}`;
    if (diff === -1) return `${t('adm.due.yesterday')}, ${time}`;
    if (diff > 1 && diff < 7) return `${d.toLocaleDateString(locale(), { weekday: 'short' })}, ${time}`;
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
  }

  // Значение для <input type="datetime-local"> в местном времени
  function toLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.includes('-')) node.setAttribute(k, v);
      else node[k] = v;
    });
    node.append(...children.filter(Boolean));
    return node;
  }

  const ICONS = {
    edit: '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 00-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3"/></svg>',
    image: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
    tg: '<svg viewBox="0 0 24 24"><path d="M21 5L3.5 11.8c-.8.3-.8 1.3 0 1.6l4.3 1.4 1.7 5.1c.2.7 1 .8 1.5.3l2.4-2.3 4.5 3.3c.6.5 1.5.1 1.7-.7L22.3 6.3C22.6 5.3 21.9 4.6 21 5z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    bulb: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9c.6.4 1 1.1 1 1.9V16h5v-.2c0-.8.4-1.5 1-1.9A6 6 0 0012 3z"/></svg>',
    go: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    task: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/></svg>',
    folder: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M3.5 9.5h17"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/></svg>',
    out: '<svg viewBox="0 0 24 24"><path d="M15 4h3a2 2 0 012 2v12a2 2 0 01-2 2h-3M10 17l-5-5 5-5M5 12h11"/></svg>',
    site: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 01-2 2H6a2 2 0 01-2-2V8a2 2 0 012-2h4"/></svg>',
    cal: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>',
    flag: '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
  };
  const iconBtn = (icon, labelKey, extra = '') => {
    const b = el('button', { type: 'button', class: `icon-btn ${extra}`, innerHTML: ICONS[icon] });
    b.setAttribute('aria-label', t(labelKey));
    b.title = t(labelKey);
    return b;
  };
  const isTyping = (e) => e.target.closest('input, textarea, select, [contenteditable="true"]');
  const anyDialogOpen = () => $$('dialog[open]').length > 0;

  /* ---------- Навигация между разделами ---------- */
  function currentView() {
    const v = location.hash.slice(1);
    return VIEWS.includes(v) ? v : 'overview';
  }

  function viewSub(view) {
    const open = state.tasks.filter(isOpen).length;
    const pending = state.reviews.filter((r) => r.status === 'pending').length;
    switch (view) {
      case 'tasks': return t('adm.sub.tasks').replace('{n}', open);
      case 'ideas': return t('adm.sub.ideas').replace('{n}', state.ideas.length);
      case 'reviews': return t('adm.sub.reviews').replace('{n}', pending);
      case 'projects': return t('adm.sub.projects').replace('{n}', state.projects.length);
      case 'users': return t('adm.sub.users').replace('{n}', state.users.length);
      case 'telegram': return state.telegram?.botUsername ? `@${state.telegram.botUsername}` : '';
      default: return '';
    }
  }

  function renderBar() {
    const view = currentView();
    $('#viewTitle').textContent = t(`adm.nav.${view}`);
    $('#viewSub').textContent = viewSub(view);
  }

  function showView() {
    const view = currentView();
    $$('.view').forEach((s) => { s.hidden = s.dataset.view !== view; });
    $$('[data-view-link]').forEach((a) => {
      const active = a.dataset.viewLink === view;
      a.classList.toggle('is-active', active);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    state.selTask = null;
    renderBar();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', showView);
  const go = (view) => { if (currentView() === view) showView(); else location.hash = view; };

  // Плитки на обзоре открывают задачи с нужным фильтром
  $$('[data-filter-link]').forEach((a) => a.addEventListener('click', () => { state.taskFilter = a.dataset.filterLink; renderTasks(); }));

  /* ---------- Строка задачи ---------- */
  function dueChip(task) {
    if (!task.due) return null;
    const late = isLate(task);
    const today = !late && task.status === 'open' && dayDiff(task.due) === 0;
    return el('span', { class: `due${late ? ' is-late' : today ? ' is-today' : ''}`, text: humanDue(task.due), title: formatDue(task.due) });
  }

  function taskRow(task, { compact = false } = {}) {
    const check = el('input', { type: 'checkbox', class: 'trow__check', checked: task.status === 'done' });
    check.setAttribute('aria-label', t('adm.task.markDone'));
    check.addEventListener('change', () => toggleDone(task, check.checked));

    const main = el('div', { class: 'trow__main' },
      el('span', { class: 'trow__title', text: task.title }),
      !compact && task.description ? el('span', { class: 'trow__desc', text: task.description.split('\n')[0] }) : null);
    main.addEventListener('click', () => openTaskDialog(task));

    const meta = el('div', { class: 'trow__meta' },
      task.source === 'telegram' ? el('span', { class: 'trow__src', innerHTML: ICONS.tg, title: 'Telegram' }) : null,
      dueChip(task));

    const row = el('li', { class: `trow${task.status === 'done' ? ' is-done' : ''}${state.selTask === task.id ? ' is-sel' : ''}`, 'data-id': task.id, 'data-prio': task.priority }, check, main, meta);
    if (!compact) {
      const edit = iconBtn('edit', 'adm.edit');
      edit.addEventListener('click', () => openTaskDialog(task));
      const del = iconBtn('trash', 'adm.delete', 'icon-btn--danger');
      del.addEventListener('click', () => deleteTask(task));
      row.append(el('div', { class: 'trow__actions' }, edit, del));
    }
    return row;
  }

  /* ---------- Обзор ---------- */
  function setNum(id, n) {
    const b = $(id);
    b.textContent = n;
    b.classList.toggle('is-zero', n === 0);
  }

  function renderOverview() {
    const tasks = state.tasks;
    const open = tasks.filter(isOpen);
    const endToday = startOfDay().getTime() + DAY;
    const focus = open.filter((x) => x.due && Date.parse(x.due) < endToday)
      .sort((a, b) => Date.parse(a.due) - Date.parse(b.due));
    const doneWeek = tasks.filter((x) => x.status === 'done' && Date.parse(x.updatedAt || x.createdAt) > Date.now() - 7 * DAY);
    const pending = state.reviews.filter((r) => r.status === 'pending');

    setNum('#kOpen', open.length);
    setNum('#kToday', open.filter((x) => x.due && dayDiff(x.due) === 0).length);
    setNum('#kOverdue', open.filter(isLate).length);
    setNum('#kDoneWeek', doneWeek.length);
    setNum('#kIdeas', state.ideas.length);
    setNum('#kReviews', pending.length);

    const count = $('#navTaskCount');
    count.textContent = open.length;
    count.hidden = open.length === 0;

    // Приветствие
    const h = new Date().getHours();
    const part = h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'day' : 'evening';
    const name = (state.telegram?.adminName || '').split(' ')[0] || state.me;
    $('#greet').textContent = `${t(`adm.greet.${part}`)}${name ? `, ${name}` : ''}`;
    $('#todayDate').textContent = new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });

    // Фокус: просроченное и сегодняшнее
    const focusList = $('#focusList');
    focusList.replaceChildren(...(focus.length
      ? focus.slice(0, 9).map((x) => taskRow(x))
      : [el('li', { class: 'tlist__empty', text: t(open.length ? 'adm.focus.empty' : 'adm.upcoming.empty') })]));

    // Неделя
    const days = Array.from({ length: 7 }, (_, i) => startOfDay(new Date(Date.now() + i * DAY)));
    const perDay = days.map((d) => open.filter((x) => x.due && startOfDay(new Date(x.due)).getTime() === d.getTime()).length);
    const max = Math.max(1, ...perDay);
    $('#weekStrip').replaceChildren(...days.map((d, i) => el('div', { class: `week__day${i === 0 ? ' is-today' : ''}`, title: d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }) },
      el('span', { text: d.toLocaleDateString(locale(), { weekday: 'short' }) }),
      el('span', { class: 'week__bar' }, el('i', { style: `height:${(perDay[i] / max) * 100}%` })),
      el('b', { text: String(perDay[i]) }))));
    const soon = open.filter((x) => x.due && Date.parse(x.due) >= endToday && Date.parse(x.due) < endToday + 6 * DAY)
      .sort((a, b) => Date.parse(a.due) - Date.parse(b.due)).slice(0, 4);
    $('#soonList').replaceChildren(...soon.map((x) => taskRow(x, { compact: true })));

    // Свежие идеи
    const ideas = state.ideas.slice(0, 4);
    $('#recentIdeas').replaceChildren(...(ideas.length ? ideas.map((x) => {
      const li = el('li', {}, el('span', { class: 'feed__text', text: x.text }), el('span', { class: 'feed__meta', text: humanDue(x.createdAt) || '' }));
      li.style.cursor = 'pointer';
      li.addEventListener('click', () => go('ideas'));
      return li;
    }) : [el('li', { class: 'feed__empty', text: t('adm.ideas.emptyTitle') })]));

    // Отзывы на проверке
    const reviews = pending.slice(0, 3);
    $('#recentReviews').replaceChildren(...(reviews.length ? reviews.map((r) => {
      const li = el('li', {},
        el('span', { class: 'feed__meta' }, el('b', { text: r.name, style: 'color:var(--text);font-weight:600' }), ' ', el('span', { class: 'stars', text: '★'.repeat(r.rating) })),
        el('span', { class: 'feed__text', text: r.text }));
      li.style.cursor = 'pointer';
      li.addEventListener('click', () => { state.reviewTab = 'pending'; go('reviews'); });
      return li;
    }) : [el('li', { class: 'feed__empty', text: t('adm.reviews.none') })]));

    renderTelegramStatus();
    renderBar();
  }

  function renderTelegramStatus() {
    const tg = state.telegram || {};
    const on = Boolean(tg.running && tg.linked);
    $('#navTgDot').classList.toggle('is-on', on);
    const title = on ? 'adm.tg.connected' : tg.hasToken ? (tg.error ? 'adm.tg.state.error' : 'adm.tg.state.notLinked') : 'adm.tg.notConnected';
    const hint = on ? `@${tg.botUsername} → ${tg.adminName}` : tg.hasToken ? `@${tg.botUsername}` : t('adm.tg.overviewHint');
    $('#tgOverview').replaceChildren(
      el('span', { class: 'tg-status__icon', innerHTML: ICONS.tg }),
      el('span', { class: 'tg-status__text' }, el('b', { text: t(title) }), el('small', { text: hint })),
      el('a', { href: '#telegram', class: 'btn btn--ghost btn--sm', text: t(on ? 'adm.tg.manage' : 'adm.tg.connect') }),
    );
  }

  /* ---------- Посещения ---------- */
  const SOURCES = { threads: 'Threads', instagram: 'Instagram', facebook: 'Facebook', telegram: 'Telegram', google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', linkedin: 'LinkedIn', x: 'X', github: 'GitHub', youtube: 'YouTube' };
  const fillText = (key, values) => t(key).replace(/\{(\w)\}/g, (_, k) => values[k] ?? '');
  const dayText = (day, options = { day: 'numeric', month: 'long' }) => new Date(`${day}T12:00:00`).toLocaleDateString(locale(), options);
  const count = (n) => n.toLocaleString(locale());
  let visitAt = null;

  async function loadVisits() {
    const days = state.visitDays;
    try {
      const data = await api(`/api/admin/visits?days=${days}`);
      if (days !== state.visitDays) return;
      state.visits = data;
      renderVisits();
    } catch (err) {
      if (err.message === 'unauthorized') return;
      const box = $('#visitError');
      box.dataset.key = err.code === 'visits_off' ? 'adm.visits.off' : 'adm.error.load';
      box.textContent = t(box.dataset.key);
      box.hidden = false;
    }
  }

  function vlist(box, rows, name, empty = 'adm.visits.none') {
    const max = Math.max(1, ...rows.map((r) => r.visitors));
    box.replaceChildren(...(rows.length ? rows.slice(0, 12).map((r) => {
      const bar = el('i');
      bar.style.width = `${(r.visitors / max) * 100}%`;
      return el('li', {}, el('span', { text: name(r.id) }), el('b', { text: r.times > r.visitors ? fillText('adm.det.times', { n: count(r.visitors), t: count(r.times) }) : count(r.visitors) }), el('span', { class: 'vlist__bar', 'aria-hidden': 'true' }, bar));
    }) : [el('li', { class: 'feed__empty', text: t(empty) })]));
  }

  const pointName = (v, p) => (v.days === 1 ? `${String(p.id).padStart(2, '0')}:00` : dayText(p.id));
  function readVisit() {
    const v = state.visits;
    const p = visitAt === null ? null : v.series[visitAt];
    $('#visitRead').textContent = p ? fillText('adm.visits.point', { t: pointName(v, p), n: count(p.visitors), v: count(p.views) })
      : fillText('adm.visits.sum', { n: count(v.period.visitors), p: count(v.phones) });
    $$('#visitChart span').forEach((s, i) => s.classList.toggle('is-on', i === visitAt));
  }

  const sourceName = (id) => (id === 'direct' ? t('adm.visits.direct') : SOURCES[id] || id);
  const projectName = (id) => state.projects.find((p) => p.id === id)?.title || t('adm.visits.deleted');
  const pageName = (id) => (id === '/' ? t('adm.visits.home') : id.startsWith('p:') ? projectName(id.slice(2)) : id);
  const blockName = (id) => t(`adm.block.${id}`);
  function lasted(ms) {
    const s = Math.max(1, Math.round(ms / 1000));
    if (s < 60) return fillText('adm.det.sec', { s });
    return fillText(s % 60 ? 'adm.det.minSec' : 'adm.det.min', { m: Math.floor(s / 60), s: s % 60 });
  }
  /** Что нажали: 'nav:about' → «Меню: Обо мне» */
  function clickName(id) {
    const at = id.indexOf(':');
    const [kind, what] = at < 0 ? [id, ''] : [id.slice(0, at), id.slice(at + 1)];
    if (['hero', 'reviews', 'form', 'legal'].includes(kind)) return t(`adm.click.${kind}.${what}`);
    const x = kind === 'nav' ? t({ top: 'nav.home' }[what] || `nav.${what}`) : kind === 'lang' ? what.toUpperCase()
      : kind === 'filter' ? t(what === 'all' ? 'projects.all' : `area.${what}`) : kind === 'miss' ? blockName(what) : what && projectName(what);
    return fillText(`adm.click.${kind}`, { x });
  }

  /** Таблица: первая колонка — название с полосой, остальные — числа */
  function vtable(box, heads, rows, empty) {
    if (!rows.length) return box.replaceChildren(el('p', { class: 'feed__empty', text: t(empty) }));
    const scroll = box.scrollLeft;
    box.replaceChildren(el('table', {},
      el('thead', {}, el('tr', {}, ...heads.map((k) => el('th', { scope: 'col', text: t(k) })))),
      el('tbody', {}, ...rows.map(({ name, share, cells }) => {
        const bar = el('i');
        bar.style.width = `${share * 100}%`;
        return el('tr', { class: share ? '' : 'is-zero' }, el('th', { scope: 'row' }, el('span', { text: name }), el('span', { class: 'vlist__bar', 'aria-hidden': 'true' }, share ? bar : null)), ...cells.map((c) => el('td', { text: c })));
      }))));
    box.scrollLeft = scroll;
    return undefined;
  }

  const langName = (id) => { try { return new Intl.DisplayNames([locale()], { type: 'language' }).of(id); } catch { return id; } };
  const orOther = (id, name = (x) => x) => (!id || id === 'other' ? t('adm.det.other') : name(id));

  /** Выводы словами. Каждая фраза появляется, только если для неё есть данные */
  function talk(v, d) {
    const say = (key, values) => fillText(`adm.talk.${key}`, values);
    const lines = [];
    const page = d.blocks.filter((b) => !['gallery', 'form'].includes(b.id));
    const longest = page.filter((b) => b.visitors).sort((x, y) => y.ms - x.ms)[0];
    if (longest) lines.push(say('longest', { x: blockName(longest.id), t: lasted(longest.ms) }));
    const exit = [...page].sort((x, y) => y.left - x.left)[0];
    if (exit.left > 1) lines.push(say('exit', { x: blockName(exit.id), n: count(exit.left), g: count(d.guests) }));
    const top = d.projects[0];
    if (top && (top.opened || top.shots)) lines.push(say('top', { x: projectName(top.id), n: count(top.opened), s: count(top.shots) }));
    else if (top) lines.push(say('noOpen', { x: projectName([...d.projects].sort((x, y) => y.ms - x.ms)[0].id) }));
    if (d.cardMiss) lines.push(say('miss', { n: count(d.cardMiss) }));
    if (d.formOpened) lines.push(say('form', { n: count(d.formOpened), s: count(d.formSent) }));
    const peak = [...v.hours].sort((x, y) => y.visitors - x.visitors)[0];
    if (v.period.visitors >= 5 && peak.visitors > 1) lines.push(say('hour', { a: String(peak.id).padStart(2, '0'), b: String((peak.id + 1) % 24).padStart(2, '0') }));
    if (d.guests < 10) lines.push(say('few', { n: count(d.guests) }));
    return lines;
  }

  function renderDetails(v) {
    const d = v.details;
    const num = (n) => (n ? count(n) : '–');
    const time = (ms) => (ms ? lasted(ms) : '–');
    const ofAll = (n) => fillText('adm.det.of', { n: count(n), g: count(d.guests) });

    $('#detKpis').hidden = !d.guests;
    $('#detTalk').hidden = !d.guests;
    if (d.guests) {
      const tile = (key, value, small) => el('div', { class: 'kpi' }, el('span', { text: t(`adm.det.k.${key}`) }), el('b', { text: value }), el('small', { text: t(`adm.det.k.${small}`) }));
      $('#detKpis').replaceChildren(tile('time', lasted(d.ms), 'timeSmall'), tile('projects', ofAll(d.projectsSeen), 'projectsSmall'), tile('looked', ofAll(d.looked), 'lookedSmall'), tile('quick', ofAll(d.quick), 'quickSmall'));
      $('#detSum').textContent = fillText('adm.det.sum', { n: count(d.guests), v: count(v.period.visitors), d: dayText(d.since) });
      $('#detTalkList').replaceChildren(...talk(v, d).map((text) => el('li', { text })));
    }

    // Карта страницы: ширина — сколько гостей дошло, высота и яркость — сколько смотрели
    const longest = Math.max(1, ...d.blocks.map((b) => b.ms));
    $('#detBlocks').replaceChildren(...(d.guests ? d.blocks.map((b) => {
      const fill = el('i', { 'aria-hidden': 'true' });
      fill.style.width = `${(b.visitors / d.guests) * 100}%`;
      fill.style.opacity = String(0.1 + 0.28 * (b.ms / longest));
      const row = el('li', { class: `${['gallery', 'form'].includes(b.id) ? 'is-window' : ''}${b.visitors ? '' : ' is-zero'}` }, fill,
        el('b', { text: blockName(b.id) }),
        el('span', { text: b.visitors ? `${ofAll(b.visitors)} · ${Math.round((b.visitors / d.guests) * 100)}%` : t('adm.det.nobody') }),
        b.visitors ? el('strong', { text: lasted(b.ms) }) : null,
        b.left ? el('small', { text: fillText('adm.det.leftHere', { n: count(b.left) }) }) : null);
      row.style.minHeight = `${44 + Math.round(44 * (b.ms / longest))}px`;
      return row;
    }) : [el('li', { class: 'feed__empty', text: t('adm.det.none') })]));

    vtable($('#detProjects'), ['adm.det.project', 'adm.det.saw', 'adm.det.time', 'adm.det.shots', 'adm.det.opened', 'adm.det.inDemo'], d.projects.map((p) => ({
      name: projectName(p.id), share: d.guests ? p.visitors / d.guests : 0, cells: [num(p.visitors), time(p.ms), num(p.shots), num(p.opened), time(p.demo)],
    })), 'adm.det.none');
    vtable($('#detSources'), ['adm.det.source', 'adm.det.guests', 'adm.det.time', 'adm.det.toProjects', 'adm.det.interested'], d.sources.map((s) => ({
      name: sourceName(s.id), share: s.visitors / d.guests, cells: [count(s.visitors), lasted(s.ms), num(s.projects), num(s.looked)],
    })), 'adm.det.none');
    vlist($('#detClicks'), d.clicks, clickName, 'adm.det.noClicks');

    const most = Math.max(1, ...v.hours.map((h) => h.visitors));
    const hourText = (h) => fillText('adm.det.hour', { h: String(h.id).padStart(2, '0'), n: count(h.visitors) });
    $('#detHours').setAttribute('aria-label', v.hours.filter((h) => h.visitors).map(hourText).join(', ') || t('adm.visits.none'));
    $('#detHours').replaceChildren(...v.hours.map((h) => {
      const bar = el('i', { class: h.visitors ? '' : 'is-zero' });
      if (h.visitors) bar.style.height = `${(h.visitors / most) * 100}%`;
      return el('span', { title: hourText(h) }, h.visitors ? el('b', { text: count(h.visitors) }) : null, bar);
    }));
    const groups = [['system', v.systems], ['browser', v.browsers], ['lang', v.langs, langName]].filter(([, rows]) => rows.length);
    $('#detDevices').replaceChildren(...(groups.length ? groups.map(([key, rows, name]) => el('div', {}, el('h4', { text: t(`adm.det.${key}`) }),
      el('p', {}, ...rows.map((r) => el('span', { class: 'vchip' }, orOther(r.id, name), el('b', { text: count(r.visitors) })))))) : [el('p', { class: 'feed__empty', text: t('adm.det.none') })]));

    // Раскрытые гости остаются раскрытыми, когда приходят новые данные
    const box = $('#detPaths');
    const open = new Set($$('details[open]', box).map((x) => x.dataset.at));
    const stepName = (s) => (s.kind === 'block' ? blockName(s.what) : s.kind === 'demo' ? fillText('adm.det.demo', { x: projectName(s.what) }) : s.kind === 'page' ? fillText('adm.det.page', { x: pageName(s.what) }) : clickName(s.what));
    box.replaceChildren(...(d.paths.length ? d.paths.map((g) => {
      const stays = g.steps.filter((s) => s.ms);
      const tags = [g.online && 'online', g.opened && 'opened', g.shots && 'shots', g.quick && !g.online && 'quick'].filter(Boolean);
      const row = el('details', { 'data-at': String(g.at) },
        el('summary', {},
          el('b', { text: new Date(g.at).toLocaleString(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }),
          el('span', { text: [sourceName(g.source), g.system ? orOther(g.system) : t(g.phone ? 'adm.det.phone' : 'adm.det.pc'), g.browser && g.browser !== sourceName(g.source) && orOther(g.browser), g.lang && orOther(g.lang, langName)].filter(Boolean).join(' · ') }),
          ...tags.map((x) => el('span', { class: `vtag vtag--${x}`, text: t(`adm.det.t.${x}`) })),
          el('span', { class: 'vpaths__ms', text: lasted(g.ms) }),
          el('span', { class: 'vline', 'aria-hidden': 'true' }, ...stays.map((s) => {
            const part = el('i', { class: s.kind === 'demo' || ['projects', 'gallery'].includes(s.what) ? 'is-work' : '', title: `${stepName(s)}: ${lasted(s.ms)}` });
            part.style.flexGrow = String(s.ms);
            return part;
          }))),
        el('ol', {}, ...g.steps.map((s) => el('li', { class: `is-${s.kind}` }, el('span', { text: stepName(s) }), s.ms ? el('small', { text: lasted(s.ms) }) : null))));
      row.open = open.has(String(g.at));
      return row;
    }) : [el('p', { class: 'feed__empty', text: t('adm.det.none') })]));
  }

  function renderVisits() {
    const v = state.visits;
    if (!v) return;
    $('#visitError').hidden = true;
    $$('#visitRange .seg__btn').forEach((b) => {
      const on = Number(b.dataset.days) === state.visitDays;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    $('#visitOnline').textContent = fillText('adm.visits.online', { n: count(v.online) });
    const views = (x) => fillText('adm.visits.views', { n: count(x.views) });
    const tile = (key, x, small, accent) => el('div', { class: `kpi${accent ? ' kpi--accent' : ''}` }, el('span', { text: t(key) }), el('b', { text: count(x.visitors), class: x.visitors ? '' : 'is-zero' }), el('small', { text: small }));
    $('#visitKpis').replaceChildren(
      tile('adm.visits.today', v.today, fillText('adm.visits.byNow', { n: count(v.yesterdayByNow.visitors) }), true),
      tile('adm.visits.yesterday', v.yesterday, views(v.yesterday)),
      tile('adm.visits.week', v.week, views(v.week)),
      tile('adm.visits.total', v.total, v.since ? fillText('adm.visits.since', { d: dayText(v.since) }) : views(v.total)),
    );

    if (visitAt !== null && visitAt >= v.series.length) visitAt = null;
    const max = Math.max(4, ...v.series.map((p) => p.visitors));
    $('#visitChartTitle').textContent = t(v.days === 1 ? 'adm.visits.byHour' : 'adm.visits.byDay');
    $('#visitChart').setAttribute('aria-label', $('#visitChartTitle').textContent);
    $('#visitChart').replaceChildren(...v.series.map((p) => {
      const bar = el('i', { class: p.visitors ? '' : 'is-zero' });
      if (p.visitors) bar.style.height = `${(p.visitors / max) * 100}%`;
      return el('span', {}, v.series.length <= 7 && p.visitors ? el('b', { text: count(p.visitors) }) : null, bar);
    }));
    const labels = v.series.length <= 7 ? v.series : [v.series[0], v.series[Math.floor(v.series.length / 2)], v.series.at(-1)];
    $('#visitEnds').className = `vchart__ends${v.series.length <= 7 ? ' is-all' : ''}`;
    $('#visitEnds').replaceChildren(...labels.map((p) => el('span', { text: v.days === 1 ? pointName(v, p) : dayText(p.id, { day: 'numeric', month: 'short' }) })));
    readVisit();

    vlist($('#visitSources'), v.sources, sourceName);
    vlist($('#visitPages'), v.pages, pageName);
    renderDetails(v);

    const strip = $('#visitStrip');
    strip.hidden = false;
    strip.replaceChildren(
      el('span', { text: t('adm.nav.visits') }),
      ...[['today', v.today], ['yesterday', v.yesterday], ['week', v.week]].map(([k, x]) => el('span', { class: 'vstrip__item' }, el('b', { text: count(x.visitors) }), el('small', { text: t(`adm.visits.${k}`) }))),
      el('span', { class: 'block__more', text: t('adm.all') }),
    );
  }

  $('#visitRange').addEventListener('click', (e) => {
    const b = e.target.closest('[data-days]');
    if (!b) return;
    state.visitDays = Number(b.dataset.days);
    visitAt = null;
    loadVisits();
  });
  {
    const chart = $('#visitChart');
    const at = (e) => {
      const r = chart.getBoundingClientRect();
      const n = state.visits?.series.length || 1;
      visitAt = Math.min(n - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * n)));
      if (state.visits) readVisit();
    };
    const off = () => { visitAt = null; if (state.visits) readVisit(); };
    chart.addEventListener('pointermove', at);
    chart.addEventListener('pointerdown', at);
    chart.addEventListener('pointerleave', off);
    chart.addEventListener('blur', off);
    chart.addEventListener('keydown', (e) => {
      const n = state.visits?.series.length;
      const to = n && { ArrowLeft: (visitAt ?? n) - 1, ArrowRight: (visitAt ?? n - 2) + 1 }[e.key];
      if (to === undefined || !n) return;
      e.preventDefault();
      visitAt = Math.min(n - 1, Math.max(0, to));
      readVisit();
    });
    const link = $('#visitLink');
    link.value = `${location.origin}/?from=threads`;
    link.addEventListener('focus', () => link.select());
    $('#visitCopy').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(link.value); } catch { link.select(); document.execCommand('copy'); }
      toast('adm.visits.copied');
    });
  }

  /* ---------- Задачи ---------- */
  function filteredTasks() {
    const q = $('#taskSearch').value.trim().toLowerCase();
    const f = state.taskFilter;
    return state.tasks.filter((task) => {
      if (q && !`${task.title} ${task.description}`.toLowerCase().includes(q)) return false;
      if (f === 'open') return isOpen(task);
      if (f === 'high') return isOpen(task) && task.priority === 'high';
      if (f === 'done') return task.status === 'done';
      return true;
    });
  }

  const GROUPS = ['late', 'today', 'tomorrow', 'week', 'later', 'nodate', 'done'];
  function groupOf(task) {
    if (task.status === 'done') return 'done';
    if (!task.due) return 'nodate';
    if (isLate(task)) return 'late';
    const diff = dayDiff(task.due);
    if (diff <= 0) return 'today';
    if (diff === 1) return 'tomorrow';
    if (diff < 7) return 'week';
    return 'later';
  }

  function renderTasks() {
    $$('#taskFilter .seg__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.filter === state.taskFilter));
    const list = filteredTasks();
    const dueKey = (x) => (x.due ? Date.parse(x.due) : Infinity);
    const prioKey = { high: 0, medium: 1, low: 2 };
    const byGroup = Object.fromEntries(GROUPS.map((g) => [g, []]));
    list.forEach((x) => byGroup[groupOf(x)].push(x));
    Object.entries(byGroup).forEach(([g, arr]) => arr.sort(g === 'done'
      ? (a, b) => Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0)
      : (a, b) => dueKey(a) - dueKey(b) || prioKey[a.priority] - prioKey[b.priority]));

    const groups = GROUPS.filter((g) => byGroup[g].length).map((g) => {
      const details = el('details', { class: `group group--${g}`, open: !state.closedGroups.has(g) || state.taskFilter === 'done' });
      details.addEventListener('toggle', () => {
        if (details.open) state.closedGroups.delete(g); else state.closedGroups.add(g);
      });
      details.append(
        el('summary', {}, el('span', { text: t(`adm.group.${g}`) }), el('b', { text: String(byGroup[g].length) })),
        el('ul', { class: 'tlist' }, ...byGroup[g].map((x) => taskRow(x))),
      );
      return details;
    });
    $('#taskGroups').replaceChildren(...groups);

    const empty = !list.length;
    $('#tasksEmpty').hidden = !empty;
    $('#tasksEmptyText').textContent = t(state.tasks.length ? 'adm.tasks.noMatch' : 'adm.tasks.empty');
  }

  $('#taskSearch').addEventListener('input', renderTasks);
  $$('#taskFilter .seg__btn').forEach((b) => b.addEventListener('click', () => {
    state.taskFilter = b.dataset.filter;
    renderTasks();
  }));

  async function toggleDone(task, done) {
    try {
      const updated = await api(`/api/admin/tasks/${task.id}`, { method: 'PATCH', body: { status: done ? 'done' : 'open' } });
      Object.assign(task, updated);
      renderAll();
      if (done) toast('adm.toast.done');
    } catch {
      toast('adm.error.generic', 'error');
      renderTasks();
    }
  }

  // Общее окно подтверждения удаления
  const confirmDialog = $('#confirmDialog');
  function confirmDelete(titleKey, name, onOk) {
    $('#confirmTitle').textContent = t(titleKey);
    $('#confirmText').textContent = `«${name}»`;
    confirmDialog.returnValue = '';
    confirmDialog.showModal();
    confirmDialog.addEventListener('close', function onClose() {
      confirmDialog.removeEventListener('close', onClose);
      if (confirmDialog.returnValue === 'ok') onOk();
    });
  }

  function deleteTask(task, after) {
    confirmDelete('adm.confirm.title', task.title, async () => {
      try {
        await api(`/api/admin/tasks/${task.id}`, { method: 'DELETE' });
        state.tasks = state.tasks.filter((x) => x.id !== task.id);
        if (after) after();
        renderAll();
        toast('adm.toast.deleted');
      } catch {
        toast('adm.error.generic', 'error');
      }
    });
  }

  /* ---------- Быстрое добавление строкой ---------- */
  function setupQuick(form) {
    const input = $('.quick__input', form);
    const preview = $('.quick__preview', form);
    let timer = null;
    let seq = 0;
    const show = (p) => {
      const tags = [];
      if (p?.due) tags.push(el('span', { class: 'tag', innerHTML: ICONS.cal }, ' ', humanDue(p.due)));
      if (p?.priority === 'high') tags.push(el('span', { class: 'tag tag--high', innerHTML: ICONS.flag }, ' ', t('adm.prio.high')));
      preview.replaceChildren(...tags);
    };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const text = input.value.trim();
      if (!text) return show(null);
      timer = setTimeout(async () => {
        const my = ++seq;
        try {
          const p = await api('/api/admin/tasks/parse', { method: 'POST', body: { text } });
          if (my === seq) show(p);
        } catch { /* подсказка не обязательна */ }
      }, 220);
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Escape') { input.value = ''; show(null); input.blur(); } });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      try {
        const task = await api('/api/admin/tasks/quick', { method: 'POST', body: { text } });
        state.tasks = [task, ...state.tasks.filter((x) => x.id !== task.id)];
        input.value = '';
        show(null);
        renderAll();
        toast('adm.toast.created');
      } catch { toast('adm.error.generic', 'error'); }
    });
  }
  setupQuick($('#quickForm'));
  setupQuick($('#taskQuickForm'));

  /* ---------- Клавиатура в списке задач ---------- */
  function visibleRows() {
    return $$('#taskGroups details[open] .trow');
  }
  function selectRow(row) {
    $$('#taskGroups .trow.is-sel').forEach((r) => r.classList.remove('is-sel'));
    state.selTask = row ? row.dataset.id : null;
    if (row) {
      row.classList.add('is-sel');
      row.scrollIntoView({ block: 'nearest' });
    }
  }
  const selectedTask = () => state.tasks.find((x) => x.id === state.selTask);

  /* ---------- Проекты ---------- */
  const PALETTE = ['#c8f560', '#7ee0c3', '#ffd166', '#b8a6ff', '#ff9f80', '#80c8ff'];
  const colorFor = (s) => PALETTE[[...s].reduce((h, c) => h + c.charCodeAt(0), 0) % PALETTE.length];
  const initials = (s) => s.replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '9';
  const UP = '<svg viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg>';
  const DOWN = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';

  function renderProjects() {
    const list = state.projects;
    $('#projectsEmpty').hidden = list.length > 0;
    $('#projectRows').replaceChildren(...list.map((p, i) => {
      const up = el('button', { type: 'button', class: 'icon-btn', innerHTML: UP, disabled: i === 0 });
      const down = el('button', { type: 'button', class: 'icon-btn', innerHTML: DOWN, disabled: i === list.length - 1 });
      up.setAttribute('aria-label', t('adm.projects.up'));
      down.setAttribute('aria-label', t('adm.projects.down'));
      up.addEventListener('click', () => moveProject(p, -1));
      down.addEventListener('click', () => moveProject(p, 1));

      const images = p.images || [];
      const badge = el('span', { class: 'prow__badge' });
      if (images.length) badge.append(el('img', { src: `/uploads/${images[0]}`, alt: '' }));
      else {
        badge.textContent = initials(p.title);
        badge.style.background = colorFor(p.title);
      }

      const shots = el('button', { type: 'button', class: 'icon-btn shots-btn', innerHTML: ICONS.image });
      shots.append(el('span', { text: String(images.length) }));
      shots.setAttribute('aria-label', t('adm.images.title'));
      shots.title = t('adm.images.title');
      shots.addEventListener('click', () => openImagesDialog(p));

      const toggle = el('input', { type: 'checkbox', checked: p.visible });
      toggle.setAttribute('aria-label', t('adm.projects.visible'));
      toggle.title = t('adm.projects.visible');
      toggle.addEventListener('change', () => saveProjectField(p, { visible: toggle.checked }));

      const edit = iconBtn('edit', 'adm.edit');
      edit.addEventListener('click', () => openProjectDialog(p));
      const del = iconBtn('trash', 'adm.delete', 'icon-btn--danger');
      del.addEventListener('click', () => confirmDelete('adm.projects.confirm', p.title, async () => {
        try {
          await api(`/api/admin/projects/${p.id}`, { method: 'DELETE' });
          state.projects = state.projects.filter((x) => x.id !== p.id);
          renderProjects();
          toast('adm.toast.deleted');
        } catch { toast('adm.error.generic', 'error'); }
      }));

      const desc = p.description[lang()] || p.description.ru || p.description.de || '';
      return el('div', { class: `prow${p.visible ? '' : ' is-off'}` },
        el('div', { class: 'prow__move' }, up, down),
        badge,
        el('div', { class: 'prow__main' },
          el('div', { class: 'prow__title' }, el('span', { text: p.title }), p.year ? el('small', { text: String(p.year) }) : null),
          desc ? el('div', { class: 'prow__desc', text: desc, title: desc }) : null,
          p.tags.length ? el('div', { class: 'prow__tags' }, ...p.tags.map((x) => el('span', { class: 'chip', text: x }))) : null,
        ),
        el('label', { class: 'switch' }, toggle, el('span')),
        el('div', { class: 'actions prow__actions' }, shots, edit, del),
      );
    }));
  }

  /* ---------- Скриншоты проекта ---------- */
  const imagesDialog = $('#imagesDialog');
  const imagesInput = $('#imagesInput');
  const uploadZone = $('#uploadZone');
  let imagesProjectId = null;
  let uploading = 0;

  const currentProject = () => state.projects.find((x) => x.id === imagesProjectId);
  const replaceProject = (updated) => {
    state.projects = state.projects.map((x) => (x.id === updated.id ? updated : x));
  };

  function openImagesDialog(p) {
    imagesProjectId = p.id;
    $('#imagesProjectName').textContent = p.title;
    $('#imagesError').hidden = true;
    renderImages();
    imagesDialog.showModal();
  }

  function renderImages() {
    const p = currentProject();
    if (!p) return;
    const images = p.images || [];
    const items = images.map((name, i) => {
      const cover = iconBtn('star', 'adm.images.makeCover');
      cover.addEventListener('click', () => imageAction(api(`/api/admin/projects/${p.id}/images/${name}/cover`, { method: 'POST' })));
      const del = iconBtn('trash', 'adm.delete', 'icon-btn--danger');
      del.addEventListener('click', () => confirmDelete('adm.images.confirm', `${p.title} #${i + 1}`, () =>
        imageAction(api(`/api/admin/projects/${p.id}/images/${name}`, { method: 'DELETE' }))));
      return el('figure', { class: 'shot' },
        el('img', { src: `/uploads/${name}`, alt: `${p.title} #${i + 1}`, loading: 'lazy' }),
        i === 0 ? el('span', { class: 'shot__cover', text: t('adm.images.cover') }) : null,
        el('div', { class: 'shot__actions' }, i === 0 ? null : cover, del),
      );
    });
    for (let i = 0; i < uploading; i++) items.push(el('div', { class: 'shot shot--loading', text: t('adm.images.uploading') }));
    $('#imagesGrid').replaceChildren(...items);
    uploadZone.hidden = images.length + uploading >= 10;
  }

  async function imageAction(promise) {
    try {
      replaceProject(await promise);
      renderImages();
      renderProjects();
    } catch {
      toast('adm.error.generic', 'error');
    }
  }

  // Большие картинки уменьшаем в браузере до 1920 px по ширине
  function readImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const MAX = 1920;
          if (img.width <= MAX && file.size < 1.5 * 1024 * 1024) return resolve(reader.result);
          const scale = Math.min(1, MAX / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/webp', 0.88));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadFiles(files) {
    const p = currentProject();
    if (!p) return;
    $('#imagesError').hidden = true;
    const free = 10 - (p.images || []).length;
    const list = [...files].filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type)).slice(0, free);
    if (!list.length) return showFormError($('#imagesError'), 'adm.images.err.type');
    uploading = list.length;
    renderImages();
    for (const file of list) {
      try {
        const data = await readImage(file);
        replaceProject(await api(`/api/admin/projects/${p.id}/images`, { method: 'POST', body: { data } }));
      } catch {
        showFormError($('#imagesError'), 'adm.images.err.upload');
      }
      uploading -= 1;
      renderImages();
    }
    renderProjects();
  }

  imagesInput.addEventListener('change', () => {
    uploadFiles(imagesInput.files);
    imagesInput.value = '';
  });
  ['dragenter', 'dragover'].forEach((ev) => uploadZone.addEventListener(ev, (e) => {
    e.preventDefault();
    uploadZone.classList.add('is-drag');
  }));
  ['dragleave', 'drop'].forEach((ev) => uploadZone.addEventListener(ev, () => uploadZone.classList.remove('is-drag')));
  uploadZone.addEventListener('drop', (e) => {
    e.preventDefault();
    uploadFiles(e.dataTransfer.files);
  });
  $$('[data-close]', imagesDialog).forEach((b) => b.addEventListener('click', () => imagesDialog.close()));
  imagesDialog.addEventListener('click', (e) => { if (e.target === imagesDialog) imagesDialog.close(); });

  async function moveProject(p, direction) {
    try {
      state.projects = await api(`/api/admin/projects/${p.id}/move`, { method: 'POST', body: { direction } });
      renderProjects();
    } catch { toast('adm.error.generic', 'error'); }
  }

  async function saveProjectField(p, body) {
    try {
      const updated = await api(`/api/admin/projects/${p.id}`, { method: 'PATCH', body });
      state.projects = state.projects.map((x) => (x.id === updated.id ? updated : x));
      renderProjects();
      toast('adm.toast.saved');
    } catch {
      toast('adm.error.generic', 'error');
      renderProjects();
    }
  }

  const projectDialog = $('#projectDialog');
  const projectForm = $('#projectForm');

  function openProjectDialog(p = null) {
    state.editingProjectId = p ? p.id : null;
    $('#projectDialogTitle').textContent = t(p ? 'adm.projects.edit' : 'adm.projects.new');
    projectForm.title.value = p ? p.title : '';
    projectForm.descRu.value = p ? p.description.ru : '';
    projectForm.descDe.value = p ? p.description.de : '';
    projectForm.descEn.value = p ? p.description.en || '' : '';
    projectForm.tags.value = p ? p.tags.join(', ') : '';
    $$('[name="areas"]', projectForm).forEach((c) => { c.checked = Boolean(p && (p.areas || []).includes(c.value)); });
    projectForm.year.value = p && p.year ? p.year : '';
    projectForm.url.value = p ? p.url : '';
    projectForm.visible.checked = p ? p.visible : true;
    projectForm.title.classList.remove('is-invalid');
    $('#projectError').hidden = true;
    projectDialog.showModal();
    projectForm.title.focus();
  }

  $('#newProjectBtn').addEventListener('click', () => openProjectDialog());
  $$('[data-close]', projectDialog).forEach((b) => b.addEventListener('click', () => projectDialog.close()));
  projectDialog.addEventListener('click', (e) => { if (e.target === projectDialog) projectDialog.close(); });

  projectForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#projectError');
    const title = projectForm.title.value.trim();
    if (!title) {
      projectForm.title.classList.add('is-invalid');
      projectForm.title.focus();
      return showFormError(err, 'adm.projects.err.title');
    }
    const body = {
      title,
      description: { ru: projectForm.descRu.value, de: projectForm.descDe.value, en: projectForm.descEn.value },
      tags: projectForm.tags.value.split(',').map((x) => x.trim()).filter(Boolean),
      areas: $$('[name="areas"]:checked', projectForm).map((c) => c.value),
      year: projectForm.year.value || null,
      url: projectForm.url.value.trim(),
      visible: projectForm.visible.checked,
    };
    const submit = projectForm.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      if (state.editingProjectId) {
        const updated = await api(`/api/admin/projects/${state.editingProjectId}`, { method: 'PATCH', body });
        state.projects = state.projects.map((x) => (x.id === updated.id ? updated : x));
      } else {
        state.projects.push(await api('/api/admin/projects', { method: 'POST', body }));
      }
      projectDialog.close();
      renderProjects();
      toast('adm.toast.saved');
    } catch (e2) {
      const map = { invalid_url: 'adm.projects.err.url', invalid_year: 'adm.projects.err.year' };
      showFormError(err, map[e2.code] || 'adm.error.generic');
    } finally {
      submit.disabled = false;
    }
  });
  projectForm.title.addEventListener('input', () => projectForm.title.classList.remove('is-invalid'));

  /* ---------- Идеи ---------- */
  const ideaForm = $('#ideaForm');
  const ARROW = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  function renderIdeas() {
    const count = $('#navIdeaCount');
    count.textContent = state.ideas.length;
    count.hidden = state.ideas.length === 0;

    const q = $('#ideaSearch').value.trim().toLowerCase();
    const list = state.ideas.filter((x) => !q || x.text.toLowerCase().includes(q));
    $('#ideasEmpty').hidden = state.ideas.length > 0;
    $('#ideasNothing').hidden = !state.ideas.length || list.length > 0;

    $('#ideaRows').replaceChildren(...list.map((idea) => {
      if (state.editingIdeaId === idea.id) return ideaEditor(idea);

      const toTask = el('button', { type: 'button', class: 'btn btn--sm btn--ok' },
        el('span', { class: 'idea__arrow', innerHTML: ARROW }), el('span', { text: t('adm.ideas.toTask') }));
      toTask.addEventListener('click', () => ideaToTask(idea));
      const edit = iconBtn('edit', 'adm.edit');
      edit.addEventListener('click', () => { state.editingIdeaId = idea.id; renderIdeas(); });
      const del = iconBtn('trash', 'adm.delete', 'icon-btn--danger');
      del.addEventListener('click', () => confirmDelete('adm.ideas.confirm', idea.text.slice(0, 60), async () => {
        try {
          await api(`/api/admin/ideas/${idea.id}`, { method: 'DELETE' });
          state.ideas = state.ideas.filter((x) => x.id !== idea.id);
          renderIdeas();
          toast('adm.ideas.deleted');
        } catch { toast('adm.error.generic', 'error'); }
      }));

      return el('article', { class: 'idea' },
        el('p', { class: 'idea__text', text: idea.text }),
        el('div', { class: 'idea__foot' },
          el('span', { class: 'idea__meta' },
            el('span', { text: formatDue(idea.createdAt) }),
            idea.source === 'telegram' ? el('span', { class: 'idea__src', innerHTML: ICONS.tg + 'Telegram' }) : null),
          toTask, edit, del));
    }));
  }

  function ideaEditor(idea) {
    const area = el('textarea', { class: 'input', maxLength: 2000, value: idea.text });
    const save = el('button', { type: 'button', class: 'btn btn--primary btn--sm', text: t('adm.save') });
    const cancel = el('button', { type: 'button', class: 'btn btn--ghost btn--sm', text: t('adm.cancel') });
    const close = () => { state.editingIdeaId = null; renderIdeas(); };
    cancel.addEventListener('click', close);
    save.addEventListener('click', async () => {
      const text = area.value.trim();
      if (!text) return area.focus();
      try {
        const updated = await api(`/api/admin/ideas/${idea.id}`, { method: 'PATCH', body: { text } });
        state.ideas = state.ideas.map((x) => (x.id === updated.id ? updated : x));
        close();
        toast('adm.toast.saved');
      } catch { toast('adm.error.generic', 'error'); }
    });
    area.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save.click();
    });
    setTimeout(() => { area.focus(); area.setSelectionRange(area.value.length, area.value.length); });
    return el('article', { class: 'idea' }, area, el('div', { class: 'idea__foot' }, el('span', { class: 'idea__meta' }), cancel, save));
  }

  async function ideaToTask(idea) {
    try {
      const task = await api(`/api/admin/ideas/${idea.id}/to-task`, { method: 'POST' });
      state.ideas = state.ideas.filter((x) => x.id !== idea.id);
      state.tasks = [task, ...state.tasks];
      renderAll();
      toast('adm.ideas.madeTask');
    } catch { toast('adm.error.generic', 'error'); }
  }

  ideaForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = ideaForm.text.value.trim();
    if (!text) return ideaForm.text.focus();
    try {
      const idea = await api('/api/admin/ideas', { method: 'POST', body: { text } });
      state.ideas = [idea, ...state.ideas];
      ideaForm.reset();
      renderIdeas();
      toast('adm.ideas.added');
    } catch { toast('adm.error.generic', 'error'); }
  });
  // Ctrl+Enter — добавить
  ideaForm.text.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) ideaForm.requestSubmit();
  });
  $('#ideaSearch').addEventListener('input', renderIdeas);

  /* ---------- Отзывы ---------- */
  function renderReviews() {
    const counts = { pending: 0, approved: 0, hidden: 0 };
    state.reviews.forEach((r) => { counts[r.status] += 1; });
    $('#tabPending').textContent = counts.pending || '';
    $('#tabApproved').textContent = counts.approved || '';
    $('#tabHidden').textContent = counts.hidden || '';
    const navCount = $('#navReviewCount');
    navCount.textContent = counts.pending;
    navCount.hidden = counts.pending === 0;
    $$('#reviewTabs .tab').forEach((b) => {
      const on = b.dataset.status === state.reviewTab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', String(on));
    });

    const list = state.reviews
      .filter((r) => r.status === state.reviewTab)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    $('#reviewsEmpty').hidden = list.length > 0;

    const action = (key, cls, fn) => {
      const b = el('button', { type: 'button', class: `btn btn--sm ${cls}`, text: t(key) });
      b.addEventListener('click', fn);
      return b;
    };

    $('#reviewRows').replaceChildren(...list.map((r) => {
      const stars = el('span', { class: 'rcard__stars', 'aria-label': `${r.rating} / 5` });
      stars.append('★'.repeat(r.rating), el('i', { text: '★'.repeat(5 - r.rating) }));
      const buttons = [];
      if (r.status !== 'approved') buttons.push(action('adm.reviews.approve', 'btn--ok', () => setReviewStatus(r, 'approved')));
      if (r.status !== 'hidden') buttons.push(action('adm.reviews.hide', 'btn--ghost', () => setReviewStatus(r, 'hidden')));
      buttons.push(action('adm.delete', 'btn--ghost btn--danger-text', () => confirmDelete('adm.reviews.confirm', r.name, async () => {
        try {
          await api(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
          state.reviews = state.reviews.filter((x) => x.id !== r.id);
          renderReviews();
          toast('adm.toast.deleted');
        } catch { toast('adm.error.generic', 'error'); }
      })));

      return el('article', { class: 'rcard' },
        el('span', { class: 'rcard__avatar', text: (r.name || '?').trim().slice(0, 1) }),
        el('div', { class: 'rcard__head' },
          el('span', { class: 'rcard__name', text: r.name }),
          stars,
          el('span', { class: 'rcard__date', text: formatDue(r.createdAt) }),
        ),
        el('p', { class: 'rcard__text', text: r.text }),
        el('div', { class: 'rcard__actions' }, ...buttons),
      );
    }));
  }

  $$('#reviewTabs .tab').forEach((b) => b.addEventListener('click', () => {
    state.reviewTab = b.dataset.status;
    renderReviews();
  }));

  async function setReviewStatus(r, status) {
    try {
      const updated = await api(`/api/admin/reviews/${r.id}`, { method: 'PATCH', body: { status } });
      state.reviews = state.reviews.map((x) => (x.id === updated.id ? updated : x));
      renderReviews();
      renderOverview();
      toast(status === 'approved' ? 'adm.reviews.toastApproved' : 'adm.reviews.toastHidden');
    } catch { toast('adm.error.generic', 'error'); }
  }

  /* ---------- Задача: панель справа ---------- */
  const taskDialog = $('#taskDialog');
  const taskForm = $('#taskForm');

  function setPrio(p) {
    taskForm.priority.value = p;
    $$('#prioSeg .seg__btn').forEach((b) => b.classList.toggle('is-active', b.dataset.prio === p));
  }
  $$('#prioSeg .seg__btn').forEach((b) => b.addEventListener('click', () => setPrio(b.dataset.prio)));

  // Быстрые сроки: время сохраняем, если оно уже было выбрано
  $$('#dueChips .chip-btn').forEach((b) => b.addEventListener('click', () => {
    const kind = b.dataset.due;
    if (kind === 'none') { taskForm.due.value = ''; return; }
    const cur = taskForm.due.value ? new Date(taskForm.due.value) : null;
    const d = startOfDay(new Date(Date.now() + { today: 0, tomorrow: 1, week: 7 }[kind] * DAY));
    if (cur) d.setHours(cur.getHours(), cur.getMinutes());
    else if (kind === 'today') d.setHours(Math.min(23, new Date().getHours() + 2), 0);
    else d.setHours(10, 0);
    taskForm.due.value = toLocalInput(d.toISOString());
  }));

  function openTaskDialog(task = null) {
    state.editingId = task ? task.id : null;
    $('#taskDialogTitle').textContent = t(task ? 'adm.task.edit' : 'adm.task.new');
    taskForm.title.value = task ? task.title : '';
    taskForm.description.value = task ? task.description : '';
    setPrio(task ? task.priority : 'medium');
    taskForm.due.value = task ? toLocalInput(task.due) : '';
    taskForm.done.checked = task ? task.status === 'done' : false;
    taskForm.title.classList.remove('is-invalid');
    $('#taskError').hidden = true;
    $('#taskDeleteBtn').hidden = !task;
    $('#taskMeta').textContent = task
      ? `${t('adm.task.created')} ${formatDue(task.createdAt)}${task.source === 'telegram' ? ' · Telegram' : task.source === 'idea' ? ` · ${t('adm.task.fromIdea')}` : ''}`
      : t('adm.task.quickTip');
    taskDialog.showModal();
    taskForm.title.focus();
  }

  $$('[data-action="new-task"]').forEach((b) => b.addEventListener('click', () => openTaskDialog()));
  $$('[data-close]', taskDialog).forEach((b) => b.addEventListener('click', () => taskDialog.close()));
  taskDialog.addEventListener('click', (e) => { if (e.target === taskDialog) taskDialog.close(); });
  taskForm.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); taskForm.requestSubmit(); } });
  $('#taskDeleteBtn').addEventListener('click', () => {
    const task = state.tasks.find((x) => x.id === state.editingId);
    if (task) deleteTask(task, () => taskDialog.close());
  });

  taskForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = taskForm.title.value.trim();
    if (!title) {
      taskForm.title.classList.add('is-invalid');
      $('#taskError').textContent = t('adm.task.titleRequired');
      $('#taskError').hidden = false;
      taskForm.title.focus();
      return;
    }
    const body = {
      title,
      description: taskForm.description.value.trim(),
      priority: taskForm.priority.value,
      due: taskForm.due.value ? new Date(taskForm.due.value).toISOString() : null,
      status: taskForm.done.checked ? 'done' : 'open',
    };
    const submit = taskForm.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      if (state.editingId) {
        const updated = await api(`/api/admin/tasks/${state.editingId}`, { method: 'PATCH', body });
        state.tasks = state.tasks.map((x) => (x.id === updated.id ? updated : x));
        toast('adm.toast.saved');
      } else {
        const created = await api('/api/admin/tasks', { method: 'POST', body });
        state.tasks.unshift(created);
        toast('adm.toast.created');
      }
      taskDialog.close();
      renderAll();
    } catch {
      $('#taskError').textContent = t('adm.error.generic');
      $('#taskError').hidden = false;
    } finally {
      submit.disabled = false;
    }
  });
  taskForm.title.addEventListener('input', () => taskForm.title.classList.remove('is-invalid'));

  /* ---------- Пользователи ---------- */
  function renderUsers() {
    const has = state.users.length > 0;
    $('#usersEmpty').hidden = has;
    $('#userRows').replaceChildren(...state.users.map((u) => el('div', { class: 'urow' },
      el('span', { class: 'me__avatar', text: (u.name || u.telegramUsername || '?').slice(0, 1) }),
      el('span', { class: 'urow__name' }, el('span', { text: u.name || '—' }), u.isAdmin ? el('span', { class: 'badge-admin', text: t('adm.users.you') }) : null),
      u.telegramUsername
        ? el('a', { class: 'urow__tg', href: `https://t.me/${u.telegramUsername}`, target: '_blank', rel: 'noopener', text: '@' + u.telegramUsername })
        : el('span', { class: 'urow__tg', text: '—' }),
      el('span', { class: 'urow__date', text: formatDue(u.lastSeenAt || u.linkedAt) }),
    )));
  }

  /* ---------- Telegram ---------- */
  const tgForm = $('#tgForm');
  const tgNotify = $('#tgNotify');
  tgNotify.addEventListener('submit', (e) => e.preventDefault());
  let linkPoll = null;

  // Часы для утренней сводки
  tgNotify.digestHour.replaceChildren(...Array.from({ length: 24 }, (_, h) =>
    el('option', { value: String(h), text: `${String(h).padStart(2, '0')}:00` })));

  function setPill(pill, key, kind) {
    pill.textContent = t(key);
    pill.className = `pill${kind ? ` is-${kind}` : ''}`;
  }

  function renderTelegramForm() {
    const tg = state.telegram || {};

    // 1. Бот
    if (!tg.hasToken) setPill($('#tgPill'), 'adm.tg.notConnected');
    else if (tg.error) setPill($('#tgPill'), 'adm.tg.state.error', 'error');
    else setPill($('#tgPill'), tg.running ? 'adm.tg.state.running' : 'adm.tg.state.starting', tg.running ? 'on' : 'warn');
    $('#tgBot').hidden = !tg.hasToken;
    if (tg.hasToken) {
      $('#tgBot .tg-status__icon').innerHTML = ICONS.tg;
      $('#tgBotName').textContent = tg.botName || tg.botUsername;
      const link = $('#tgBotLink');
      link.href = `https://t.me/${tg.botUsername}`;
      link.textContent = `@${tg.botUsername}`;
    }
    const runErr = $('#tgRunError');
    runErr.hidden = !(tg.hasToken && tg.error);
    if (!runErr.hidden) runErr.textContent = t(`adm.tg.run.${tg.error}`);
    $('#tgTokenHint').textContent = tg.hasToken ? `${t('adm.tg.tokenSaved')} ${tg.tokenMasked}` : t('adm.tg.tokenHint');
    tgForm.botToken.placeholder = tg.hasToken ? t('adm.tg.tokenReplace') : '123456789:AA…';
    $('#tgRemoveToken').hidden = !tg.hasToken;

    // 2. Привязка
    const waitingCode = Boolean(tg.hasToken && !tg.linked && tg.linkCode);
    const waitingOwner = Boolean(tg.hasToken && !tg.linked && !tg.linkCode && tg.ownerUsername);
    const waiting = waitingCode || waitingOwner;
    $('#tgLinkLocked').hidden = tg.hasToken;
    $('#tgLinkStart').hidden = !tg.hasToken || tg.linked || waiting;
    $('#tgLinkWait').hidden = !waitingCode;
    $('#tgOwnerWait').hidden = !waitingOwner;
    if (waitingOwner) {
      $('#tgOwnerWaitText').textContent = t('adm.tg.ownerWaiting').replace('{name}', '@' + tg.ownerUsername);
      $('#tgOwnerOpen').href = `https://t.me/${tg.botUsername}`;
      $('#tgOwnerOpen .tg-ico').innerHTML = ICONS.tg;
    }
    $('#tgLinked').hidden = !tg.linked;
    if (!tg.hasToken) setPill($('#tgLinkPill'), 'adm.tg.link.off');
    else setPill($('#tgLinkPill'), tg.linked ? 'adm.tg.link.on' : 'adm.tg.link.off', tg.linked ? 'on' : '');
    if (waitingCode) {
      $('#tgDeepLink').href = `https://t.me/${tg.botUsername}?start=${tg.linkCode}`;
      $('#tgDeepLink .tg-ico').innerHTML = ICONS.tg;
      $('#tgCodeCmd').textContent = `/start ${tg.linkCode}`;
      const left = Math.max(0, Math.ceil((Date.parse(tg.linkCodeExp) - Date.now()) / 60000));
      $('#tgCodeLeft').textContent = t('adm.tg.codeLeft').replace('{n}', left);
    }
    if (tg.linked) {
      $('#tgAdminName').textContent = tg.adminName || '—';
      $('#tgAdminAvatar').textContent = (tg.adminName || '?').slice(0, 1);
      $('#tgLinkedAt').textContent = `${tg.adminUsername ? '@' + tg.adminUsername + ' · ' : ''}${t('adm.tg.linkedAt')} ${formatDue(tg.linkedAt)}`;
    }
    // Пока ждём привязку — раз в 3 секунды спрашиваем сервер
    if (waiting && !linkPoll) linkPoll = setInterval(refreshTelegram, 3000);
    if (!waiting && linkPoll) { clearInterval(linkPoll); linkPoll = null; }

    // 3. Уведомления
    const n = tg.notify || {};
    ['reviews', 'reminders', 'digest'].forEach((k) => { tgNotify[k].checked = Boolean(n[k]); });
    tgNotify.digestHour.value = String(n.digestHour ?? 9);
    tgNotify.digestHour.disabled = !n.digest;
    tgNotify.lang.value = tg.lang || 'ru';
    tgNotify.classList.toggle('is-disabled', !tg.linked);
  }

  async function refreshTelegram() {
    try {
      const wasLinked = state.telegram?.linked;
      state.telegram = await api('/api/admin/telegram');
      if (!wasLinked && state.telegram.linked) {
        toast('adm.tg.toast.linked');
        state.users = await api('/api/admin/users');
        renderUsers();
      }
      renderTelegramForm();
      renderTelegramStatus();
    } catch { /* следующая попытка через 3 секунды */ }
  }

  async function tgAction(url, method, body, okKey) {
    try {
      state.telegram = await api(url, { method, body });
      renderTelegramForm();
      renderTelegramStatus();
      if (okKey) toast(okKey);
      return true;
    } catch (err) {
      toast(err.code === 'telegram_unreachable' ? 'adm.tg.err.unreachable' : 'adm.error.generic', 'error');
      return false;
    }
  }

  function showFormError(box, key) {
    box.textContent = t(key);
    box.dataset.key = key;
    box.hidden = false;
  }

  tgForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = $('#tgError');
    box.hidden = true;
    const token = tgForm.botToken.value.trim();
    if (!token) return showFormError(box, 'adm.tg.err.empty');
    const btn = $('#tgSave');
    btn.disabled = true;
    try {
      state.telegram = await api('/api/admin/telegram', { method: 'PUT', body: { botToken: token } });
      tgForm.botToken.value = '';
      renderTelegramForm();
      renderTelegramStatus();
      toast('adm.tg.toast.botOk');
    } catch (err) {
      const map = { invalid_token: 'adm.tg.err.token', telegram_unreachable: 'adm.tg.err.unreachable' };
      showFormError(box, map[err.code] || 'adm.error.generic');
    } finally {
      btn.disabled = false;
    }
  });

  $('#tgRemoveToken').addEventListener('click', () =>
    confirmDelete('adm.tg.confirmRemove', state.telegram?.botUsername ? '@' + state.telegram.botUsername : '', () =>
      tgAction('/api/admin/telegram', 'PUT', { botToken: null }, 'adm.toast.saved')));

  $('#tgLinkBtn').addEventListener('click', () => tgAction('/api/admin/telegram/link', 'POST'));

  // Владелец по нику
  const ownerForm = $('#tgOwnerForm');
  ownerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = $('#tgOwnerError');
    box.hidden = true;
    const name = ownerForm.username.value.trim().replace(/^https?:\/\/t\.me\//i, '').replace(/^@/, '');
    if (!/^[A-Za-z0-9_]{5,32}$/.test(name)) return showFormError(box, 'adm.tg.err.username');
    try {
      const view = await api('/api/admin/telegram/owner', { method: 'PUT', body: { username: name } });
      state.telegram = view;
      ownerForm.reset();
      if (view.linked) {
        state.users = await api('/api/admin/users');
        renderUsers();
        toast('adm.tg.toast.linked');
      }
      renderTelegramForm();
      renderTelegramStatus();
    } catch (err) {
      showFormError(box, err.code === 'invalid_username' ? 'adm.tg.err.username' : 'adm.error.generic');
    }
  });
  $('#tgOwnerCancel').addEventListener('click', () => tgAction('/api/admin/telegram/link', 'DELETE'));
  $('#tgLinkCancel').addEventListener('click', () => tgAction('/api/admin/telegram/link', 'DELETE'));
  $('#tgUnlinkBtn').addEventListener('click', () =>
    confirmDelete('adm.tg.confirmUnlink', state.telegram?.adminName || '', () =>
      tgAction('/api/admin/telegram/link', 'DELETE', undefined, 'adm.tg.toast.unlinked')));

  $('#tgTestBtn').addEventListener('click', async () => {
    try {
      await api('/api/admin/telegram/test', { method: 'POST' });
      toast('adm.tg.toast.testSent');
    } catch {
      toast('adm.tg.err.send', 'error');
    }
  });

  tgNotify.addEventListener('change', () => {
    tgAction('/api/admin/telegram/settings', 'PUT', {
      lang: tgNotify.lang.value,
      notify: {
        reviews: tgNotify.reviews.checked,
        reminders: tgNotify.reminders.checked,
        digest: tgNotify.digest.checked,
        digestHour: Number(tgNotify.digestHour.value),
      },
    }, 'adm.toast.saved');
  });

  /* ---------- Смена пароля ---------- */
  const PW_ERRORS = {
    wrong_password: 'adm.pw.err.wrong', pw_short: 'pw.err.short', pw_simple: 'pw.err.simple',
    pw_common: 'pw.err.common', pw_login: 'pw.err.login', pw_long: 'pw.err.long',
  };
  /* ---------- Impressum и Datenschutz ---------- */
  const legalForm = $('#legalForm');
  let legalOn = false;
  const LEGAL = ['name', 'street', 'city', 'country', 'email', 'phone', 'vat'];
  const field = (name) => legalForm.elements.namedItem(name);
  function renderLegal() {
    $('#legalPill').className = `pill ${legalOn ? 'is-on' : 'is-warn'}`;
    $('#legalPill').textContent = t(legalOn ? 'adm.legal.on' : 'adm.legal.off');
    $('#legalLinks').hidden = !legalOn;
    const err = $('#legalError');
    if (!err.hidden) err.textContent = t(err.dataset.key);
  }
  const fillLegal = (owner) => {
    legalOn = Boolean(owner);
    LEGAL.forEach((k) => { field(k).value = owner ? owner[k] : k === 'country' ? 'Deutschland' : ''; });
    renderLegal();
  };
  api('/api/admin/legal').then(fillLegal).catch(() => {});
  document.addEventListener('langchange', renderLegal);
  legalForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#legalError').hidden = true;
    try {
      fillLegal(await api('/api/admin/legal', { method: 'PUT', body: Object.fromEntries(LEGAL.map((k) => [k, field(k).value])) }));
      toast(legalOn ? 'adm.legal.saved' : 'adm.legal.removed');
    } catch (e2) {
      const name = LEGAL.find((k) => e2.code === `invalid_${k}`);
      showFormError($('#legalError'), name ? `adm.legal.err.${name}` : 'adm.error.generic');
      if (name) field(name).focus();
    }
  });

  const pwForm = $('#pwForm');
  pwForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#pwError');
    err.hidden = true;
    const { current, next, repeat } = pwForm;
    if (!current.value || !next.value) return showFormError(err, 'adm.pw.err.empty');
    if (next.value.length < 10) return showFormError(err, 'pw.err.short');
    if (next.value !== repeat.value) return showFormError(err, 'adm.pw.err.mismatch');
    try {
      await api('/api/admin/password', { method: 'POST', body: { current: current.value, next: next.value } });
      pwForm.reset();
      toast('adm.pw.changed');
      loadSecurity();
    } catch (e2) {
      showFormError(err, PW_ERRORS[e2.code] || 'adm.error.generic');
    }
  });

  /* ---------- Безопасность: подтверждение входа, сессии, журнал ---------- */
  let security = null;

  async function loadSecurity() {
    try {
      security = await api('/api/admin/security');
      renderSecurity();
    } catch { /* раздел не критичен */ }
  }

  function renderSecurity() {
    if (!security) return;
    const sec = security;
    const active = sec.twoFactor && sec.telegramReady;
    const pill = $('#secPill');
    pill.className = `pill ${active ? 'is-on' : 'is-warn'}`;
    pill.textContent = t(active ? 'sec.state.strong' : 'sec.state.password');
    const sw = $('#tfaSwitch');
    sw.checked = sec.twoFactor;
    $('#tfaHint').textContent = t(!sec.telegramReady ? 'sec.tfaNoBot' : sec.twoFactor ? 'sec.tfaOnHint' : 'sec.tfaOffState');

    const others = sec.sessions.filter((x) => !x.current).length;
    $('#revokeOthers').hidden = others === 0;
    $('#sessionList').replaceChildren(...sec.sessions.map((x) => {
      const li = el('li', { class: `session${x.current ? ' is-current' : ''}` },
        el('span', { class: 'session__icon', innerHTML: ICONS.globe }),
        el('span', { class: 'session__main' },
          el('b', { text: x.ua || t('sec.unknownDevice') }),
          el('small', { text: `IP ${x.ip || '—'} · ${t('sec.lastSeen')} ${formatDue(x.lastSeen)}` })),
        x.current ? el('span', { class: 'badge-admin', text: t('sec.thisDevice') }) : null);
      if (!x.current) {
        const b = iconBtn('out', 'sec.revoke', 'icon-btn--danger');
        b.addEventListener('click', async () => {
          try {
            await api(`/api/admin/sessions/${x.id}`, { method: 'DELETE' });
            toast('sec.revoked');
            loadSecurity();
          } catch { toast('adm.error.generic', 'error'); }
        });
        li.append(b);
      }
      return li;
    }));

    $('#secLog').replaceChildren(...(sec.log.length ? sec.log.map((x) => el('li', { class: `seclog__item seclog__item--${LOG_TONE[x.type] || 'info'}` },
      el('i'),
      el('span', { class: 'seclog__main' },
        el('b', { text: t(`sec.ev.${x.type}`) }),
        el('small', { text: [formatDue(x.at), x.ua, x.ip ? `IP ${x.ip}` : ''].filter(Boolean).join(' · ') })),
    )) : [el('li', { class: 'feed__empty', text: t('sec.logEmpty') })]));
  }

  const LOG_TONE = {
    login: 'ok', registered: 'ok', password_changed: 'ok', tfa_on: 'ok',
    login_failed: 'warn', code_failed: 'warn', password_failed: 'warn', setup_bad_key: 'warn', tfa_off: 'warn',
    locked: 'bad', denied: 'bad', revoked_all: 'bad', admin_reset: 'bad',
  };

  $('#tfaSwitch').addEventListener('change', async (e) => {
    if (e.target.checked) {
      try {
        await api('/api/admin/security/2fa', { method: 'PUT', body: { enabled: true } });
        toast('sec.tfaEnabled');
        $('#tfaConfirm').hidden = true;
        loadSecurity();
      } catch { e.target.checked = false; toast('adm.error.generic', 'error'); }
      return;
    }
    // Выключение — только с паролем
    e.target.checked = true;
    $('#tfaConfirm').hidden = false;
    $('#tfaError').hidden = true;
    $('#tfaConfirm').password.focus();
  });
  $('#tfaCancel').addEventListener('click', () => { $('#tfaConfirm').hidden = true; $('#tfaConfirm').reset(); });
  $('#tfaConfirm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await api('/api/admin/security/2fa', { method: 'PUT', body: { enabled: false, password: form.password.value } });
      form.reset();
      form.hidden = true;
      toast('sec.tfaDisabled');
      loadSecurity();
    } catch (e2) {
      showFormError($('#tfaError'), e2.code === 'wrong_password' ? 'adm.pw.err.wrong' : 'adm.error.generic');
    }
  });

  $('#revokeOthers').addEventListener('click', async () => {
    try {
      const r = await api('/api/admin/sessions/revoke-others', { method: 'POST' });
      toast(r.count ? 'sec.revokedOthers' : 'sec.revoked');
      loadSecurity();
    } catch { toast('adm.error.generic', 'error'); }
  });

  window.addEventListener('hashchange', () => { if (currentView() === 'settings') loadSecurity(); });

  /* ---------- Выход ---------- */
  async function logout() {
    await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    location.href = '/';
  }
  $('#logoutBtn').addEventListener('click', logout);

  /* ---------- Палитра команд (Ctrl+K) ---------- */
  const palette = $('#palette');
  const paletteInput = $('#paletteInput');
  const paletteList = $('#paletteList');
  let paletteItems = [];
  let paletteActive = 0;

  const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');

  function paletteSource(q) {
    const items = [];
    const query = norm(q.trim());
    const add = (group, icon, label, run, hint = '') => items.push({ group, icon, label, run, hint });

    if (query) {
      add('create', 'plus', `${t('adm.cmd.createTask')}: «${q.trim()}»`, () => quickCreate(q.trim()), 'Enter');
      add('create', 'bulb', `${t('adm.cmd.createIdea')}: «${q.trim()}»`, () => createIdea(q.trim()));
    }

    const actions = [
      ['plus', t('adm.task.new'), () => openTaskDialog(), 'N'],
      ['bulb', t('adm.cmd.newIdea'), () => focusIdea(), 'I'],
      ['globe', t('adm.cmd.lang'), () => applyLang(lang() === 'ru' ? 'de' : 'ru', true), ''],
      ['site', t('adm.nav.site'), () => window.open('/', '_blank'), ''],
      ['out', t('adm.nav.logout'), logout, ''],
    ];
    actions.filter(([, label]) => !query || norm(label).includes(query))
      .forEach(([icon, label, run, hint]) => add('actions', icon, label, run, hint));

    VIEWS.map((v, i) => [v, i]).filter(([v]) => !query || norm(t(`adm.nav.${v}`)).includes(query))
      .forEach(([v, i]) => add('go', 'go', t(`adm.nav.${v}`), () => go(v), String(i + 1)));

    if (query) {
      state.tasks.filter((x) => norm(`${x.title} ${x.description}`).includes(query)).slice(0, 6)
        .forEach((x) => add('tasks', 'task', x.title, () => openTaskDialog(x), x.status === 'done' ? '✓' : humanDue(x.due)));
      state.ideas.filter((x) => norm(x.text).includes(query)).slice(0, 4)
        .forEach((x) => add('ideas', 'bulb', x.text.replace(/\s+/g, ' '), () => { state.editingIdeaId = x.id; go('ideas'); renderIdeas(); }));
      state.projects.filter((x) => norm(x.title).includes(query)).slice(0, 3)
        .forEach((x) => add('projects', 'folder', x.title, () => { go('projects'); openProjectDialog(x); }));
    }
    return items;
  }

  function renderPalette() {
    paletteItems = paletteSource(paletteInput.value);
    paletteActive = Math.min(paletteActive, Math.max(0, paletteItems.length - 1));
    const nodes = [];
    let lastGroup = null;
    paletteItems.forEach((item, i) => {
      if (item.group !== lastGroup) {
        lastGroup = item.group;
        nodes.push(el('li', { class: 'palette__group', text: t(`adm.cmd.g.${item.group}`) }));
      }
      const li = el('li', { class: `palette__item${i === paletteActive ? ' is-active' : ''}`, role: 'option', innerHTML: ICONS[item.icon] },
        el('span', { text: item.label }), item.hint ? el('small', { text: item.hint }) : null);
      li.addEventListener('mousemove', () => { if (paletteActive !== i) { paletteActive = i; markActive(); } });
      li.addEventListener('click', () => runPalette(i));
      nodes.push(li);
    });
    if (!paletteItems.length) nodes.push(el('li', { class: 'palette__empty', text: t('adm.cmd.nothing') }));
    paletteList.replaceChildren(...nodes);
  }

  function markActive() {
    $$('.palette__item', paletteList).forEach((li, i) => {
      li.classList.toggle('is-active', i === paletteActive);
      if (i === paletteActive) li.scrollIntoView({ block: 'nearest' });
    });
  }

  function runPalette(i) {
    const item = paletteItems[i];
    if (!item) return;
    palette.close();
    setTimeout(item.run, 0);
  }

  function openPalette() {
    if (palette.open) return;
    $$('dialog[open]').forEach((d) => d.close());
    paletteInput.value = '';
    paletteActive = 0;
    renderPalette();
    palette.showModal();
    paletteInput.focus();
  }

  paletteInput.addEventListener('input', () => { paletteActive = 0; renderPalette(); });
  paletteInput.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); paletteActive = (paletteActive + 1) % Math.max(1, paletteItems.length); markActive(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); paletteActive = (paletteActive - 1 + paletteItems.length) % Math.max(1, paletteItems.length); markActive(); }
    if (e.key === 'Enter') { e.preventDefault(); runPalette(paletteActive); }
  });
  palette.addEventListener('click', (e) => { if (e.target === palette) palette.close(); });
  $('#paletteBtn').addEventListener('click', openPalette);
  $('#dockMore').addEventListener('click', openPalette);

  async function quickCreate(text) {
    try {
      const task = await api('/api/admin/tasks/quick', { method: 'POST', body: { text } });
      state.tasks = [task, ...state.tasks.filter((x) => x.id !== task.id)];
      renderAll();
      toast('adm.toast.created');
    } catch { toast('adm.error.generic', 'error'); }
  }

  async function createIdea(text) {
    try {
      const idea = await api('/api/admin/ideas', { method: 'POST', body: { text } });
      state.ideas = [idea, ...state.ideas.filter((x) => x.id !== idea.id)];
      renderAll();
      toast('adm.ideas.added');
    } catch { toast('adm.error.generic', 'error'); }
  }

  function focusIdea() {
    go('ideas');
    setTimeout(() => ideaForm.text.focus(), 50);
  }

  /* ---------- Горячие клавиши ---------- */
  const KEYS = [
    [['Ctrl', 'K'], 'adm.keys.palette'],
    [['N'], 'adm.keys.newTask'],
    [['I'], 'adm.keys.newIdea'],
    [['/'], 'adm.keys.search'],
    [['1', '…', '9'], 'adm.keys.views'],
    [['J', 'K'], 'adm.keys.move'],
    [['X'], 'adm.keys.done'],
    [['E'], 'adm.keys.edit'],
    [['Del'], 'adm.keys.delete'],
    [['Ctrl', '↵'], 'adm.keys.save'],
  ];
  function renderKeys() {
    $('#keysList').replaceChildren(...KEYS.flatMap(([keys, label]) => [
      el('dt', {}, ...keys.map((k) => (k === '…' ? el('span', { text: '…' }) : el('kbd', { text: k })))),
      el('dd', { text: t(label) }),
    ]));
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (palette.open) palette.close(); else openPalette();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e) || anyDialogOpen()) return;
    const key = e.key.toLowerCase();
    const view = currentView();

    if (/^[1-9]$/.test(e.key)) { go(VIEWS[Number(e.key) - 1]); return; }
    if (key === 'n' || key === 'т') { e.preventDefault(); openTaskDialog(); return; }
    if (key === 'i' || key === 'ш') { e.preventDefault(); focusIdea(); return; }
    if (e.key === '/') {
      const box = view === 'tasks' ? $('#taskSearch') : view === 'ideas' ? $('#ideaSearch') : null;
      e.preventDefault();
      if (box) box.focus(); else openPalette();
      return;
    }

    if (view !== 'tasks') return;
    const rows = visibleRows();
    const idx = rows.findIndex((r) => r.dataset.id === state.selTask);
    if (key === 'j' || key === 'о' || e.key === 'ArrowDown') { e.preventDefault(); selectRow(rows[Math.min(rows.length - 1, idx + 1)] || rows[0]); }
    else if (key === 'k' || key === 'л' || e.key === 'ArrowUp') { e.preventDefault(); selectRow(rows[Math.max(0, idx - 1)] || rows[0]); }
    else if (key === 'x' || key === 'ч' || e.key === ' ') {
      const task = selectedTask();
      if (task) { e.preventDefault(); toggleDone(task, task.status !== 'done'); }
    } else if (key === 'e' || key === 'у' || e.key === 'Enter') {
      const task = selectedTask();
      if (task) { e.preventDefault(); openTaskDialog(task); }
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      const task = selectedTask();
      if (task) { e.preventDefault(); deleteTask(task); }
    } else if (e.key === 'Escape') selectRow(null);
  });

  /* ---------- Общая отрисовка ---------- */
  function renderAll() {
    renderOverview();
    renderTasks();
    renderIdeas();
    renderProjects();
    renderReviews();
    renderUsers();
    renderTelegramForm();
    renderVisits();
    renderBar();
  }

  // При смене языка перерисовываем всё, что собирается из JS
  document.addEventListener('langchange', () => {
    $$('.form__error').forEach((box) => { if (!box.hidden && box.dataset.key) box.textContent = t(box.dataset.key); });
    renderKeys();
    renderBar();
    renderSecurity();
    if (state.telegram) renderAll();
  });

  async function init() {
    showView();
    renderKeys();
    try {
      const [me, tasks, users, telegram, projects, reviews, ideas] = await Promise.all([
        api('/api/admin/me'),
        api('/api/admin/tasks'),
        api('/api/admin/users'),
        api('/api/admin/telegram'),
        api('/api/admin/projects'),
        api('/api/admin/reviews'),
        api('/api/admin/ideas'),
      ]);
      state.me = me.login;
      $('#meName').textContent = me.login;
      $('#meAvatar').textContent = me.login.slice(0, 1);
      Object.assign(state, { tasks, users, telegram, projects, reviews, ideas });
      renderAll();
      loadSecurity();
      loadVisits();
    } catch (err) {
      if (err.message !== 'unauthorized') toast('adm.error.load', 'error');
    }
  }

  // Задачи, идеи и отзывы могут прийти из Telegram — сервер сообщает об этом сразу (SSE)
  let syncPending = false;
  let syncBusy = false;
  async function syncLive() {
    // Пока открыто окно или редактируется идея — не перерисовываем, догоним после
    if (document.visibilityState !== 'visible' || state.editingIdeaId || anyDialogOpen()) {
      syncPending = true;
      return;
    }
    if (syncBusy) { syncPending = true; return; }
    syncBusy = true;
    syncPending = false;
    try {
      const [tasks, ideas, reviews, users, telegram] = await Promise.all([
        api('/api/admin/tasks'), api('/api/admin/ideas'), api('/api/admin/reviews'), api('/api/admin/users'), api('/api/admin/telegram'),
      ]);
      const before = JSON.stringify([state.tasks, state.ideas, state.reviews, state.users, state.telegram]);
      if (JSON.stringify([tasks, ideas, reviews, users, telegram]) !== before) {
        Object.assign(state, { tasks, ideas, reviews, users, telegram });
        renderOverview();
        renderTasks();
        renderIdeas();
        renderReviews();
        renderUsers();
        renderTelegramForm();
        renderBar();
      }
      if (currentView() === 'settings') loadSecurity();
    } catch { syncPending = true; } finally {
      syncBusy = false;
    }
    if (syncPending) setTimeout(syncLive, 1500);
  }

  function listenLive() {
    const live = $('#live');
    if (!('EventSource' in window)) return;
    const source = new EventSource('/api/admin/events');
    source.addEventListener('change', () => syncLive());
    source.addEventListener('visit', () => loadVisits());
    // После обрыва связи браузер переподключится сам — заодно подтянем то, что пропустили
    source.addEventListener('open', () => { live.classList.add('is-on'); syncLive(); if (state.visits) loadVisits(); });
    source.addEventListener('error', () => live.classList.remove('is-on'));
  }
  listenLive();
  setInterval(() => { if (syncPending) syncLive(); }, 2000);
  setInterval(() => { if (state.visits && document.visibilityState === 'visible') loadVisits(); }, 60000);
  setInterval(syncLive, 60000); // запасной вариант, если поток событий недоступен
  document.addEventListener('visibilitychange', syncLive);

  document.addEventListener('DOMContentLoaded', init);
})();
