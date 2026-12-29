// Nine Studio — публичная главная страница
document.addEventListener('DOMContentLoaded', () => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const lang = () => document.documentElement.lang || 'ru';

  const header = $('.header');
  const nav = $('#nav');
  const burger = $('#burger');

  /* ---------- Шапка и меню ---------- */
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 10);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const setMenu = (open) => {
    nav.classList.toggle('is-open', open);
    header.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
  };
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

  // Подсветка пункта меню по секции на экране
  const links = $$('.nav__link');
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === '#' + entry.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((a) => { const s = $(a.getAttribute('href')); if (s) spy.observe(s); });

  $('#year').textContent = new Date().getFullYear();
  fetch('/api/legal').then((r) => r.json()).then(({ ready }) => $$('[data-legal]').forEach((x) => { x.hidden = !ready; })).catch(() => {});

  // Скрытый вход в админку: три быстрых клика по логотипу (на телефоне — долгое нажатие)
  const logo = $('.logo');
  let clicks = 0;
  let clickTimer = null;
  let pressTimer = null;
  const openAdmin = () => { location.href = '/login'; };
  logo.addEventListener('click', () => {
    clicks += 1;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(() => { clicks = 0; }, 600);
    if (clicks >= 3) openAdmin();
  });
  logo.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    pressTimer = setTimeout(openAdmin, 900);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => logo.addEventListener(ev, () => clearTimeout(pressTimer)));
  logo.addEventListener('contextmenu', (e) => e.preventDefault());

  /* ---------- Помощники ---------- */
  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    });
    node.append(...children.filter(Boolean));
    return node;
  }
  const svg = (html) => { const s = el('span'); s.innerHTML = html; return s.firstElementChild; };
  const STAR = '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.9 5.9 6.5.9-4.7 4.6 1.1 6.4L12 17.6l-5.8 3 1.1-6.4-4.7-4.6 6.5-.9z"/></svg>';
  const ARROW = '<svg viewBox="0 0 24 24"><path d="M7 17L17 7M8 7h9v9"/></svg>';
  const CAMERA = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/></svg>';
  // Цвет значка проекта: из названия, в палитре сайта
  const PALETTE = ['#c8f560', '#7ee0c3', '#ffd166', '#b8a6ff', '#ff9f80', '#80c8ff'];
  const colorFor = (s) => PALETTE[[...s].reduce((h, c) => h + c.charCodeAt(0), 0) % PALETTE.length];
  const initials = (s) => s.replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '9';

  /* ---------- Проекты ---------- */
  let projects = null;
  let projectsFailed = false;

  const AREAS = ['frontend', 'backend', 'db', 'mobile', 'ai', 'devops'];
  let area = '';

  function renderFilters() {
    const box = $('#projectFilters');
    const inArea = (a) => projects.filter((p) => (p.areas || []).includes(a)).length;
    const used = projectsFailed ? [] : AREAS.filter(inArea);
    box.hidden = used.length < 2;
    if (!used.includes(area)) area = '';
    box.replaceChildren(...['', ...used].map((a) => {
      const b = el('button', { type: 'button', class: 'filter', 'data-click': `filter:${a || 'all'}`, 'aria-pressed': String(a === area) },
        t(a ? `area.${a}` : 'projects.all'), el('span', { text: String(a ? inArea(a) : projects.length) }));
      b.addEventListener('click', () => {
        area = a;
        renderProjects();
        $('[aria-pressed="true"]', box).focus({ preventScroll: true });
      });
      return b;
    }));
  }

  function renderProjects() {
    const box = $('#projectList');
    box.setAttribute('aria-busy', 'false');
    renderFilters();
    if (projectsFailed) return box.replaceChildren(el('p', { class: 'projects__empty', text: t('projects.error') }));
    if (!projects.length) return box.replaceChildren(el('p', { class: 'projects__empty', text: t('projects.empty') }));

    box.replaceChildren(...projects.filter((p) => !area || (p.areas || []).includes(area)).map((p) => {
      const desc = (p.description && (p.description[lang()] || (lang() === 'en' && p.description.de) || p.description.ru || p.description.de)) || '';
      const badge = el('span', { class: 'project__badge', text: initials(p.title), 'aria-hidden': 'true' });
      badge.style.background = colorFor(p.title);
      const link = p.url
        ? el('a', { class: 'project__link', 'data-click': `open:${p.id}`, href: p.url, target: '_blank', rel: 'noopener noreferrer' },
          el('span', { text: t('projects.open') }), svg(ARROW))
        : null;
      if (link) link.addEventListener('click', () => looked(p));
      const images = p.images || [];
      let cover = null;
      if (images.length) {
        cover = el('button', { type: 'button', class: 'project__cover', 'data-click': `shots:${p.id}`, 'aria-label': `${t('projects.view')}: ${p.title}` },
          el('img', { src: images[0], alt: '', loading: 'lazy' }),
          el('span', { class: 'project__count' }, svg(CAMERA), el('span', { text: `${images.length} ${t('projects.shots.' + new Intl.PluralRules(lang()).select(images.length))}` })));
        cover.addEventListener('click', () => openGallery(p, 0));
      }
      return el('article', { class: `project${cover ? ' project--shots' : ''}`, 'data-project': p.id },
        cover,
        el('div', { class: 'project__top' }, cover ? null : badge, p.year ? el('span', { class: 'project__year', text: String(p.year) }) : null),
        el('h3', { class: 'project__title', text: p.title }),
        el('p', { class: 'project__desc', text: desc }),
        p.tags && p.tags.length ? el('div', { class: 'tags' }, ...p.tags.map((tg) => el('span', { class: 'tag', text: tg }))) : null,
        link,
      );
    }));
  }

  /* ---------- Галерея скриншотов ---------- */
  const gallery = $('#gallery');
  const galleryImg = $('#galleryImg');
  let galleryList = [];
  let galleryIndex = 0;

  function showSlide(i) {
    galleryIndex = (i + galleryList.length) % galleryList.length;
    if (gallery.open) document.dispatchEvent(new CustomEvent('project-slide', { detail: gallery.dataset.project }));
    galleryImg.src = galleryList[galleryIndex];
    $('#galleryCount').textContent = `${galleryIndex + 1} / ${galleryList.length}`;
    const many = galleryList.length > 1;
    $('#galleryPrev').hidden = !many;
    $('#galleryNext').hidden = !many;
  }

  // Для счётчика: каким проектом заинтересовались
  const looked = (p) => document.dispatchEvent(new CustomEvent('project-look', { detail: p.id }));

  function openGallery(p, i) {
    looked(p);
    galleryList = p.images;
    gallery.dataset.project = p.id;
    $('#galleryTitle').textContent = p.title;
    galleryImg.alt = p.title;
    showSlide(i);
    gallery.showModal();
  }

  $('#galleryPrev').addEventListener('click', () => showSlide(galleryIndex - 1));
  $('#galleryNext').addEventListener('click', () => showSlide(galleryIndex + 1));
  $('#galleryClose').addEventListener('click', () => gallery.close());
  gallery.addEventListener('click', (e) => { if (e.target === gallery || e.target.classList.contains('gallery__stage')) gallery.close(); });
  gallery.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') showSlide(galleryIndex - 1);
    if (e.key === 'ArrowRight') showSlide(galleryIndex + 1);
  });
  // Свайп на телефоне
  let touchX = null;
  gallery.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
  gallery.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 50 && galleryList.length > 1) showSlide(galleryIndex + (dx < 0 ? 1 : -1));
    touchX = null;
  });

  fetch('/api/projects')
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .then((list) => { projects = list; })
    .catch(() => { projects = []; projectsFailed = true; })
    .finally(renderProjects);

  /* ---------- Отзывы ---------- */
  let reviews = [];

  function renderReviews() {
    const box = $('#reviewList');
    if (!reviews.length) return box.replaceChildren(el('p', { class: 'reviews__empty', text: t('reviews.empty') }));
    const locale = LOCALES[lang()];
    box.replaceChildren(...reviews.map((r) => {
      const stars = el('div', { class: 'review__stars', role: 'img', 'aria-label': `${r.rating} / 5 ${t('review.star')}` });
      for (let i = 1; i <= 5; i++) {
        const s = svg(STAR);
        if (i > r.rating) s.classList.add('is-off');
        stars.append(s);
      }
      return el('article', { class: 'review' },
        stars,
        el('p', { class: 'review__text', text: r.text }),
        el('div', { class: 'review__who' },
          el('span', { class: 'review__avatar', text: r.name.slice(0, 1), 'aria-hidden': 'true' }),
          el('div', {},
            el('div', { class: 'review__name', text: r.name }),
            el('div', { class: 'review__date', text: new Date(r.createdAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) }),
          ),
        ),
      );
    }));
  }

  fetch('/api/reviews')
    .then((r) => (r.ok ? r.json() : []))
    .then((list) => { reviews = list; })
    .catch(() => {})
    .finally(renderReviews);

  /* ---------- Окно отзыва ---------- */
  const dialog = $('#reviewDialog');
  const guestStep = $('#guestStep');
  const reviewStep = $('#reviewStep');
  const thanksStep = $('#thanksStep');
  let guest = null;
  let rating = 0;

  fetch('/api/guest/me').then((r) => r.json()).then((g) => { guest = g; }).catch(() => {});

  function showStep(step) {
    [guestStep, reviewStep, thanksStep].forEach((s) => { s.hidden = s !== step; });
    $$('.form-error', dialog).forEach((e) => { e.hidden = true; });
    const focus = step.querySelector('input, .star, textarea, button[type="submit"], button[data-close]');
    if (focus) setTimeout(() => focus.focus(), 0);
  }

  function showError(form, key) {
    const box = $('.form-error', form);
    box.textContent = t(key);
    box.dataset.key = key;
    box.hidden = false;
  }

  function openReview() {
    setMenu(false);
    if (guest) {
      $('#guestName').textContent = guest.name;
      showStep(reviewStep);
    } else {
      showStep(guestStep);
    }
    dialog.showModal();
  }

  $$('[data-action="review"]').forEach((b) => b.addEventListener('click', openReview));
  $$('[data-close]', dialog).forEach((b) => b.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

  // Звёзды
  const starRow = $('.stars__row', reviewStep);
  for (let i = 1; i <= 5; i++) {
    const b = el('button', { type: 'button', class: 'star', 'aria-pressed': 'false', 'data-value': String(i) });
    b.append(svg(STAR));
    b.addEventListener('click', () => setRating(i));
    b.addEventListener('mouseenter', () => paintStars(i));
    starRow.append(b);
  }
  starRow.addEventListener('mouseleave', () => paintStars(rating));
  function paintStars(n) {
    $$('.star', starRow).forEach((b) => b.classList.toggle('is-on', Number(b.dataset.value) <= n));
  }
  function setRating(n) {
    rating = n;
    paintStars(n);
    $$('.star', starRow).forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.value) === n)));
  }
  function labelStars() {
    $$('.star', starRow).forEach((b) => b.setAttribute('aria-label', `${b.dataset.value} / 5`));
  }
  labelStars();

  // Шаг 1: имя гостя
  guestStep.addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = guestStep.name;
    const name = input.value.trim();
    if (name.length < 2) {
      input.classList.add('is-invalid');
      return showError(guestStep, 'review.err.name');
    }
    const btn = $('[type="submit"]', guestStep);
    btn.disabled = true;
    try {
      const res = await fetch('/api/guest/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }),
      });
      if (!res.ok) return showError(guestStep, res.status === 400 ? 'review.err.name' : 'review.err.generic');
      guest = await res.json();
      $('#guestName').textContent = guest.name;
      showStep(reviewStep);
    } catch {
      showError(guestStep, 'review.err.generic');
    } finally {
      btn.disabled = false;
    }
  });
  guestStep.name.addEventListener('input', () => guestStep.name.classList.remove('is-invalid'));

  $('#changeName').addEventListener('click', async () => {
    await fetch('/api/guest/logout', { method: 'POST' }).catch(() => {});
    guest = null;
    guestStep.name.value = '';
    showStep(guestStep);
  });

  // Шаг 2: отзыв
  reviewStep.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = reviewStep.text.value.trim();
    if (!rating) return showError(reviewStep, 'review.err.rating');
    if (text.length < 5) {
      reviewStep.text.classList.add('is-invalid');
      return showError(reviewStep, 'review.err.text');
    }
    const btn = $('[type="submit"]', reviewStep);
    btn.disabled = true;
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating, text }),
      });
      if (res.status === 401) { guest = null; return showStep(guestStep); }
      if (res.status === 429) return showError(reviewStep, 'review.err.soon');
      if (!res.ok) return showError(reviewStep, res.status === 400 ? 'review.err.text' : 'review.err.generic');
      reviewStep.reset();
      setRating(0);
      showStep(thanksStep);
    } catch {
      showError(reviewStep, 'review.err.generic');
    } finally {
      btn.disabled = false;
    }
  });
  reviewStep.text.addEventListener('input', () => reviewStep.text.classList.remove('is-invalid'));

  /* ---------- Смена языка ---------- */
  document.addEventListener('langchange', () => {
    if (projects) renderProjects();
    renderReviews();
    $$('.form-error', dialog).forEach((box) => { if (!box.hidden && box.dataset.key) box.textContent = t(box.dataset.key); });
  });
});
