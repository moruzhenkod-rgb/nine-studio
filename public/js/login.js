// Страница входа администратора: пароль, затем (если включено) код из Telegram
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('loginForm');
  const codeForm = document.getElementById('codeForm');
  const error = document.getElementById('loginError');
  const codeError = document.getElementById('codeError');
  const submit = form.querySelector('[type="submit"]');
  const codeSubmit = codeForm.querySelector('[type="submit"]');
  let pending = null;
  let timer = null;

  const showError = (box, key, vars = {}) => {
    box.dataset.key = key;
    box.dataset.vars = JSON.stringify(vars);
    box.textContent = t(key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
    box.hidden = false;
  };
  document.addEventListener('langchange', () => {
    [error, codeError].forEach((box) => { if (!box.hidden) showError(box, box.dataset.key, JSON.parse(box.dataset.vars || '{}')); });
  });

  const post = (url, body) => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  function lockedError(box, data) {
    showError(box, data.minutes ? 'admin.error.lockedFor' : 'admin.error.locked', { min: data.minutes || '' });
  }

  /* ---------- Шаг 1: логин и пароль ---------- */
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { login, password } = form;
    const empty = [login, password].filter((f) => !f.value.trim());
    [login, password].forEach((f) => f.classList.toggle('is-invalid', empty.includes(f)));
    if (empty.length) {
      showError(error, 'admin.error.empty');
      empty[0].focus();
      return;
    }
    error.hidden = true;
    submit.disabled = true;
    try {
      const res = await post('/api/admin/login', { login: login.value.trim(), password: password.value });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.step === 'code') return showCodeStep(data);
      if (res.ok) { location.href = '/admin'; return; }
      if (res.status === 409) { location.href = '/setup'; return; }
      if (res.status === 429) lockedError(error, data);
      else if (data.error === 'code_send_failed') showError(error, 'login.err.send');
      else showError(error, 'admin.error.invalid');
      password.value = '';
      password.focus();
    } catch {
      showError(error, 'admin.error.network');
    } finally {
      submit.disabled = false;
    }
  });

  /* ---------- Шаг 2: код из Telegram ---------- */
  function showCodeStep(data) {
    pending = data.pending;
    form.hidden = true;
    codeForm.hidden = false;
    codeError.hidden = true;
    codeForm.code.value = '';
    codeForm.code.focus();
    const until = Date.now() + (data.ttl || 300000);
    clearInterval(timer);
    const tick = () => {
      const left = Math.max(0, Math.round((until - Date.now()) / 1000));
      const box = document.getElementById('codeTimer');
      box.textContent = left
        ? t('login.codeLeft').replace('{time}', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)
        : t('login.err.expired');
      if (!left) clearInterval(timer);
    };
    tick();
    timer = setInterval(tick, 1000);
  }

  function backToPassword() {
    clearInterval(timer);
    pending = null;
    codeForm.hidden = true;
    form.hidden = false;
    form.password.value = '';
    form.password.focus();
  }
  document.getElementById('codeBack').addEventListener('click', backToPassword);

  codeForm.code.addEventListener('input', () => {
    const digits = codeForm.code.value.replace(/\D/g, '').slice(0, 6);
    codeForm.code.value = digits;
    codeForm.code.classList.remove('is-invalid');
    codeError.hidden = true;
    if (digits.length === 6) codeForm.requestSubmit();
  });

  codeForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = codeForm.code.value.replace(/\D/g, '');
    if (code.length !== 6) {
      codeForm.code.classList.add('is-invalid');
      showError(codeError, 'login.err.code');
      return;
    }
    codeSubmit.disabled = true;
    try {
      const res = await post('/api/admin/login/code', { pending, code });
      const data = await res.json().catch(() => ({}));
      if (res.ok) { location.href = '/admin'; return; }
      if (res.status === 429) lockedError(codeError, data);
      else if (res.status === 410) showError(codeError, data.error === 'denied' ? 'login.err.denied' : 'login.err.expired');
      else showError(codeError, 'login.err.code');
      codeForm.code.value = '';
      codeForm.code.classList.add('is-invalid');
      codeForm.code.focus();
    } catch {
      showError(codeError, 'admin.error.network');
    } finally {
      codeSubmit.disabled = false;
    }
  });

  form.addEventListener('input', (e) => {
    e.target.classList.remove('is-invalid');
    error.hidden = true;
  });

  const toggle = document.getElementById('togglePass');
  toggle.addEventListener('click', () => {
    const show = form.password.type === 'password';
    form.password.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', String(show));
  });
});
