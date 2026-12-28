// Сообщает серверу, что страницу открыли. Без cookie и без данных о человеке: см. lib/visits.js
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
})();
