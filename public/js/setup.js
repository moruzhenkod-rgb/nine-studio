// Регистрация администратора (один раз, по ключу из консоли сервера)
document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('setupForm');
  const error = document.getElementById('setupError');
  const submit = form.querySelector('[type="submit"]');

  const showError = (key) => {
    error.textContent = t(key);
    error.dataset.key = key;
    error.hidden = false;
  };
  document.addEventListener('langchange', () => {
    if (!error.hidden) error.textContent = t(error.dataset.key);
  });

  const post = (url, body) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });

  // Регистрация уже пройдена — на вход
  try {
    const status = await fetch('/api/setup/status').then((r) => r.json());
    if (!status.needed) { location.href = '/login'; return; }
    document.getElementById('setupTg').hidden = !status.telegram;
  } catch { /* покажем форму, ошибка будет при отправке */ }

  document.getElementById('sendKeyBtn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const res = await post('/api/setup/send-key').catch(() => null);
    btn.textContent = t(res?.ok ? 'setup.keySent' : 'setup.keyNotSent');
    setTimeout(() => { btn.disabled = false; btn.textContent = t('setup.sendKey'); }, 8000);
  });

  // Те же правила, что проверяет сервер
  const rules = (pw, login) => {
    const classes = [/[a-zа-яäöüß]/, /[A-ZА-ЯÄÖÜ]/, /\d/, /[^\p{L}\d]/u].filter((re) => re.test(pw)).length;
    return {
      len: pw.length >= 10,
      mix: (classes >= 3 || pw.length >= 16) && new Set(pw).size >= 5,
      login: !pw || login.length < 3 || !pw.toLowerCase().includes(login.toLowerCase()),
    };
  };
  const meter = document.getElementById('pwMeter');
  function updateRules() {
    const pw = form.password.value;
    const r = rules(pw, form.login.value.trim());
    document.querySelectorAll('#pwRules li').forEach((li) => li.classList.toggle('is-ok', Boolean(pw) && r[li.dataset.rule]));
    const passed = Object.values(r).filter(Boolean).length;
    meter.dataset.level = !pw ? 0 : passed < 3 ? 1 : pw.length >= 16 ? 4 : pw.length >= 13 ? 3 : 2;
    return r.len && r.mix && r.login;
  }
  form.addEventListener('input', (e) => {
    e.target.classList.remove('is-invalid');
    error.hidden = true;
    updateRules();
  });

  form.querySelectorAll('[data-toggle-pass]').forEach((btn) => btn.addEventListener('click', () => {
    const show = form.password.type === 'password';
    form.password.type = show ? 'text' : 'password';
    form.repeat.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
  }));

  const SERVER_ERRORS = {
    bad_key: 'setup.err.key', bad_login: 'setup.err.login', too_many_attempts: 'admin.error.locked',
    pw_short: 'pw.err.short', pw_simple: 'pw.err.simple', pw_common: 'pw.err.common', pw_login: 'pw.err.login', pw_long: 'pw.err.long',
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { key, login, password, repeat } = form;
    const fail = (field, msg) => { field.classList.add('is-invalid'); field.focus(); showError(msg); };
    if (!key.value.trim()) return fail(key, 'setup.err.keyEmpty');
    if (!/^[A-Za-z0-9_.-]{3,32}$/.test(login.value.trim())) return fail(login, 'setup.err.login');
    if (!updateRules()) return fail(password, 'pw.err.simple');
    if (password.value !== repeat.value) return fail(repeat, 'adm.pw.err.mismatch');

    submit.disabled = true;
    try {
      const res = await post('/api/setup', { key: key.value.trim(), login: login.value.trim(), password: password.value });
      if (res.ok) { location.href = '/admin'; return; }
      const data = await res.json().catch(() => ({}));
      if (res.status === 404) { location.href = '/login'; return; }
      showError(SERVER_ERRORS[data.error] || 'adm.error.generic');
      if (data.error === 'bad_key') key.classList.add('is-invalid');
    } catch {
      showError('admin.error.network');
    } finally {
      submit.disabled = false;
    }
  });
});
