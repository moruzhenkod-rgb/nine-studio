(() => {
  const T = {
    ru: {
      back: 'К проектам', title: 'От правки до сайта без ручной работы', demo: 'Демо-проект Nine Studio. Данные настоящие: это выпуски сайта, на котором вы сейчас.',
      lead: 'Каждая новая версия этого сайта проходит тесты, сама ставится на сервер и сама откатывается, если что-то сломалось.',
      list: 'Последние выпуски', empty: 'Выпусков пока нет.', off: 'GitHub сейчас не отвечает. Показано то, что известно серверу.', err: 'Не получилось загрузить выпуски. Попробую снова через минуту.',
      push: 'Отправка кода', tests: 'Тесты', release: 'Разрешение', server: 'Установка', live: 'На сайте',
      nowlive: 'На сайте', nowtest: 'Сейчас проверяется', nowwait: 'Ждёт сервер', nowfail: 'Не дошла до сайта',
      ok: 'Выпущена', testing: 'Идут тесты', waiting: 'Ждёт сервер', tests_failed: 'Тесты не прошли', rolled_back: 'Откат', build_failed: 'Сервер не принял', broken: 'Сбой', replaced: 'Заменена следующей',
      cVer: 'Версия', cWhat: 'Что изменилось', cTests: 'Тесты', cDeploy: 'Установка', cRes: 'Итог', total: 'от отправки до сайта {t}', s: 'с', m: 'мин', current: 'сейчас на сайте', commit: 'Открыть изменения {v} на GitHub',
      how1: 'Сначала тесты', how1t: 'Сайт и шесть демо проверяются одновременно на GitHub. Если хоть один тест не прошёл, версия дальше не идёт.',
      how2: 'Сервер забирает сам', how2t: 'Раз в минуту сервер спрашивает, есть ли проверенная версия. Ключей от сервера на GitHub нет, украсть там нечего.',
      how3: 'Откат без человека', how3t: 'Сначала сервер запускает новую версию отдельно, без посетителей. После замены он открывает страницы сайта и, если они не отвечают, возвращает прошлую.',
      code1: 'Код тестов', code2: 'Код установки',
    },
    de: {
      back: 'Zu den Projekten', title: 'Von der Änderung zur Website, ganz ohne Handarbeit', demo: 'Demo-Projekt von Nine Studio. Die Daten sind echt: Es sind die Versionen der Website, die Sie gerade besuchen.',
      lead: 'Jede neue Version dieser Website wird getestet, installiert sich selbst auf dem Server und wird automatisch zurückgenommen, wenn etwas nicht funktioniert.',
      list: 'Letzte Versionen', empty: 'Noch keine Versionen.', off: 'GitHub antwortet gerade nicht. Angezeigt wird, was der Server weiß.', err: 'Die Versionen konnten nicht geladen werden. Neuer Versuch in einer Minute.',
      push: 'Code gesendet', tests: 'Tests', release: 'Freigabe', server: 'Installation', live: 'Online',
      nowlive: 'Online', nowtest: 'Wird gerade geprüft', nowwait: 'Wartet auf den Server', nowfail: 'Nicht online gegangen',
      ok: 'Online gegangen', testing: 'Tests laufen', waiting: 'Wartet auf Server', tests_failed: 'Tests fehlgeschlagen', rolled_back: 'Zurückgenommen', build_failed: 'Vom Server abgelehnt', broken: 'Störung', replaced: 'Durch nächste ersetzt',
      cVer: 'Version', cWhat: 'Änderung', cTests: 'Tests', cDeploy: 'Installation', cRes: 'Ergebnis', total: 'vom Senden bis online {t}', s: 's', m: 'min', current: 'jetzt online', commit: 'Änderung {v} auf GitHub öffnen',
      how1: 'Zuerst die Tests', how1t: 'Website und sechs Demos werden gleichzeitig auf GitHub geprüft. Schlägt ein Test fehl, geht die Version nicht weiter.',
      how2: 'Der Server holt selbst', how2t: 'Einmal pro Minute fragt der Server nach einer geprüften Version. Auf GitHub liegt kein Serverschlüssel, der gestohlen werden könnte.',
      how3: 'Zurück ohne Eingriff', how3t: 'Zuerst startet der Server die neue Version getrennt, ohne Besucher. Nach dem Wechsel ruft er die Seiten auf und kehrt zur letzten Version zurück, wenn sie nicht antworten.',
      code1: 'Code der Tests', code2: 'Code der Installation',
    },
  };
  const KEY = 'ninetasks.lang';
  let lang = 'ru';
  try { lang = localStorage.getItem(KEY) || (navigator.language.startsWith('de') ? 'de' : 'ru'); } catch { /* приватный режим */ }
  if (!T[lang]) lang = 'ru';
  let data = null;
  let failed = false;

  const $ = (s) => document.querySelector(s);
  const t = (k) => T[lang][k] ?? k;
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k !== null)); return n; };
  const span = (s) => (s === null ? '–' : s < 60 ? `${s} ${t('s')}` : `${Math.floor(s / 60)} ${t('m')}${s % 60 ? ` ${s % 60} ${t('s')}` : ''}`);
  const when = (iso) => new Date(iso).toLocaleString(lang, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const BAD = ['tests_failed', 'rolled_back', 'build_failed', 'broken'];

  function station(name, state, note, kids) {
    const mark = { done: '✓', fail: '✕', run: '', todo: '' }[state];
    return el('li', { className: `st is-${state}` }, el('span', { className: 'st__dot', textContent: mark, ariaHidden: 'true' }), el('b', { textContent: name }), note ? el('small', { textContent: note }) : null, kids || null);
  }

  function draw() {
    document.documentElement.lang = lang;
    document.title = `GLEIS — ${t('title')}`;
    document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t(n.dataset.t); });
    document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    $('#note').hidden = !failed && (!data || data.github);
    $('#note').textContent = failed ? t('err') : t('off');
    if (!data) return;

    const r = data.rows[0];
    if (r) {
      const bad = BAD.includes(r.status);
      $('#nowTitle').textContent = `${t(r.status === 'ok' ? 'nowlive' : r.status === 'testing' ? 'nowtest' : bad ? 'nowfail' : 'nowwait')}: ${r.title}`;
      $('#nowMeta').textContent = [r.sha.slice(0, 7), when(r.at), r.total === null ? '' : t('total').replace('{t}', span(r.total)),
        bad && data.live ? `${t('nowlive')}: ${data.live.slice(0, 7)}` : ''].filter(Boolean).join(' · ');
      const jobs = data.jobs.filter((j) => j.name !== 'Выпуск');
      const release = data.jobs.find((j) => j.name === 'Выпуск');
      const st = (s) => (s === 'success' ? 'done' : s === 'in_progress' ? 'run' : ['failure', 'timed_out', 'cancelled'].includes(s) ? 'fail' : 'todo');
      const all = jobs.map((j) => st(j.status));
      const tests = r.status === 'tests_failed' && all.includes('fail') ? 'fail' : r.status === 'testing' && all.some((s) => s !== 'done') ? 'run' : 'done';
      const passed = !['testing', 'tests_failed'].includes(r.status);
      const list = jobs.length ? el('ul', { className: 'jobs' }, ...jobs.map((j) => el('li', { className: `is-${st(j.status)}` }, el('span', { textContent: j.name }), el('small', { textContent: span(j.seconds) })))) : null;
      $('#line').replaceChildren(
        station(t('push'), 'done'),
        station(t('tests'), tests, r.tests === null ? '' : span(r.tests), list),
        station(t('release'), passed ? 'done' : tests === 'done' && release ? st(release.status) : 'todo'),
        station(t('server'), r.status === 'ok' ? 'done' : bad && passed ? 'fail' : r.status === 'waiting' ? 'run' : 'todo', r.deploy === null ? '' : span(r.deploy)),
        station(t('live'), r.status === 'ok' ? 'done' : 'todo'),
      );
    }

    const cell = (key, ...kids) => el('td', {}, el('span', { className: 'cap', textContent: t(key) }), ...kids);
    $('#board').replaceChildren(data.rows.length ? el('table', {},
      el('thead', {}, el('tr', {}, ...['cVer', 'cWhat', 'cTests', 'cDeploy', 'cRes'].map((k) => el('th', { scope: 'col', textContent: t(k) })))),
      el('tbody', {}, ...data.rows.map((x) => {
        const link = el('a', { href: `${data.repo}/commit/${x.sha}`, target: '_blank', rel: 'noopener', textContent: x.sha.slice(0, 7) });
        link.setAttribute('aria-label', t('commit').replace('{v}', x.sha.slice(0, 7)));
        return el('tr', { className: BAD.includes(x.status) ? 'is-bad' : '' },
          el('td', { className: 'ver' }, link, el('small', { textContent: when(x.at) })),
          el('td', { className: 'what', textContent: x.title }),
          cell('cTests', span(x.tests)), cell('cDeploy', span(x.deploy)),
          el('td', { className: 'res' }, el('b', { textContent: `${x.status === 'ok' ? '✓ ' : BAD.includes(x.status) ? '✕ ' : ''}${t(x.status)}` }), x.sha === data.live ? el('small', { textContent: t('current') }) : null));
      }))) : el('p', { textContent: t('empty') }));
  }

  async function load() {
    try {
      const r = await fetch('/api/releases');
      if (!r.ok) throw new Error(String(r.status));
      data = await r.json();
      failed = false;
    } catch { failed = true; }
    draw();
  }
  document.querySelector('.langs').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (!b) return;
    lang = b.dataset.lang;
    try { localStorage.setItem(KEY, lang); } catch { /* приватный режим */ }
    draw();
  });
  draw();
  load();
  setInterval(() => { if (document.visibilityState === 'visible') load(); }, 60_000);
})();
