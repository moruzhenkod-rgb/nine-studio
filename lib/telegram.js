// Telegram-бот Nine Studio.
// Работает через long polling (getUpdates), поэтому не нужен публичный адрес сайта.
// Команды принимает только от привязанного чата владельца — обычными словами, без «/».
const crypto = require('crypto');
const db = require('./db');
const items = require('./items');
const { parseWhen, parsePriority, DEFAULT_HOUR } = require('./when');

const API_BASE = (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/$/, '');
const POLL_TIMEOUT = 25; // секунд — сколько Telegram держит запрос открытым
const LINK_CODE_TTL = 10 * 60 * 1000;
const REMIND_BEFORE = 60 * 60 * 1000; // обычное напоминание — за час до срока
const MAX_LIST = 10;
const HELP_VERSION = 2; // поменять, когда меняется шпаргалка — бот пришлёт и закрепит новую

/* ---------- Тексты бота (RU / DE) ---------- */
const TEXT = {
  ru: {
    welcome: '👋 Готово! Этот чат привязан к админке Nine Studio.\nСюда будут приходить новые отзывы и напоминания о задачах.',
    notAdmin: '👋 Привет! Это личный бот сайта Nine Studio — команды доступны только владельцу.',
    badCode: 'Код привязки неверный или устарел. Получите новый в админке: Telegram → «Привязать».',
    short: 'Личный бот Nine Studio: задачи, идеи и уведомления сайта.',
    about: 'Личный бот сайта Nine Studio. Принимает задачи и идеи обычными словами, напоминает о сроках и присылает новые отзывы. Команды доступны только владельцу.',
    help: [
      '📌 <b>Шпаргалка Nine Studio</b>',
      'Пишите обычными словами, без «/». Регистр не важен.',
      '',
      '<b>Добавить</b>',
      '<code>Задача</code> купить домен — новая задача',
      '<code>Задача</code> сдать отчёт завтра в 15 — со сроком',
      '<code>Срочно</code> оплатить хостинг — важная задача 🔴',
      '<code>Напомни</code> позвонить маме в 19:00 — напомню точно в это время',
      '<code>Идея</code> тёмная тема для сайта — в раздел «Идеи»',
      'Любой другой текст — спрошу, куда сохранить.',
      '',
      '<b>Посмотреть</b>',
      '<code>Сегодня</code> — на сегодня и просроченные',
      '<code>Завтра</code> · <code>Неделя</code> · <code>Просрочено</code>',
      '<code>Задачи</code> — все открытые',
      '<code>Сделано</code> — недавно выполненные',
      '<code>Идеи</code> · <code>Отзывы</code> · <code>Сводка</code>',
      '<code>Найти</code> домен — поиск по задачам и идеям',
      '',
      '<b>Изменить</b> (номер — из последнего списка)',
      '<code>Готово 2</code> или <code>Готово домен</code> — выполнить',
      '<code>Перенести 2 на пятницу</code> — новый срок',
      '<code>Удалить 2</code> — удалить (спрошу подтверждение)',
      '',
      '<b>Сроки</b>: сегодня, завтра, послезавтра, в пятницу, до среды, 25.12, 3 января, в 15:30, в 7 вечера, через 2 часа, через 3 дня.',
      '',
      '<code>Меню</code> — кнопки внизу · <code>Шпаргалка</code> — закрепить этот список',
    ].join('\n'),
    menu: 'Кнопки внизу — под рукой. Остальное пишите словами, все команды — <code>Команды</code>.',
    taskHint: 'Напишите задачу после слова: <code>Задача купить домен завтра в 15</code>',
    ideaHint: 'Напишите идею после слова: <code>Идея сделать тёмную тему</code>',
    remindHint: 'Когда напомнить? Например: <code>Напомни позвонить маме завтра в 9</code>',
    doneHint: 'Какую задачу? Например: <code>Готово 2</code> или <code>Готово домен</code>',
    deleteHint: 'Какую задачу? Например: <code>Удалить 2</code> или <code>Удалить домен</code>',
    moveHint: 'Например: <code>Перенести 2 на пятницу</code> или <code>Перенести домен на завтра в 15</code>',
    moveWhen: 'Не понял новый срок. Например: <code>Перенести 2 на пятницу</code>',
    findHint: 'Что искать? Например: <code>Найти домен</code>',
    added: '✅ Задача добавлена: <b>{title}</b>',
    dueLine: '📅 {when}',
    highLine: '🔴 срочная',
    reminderSet: '⏰ Напомню {when}:\n<b>{title}</b>',
    undoBtn: '↩ Отменить',
    undone: '↩ Отменено: {title}',
    ideaAdded: '💡 Идея сохранена:\n<i>{text}</i>',
    choose: 'Куда сохранить?\n<i>{text}</i>',
    asTask: '✅ В задачи',
    asIdea: '💡 В идеи',
    expired: 'Это сообщение устарело — отправьте текст ещё раз.',
    noIdeas: 'Идей пока нет. Напишите: <code>Идея …</code>',
    ideasTitle: '<b>Последние идеи</b> ({n})',
    toTaskBtn: '→ {title}',
    ideaToTask: '✅ Идея стала задачей: {title}',
    ideaGone: 'Идея уже удалена или стала задачей.',
    noTasks: 'Открытых задач нет 🎉',
    noToday: 'На сегодня задач нет, просроченных тоже 👌',
    noTomorrow: 'На завтра задач нет.',
    noWeek: 'На ближайшую неделю задач со сроком нет.',
    noOverdue: 'Просроченных задач нет 👌',
    noDone: 'Выполненных задач пока нет.',
    tasksTitle: '<b>Открытые задачи</b> ({n})',
    todayTitle: '<b>На сегодня и просроченные</b> ({n})',
    tomorrowTitle: '<b>На завтра</b> ({n})',
    weekTitle: '<b>На неделю</b> ({n})',
    overdueTitle: '<b>Просрочено</b> ({n})',
    doneTitle: '<b>Недавно выполненные</b> ({n})',
    listTip: '<i>Готово 2 · Перенести 2 на завтра · Удалить 2</i>',
    more: '…и ещё {n}',
    doneBtn: '✓ {title}',
    doneShort: '✓ Готово',
    taskDone: '✅ Готово: {title}',
    alreadyDone: 'Уже выполнена: {title}',
    taskGone: 'Задача уже удалена или закрыта.',
    notFound: 'Не нашёл открытую задачу «{q}». Напишите <code>Задачи</code>, чтобы увидеть номера.',
    badNumber: 'Нет задачи с номером {n}. Номера — из последнего списка: напишите <code>Задачи</code>.',
    pickDone: 'Нашлось несколько. Какую выполнить?',
    pickDelete: 'Нашлось несколько. Какую удалить?',
    pickMove: 'Нашлось несколько. Какую перенести на {when}?',
    confirmDelete: 'Удалить задачу «{title}»?',
    deleteBtn: '🗑 Удалить',
    cancelBtn: 'Отмена',
    cancelled: 'Отменено.',
    deleted: '🗑 Удалено: {title}',
    moved: '📅 {title} → {when}',
    found: '<b>Найдено по «{q}»</b>',
    foundIdeas: '<b>Идеи</b>',
    nothingFound: 'По «{q}» ничего не нашлось.',
    noReviews: 'Новых отзывов нет.',
    newReview: '⭐ <b>Новый отзыв</b> от {name}\n{stars}\n\n{text}',
    approve: '✅ Опубликовать',
    hide: '🙈 Скрыть',
    approved: '✅ Опубликован',
    hidden: '🙈 Скрыт',
    reviewGone: 'Отзыв уже удалён.',
    remind: '⏰ <b>Напоминание</b> · {when}\n{title}',
    snoozeHour: '⏰ +1 час',
    snoozeDay: '📅 Завтра',
    snoozed: '⏰ Напомню ещё раз {when}',
    postponed: '📅 Перенесено на {when}',
    digest: '☀️ <b>Доброе утро!</b>',
    digestTasks: 'Задачи на сегодня и просроченные: <b>{n}</b>',
    digestReviews: 'Отзывов ждут модерации: <b>{n}</b>',
    stats: '<b>Сводка</b>\nОткрыто: {open}\nНа сегодня: {today}\nПросрочено: {overdue}\nВыполнено: {done}\nИдей: {ideas}\nОтзывов на модерации: {pending}',
    test: '🔔 Тестовое сообщение из админки Nine Studio. Уведомления работают!',
    overdue: 'просрочено',
    today: 'сегодня',
    tomorrow: 'завтра',
    yesterday: 'вчера',
    unknown: 'Не понял. Напишите <code>Команды</code> — там всё, что я умею.',
    kb: [['Сегодня', 'Задачи', 'Идеи'], ['Отзывы', 'Сводка', 'Команды']],
  },
  de: {
    welcome: '👋 Fertig! Dieser Chat ist mit dem Nine Studio Admin verbunden.\nHier kommen neue Bewertungen und Erinnerungen an Aufgaben an.',
    notAdmin: '👋 Hallo! Das ist der persönliche Bot der Website Nine Studio – Befehle sind nur für den Inhaber verfügbar.',
    badCode: 'Der Verknüpfungscode ist ungültig oder abgelaufen. Holen Sie einen neuen im Admin: Telegram → „Verknüpfen“.',
    short: 'Persönlicher Bot von Nine Studio: Aufgaben, Ideen und Website-Benachrichtigungen.',
    about: 'Persönlicher Bot der Website Nine Studio. Nimmt Aufgaben und Ideen in normalen Worten an, erinnert an Fristen und meldet neue Bewertungen. Befehle sind nur für den Inhaber verfügbar.',
    help: [
      '📌 <b>Spickzettel Nine Studio</b>',
      'Schreiben Sie in normalen Worten, ohne „/“. Groß-/Kleinschreibung egal.',
      '',
      '<b>Hinzufügen</b>',
      '<code>Aufgabe</code> Domain kaufen – neue Aufgabe',
      '<code>Aufgabe</code> Bericht abgeben morgen um 15 – mit Frist',
      '<code>Dringend</code> Hosting bezahlen – wichtige Aufgabe 🔴',
      '<code>Erinnere</code> Mama anrufen um 19:00 – Erinnerung genau zu dieser Zeit',
      '<code>Idee</code> dunkles Design – in den Bereich „Ideen“',
      'Jeder andere Text – ich frage, wohin er gespeichert wird.',
      '',
      '<b>Ansehen</b>',
      '<code>Heute</code> – heute und überfällig',
      '<code>Morgen</code> · <code>Woche</code> · <code>Überfällig</code>',
      '<code>Aufgaben</code> – alle offenen',
      '<code>Erledigte</code> – zuletzt erledigt',
      '<code>Ideen</code> · <code>Bewertungen</code> · <code>Übersicht</code>',
      '<code>Suche</code> Domain – in Aufgaben und Ideen suchen',
      '',
      '<b>Ändern</b> (Nummer – aus der letzten Liste)',
      '<code>Erledigt 2</code> oder <code>Erledigt Domain</code> – abhaken',
      '<code>Verschieben 2 auf Freitag</code> – neue Frist',
      '<code>Löschen 2</code> – löschen (mit Rückfrage)',
      '',
      '<b>Fristen</b>: heute, morgen, übermorgen, am Freitag, bis Mittwoch, 25.12, 3. Januar, um 15:30, um 7 abends, in 2 Stunden, in 3 Tagen.',
      '',
      '<code>Menü</code> – Tasten unten · <code>Spickzettel</code> – diese Liste anheften',
    ].join('\n'),
    menu: 'Die Tasten unten sind immer griffbereit. Alles andere in Worten – alle Befehle: <code>Befehle</code>.',
    taskHint: 'Schreiben Sie die Aufgabe nach dem Wort: <code>Aufgabe Domain kaufen morgen um 15</code>',
    ideaHint: 'Schreiben Sie die Idee nach dem Wort: <code>Idee dunkles Design</code>',
    remindHint: 'Wann erinnern? Zum Beispiel: <code>Erinnere Mama anrufen morgen um 9</code>',
    doneHint: 'Welche Aufgabe? Zum Beispiel: <code>Erledigt 2</code> oder <code>Erledigt Domain</code>',
    deleteHint: 'Welche Aufgabe? Zum Beispiel: <code>Löschen 2</code> oder <code>Löschen Domain</code>',
    moveHint: 'Zum Beispiel: <code>Verschieben 2 auf Freitag</code> oder <code>Verschieben Domain auf morgen um 15</code>',
    moveWhen: 'Neue Frist nicht erkannt. Zum Beispiel: <code>Verschieben 2 auf Freitag</code>',
    findHint: 'Was suchen? Zum Beispiel: <code>Suche Domain</code>',
    added: '✅ Aufgabe hinzugefügt: <b>{title}</b>',
    dueLine: '📅 {when}',
    highLine: '🔴 dringend',
    reminderSet: '⏰ Ich erinnere {when}:\n<b>{title}</b>',
    undoBtn: '↩ Rückgängig',
    undone: '↩ Rückgängig gemacht: {title}',
    ideaAdded: '💡 Idee gespeichert:\n<i>{text}</i>',
    choose: 'Wohin speichern?\n<i>{text}</i>',
    asTask: '✅ Zu Aufgaben',
    asIdea: '💡 Zu Ideen',
    expired: 'Diese Nachricht ist veraltet – senden Sie den Text bitte erneut.',
    noIdeas: 'Noch keine Ideen. Schreiben Sie: <code>Idee …</code>',
    ideasTitle: '<b>Neueste Ideen</b> ({n})',
    toTaskBtn: '→ {title}',
    ideaToTask: '✅ Idee wurde zur Aufgabe: {title}',
    ideaGone: 'Die Idee wurde bereits gelöscht oder zur Aufgabe gemacht.',
    noTasks: 'Keine offenen Aufgaben 🎉',
    noToday: 'Heute keine Aufgaben, auch keine überfälligen 👌',
    noTomorrow: 'Für morgen keine Aufgaben.',
    noWeek: 'In der nächsten Woche keine Aufgaben mit Frist.',
    noOverdue: 'Keine überfälligen Aufgaben 👌',
    noDone: 'Noch keine erledigten Aufgaben.',
    tasksTitle: '<b>Offene Aufgaben</b> ({n})',
    todayTitle: '<b>Heute und überfällig</b> ({n})',
    tomorrowTitle: '<b>Für morgen</b> ({n})',
    weekTitle: '<b>Diese Woche</b> ({n})',
    overdueTitle: '<b>Überfällig</b> ({n})',
    doneTitle: '<b>Zuletzt erledigt</b> ({n})',
    listTip: '<i>Erledigt 2 · Verschieben 2 auf morgen · Löschen 2</i>',
    more: '…und {n} weitere',
    doneBtn: '✓ {title}',
    doneShort: '✓ Erledigt',
    taskDone: '✅ Erledigt: {title}',
    alreadyDone: 'Bereits erledigt: {title}',
    taskGone: 'Die Aufgabe wurde bereits gelöscht oder erledigt.',
    notFound: 'Keine offene Aufgabe „{q}“ gefunden. Schreiben Sie <code>Aufgaben</code>, um die Nummern zu sehen.',
    badNumber: 'Keine Aufgabe mit Nummer {n}. Nummern stammen aus der letzten Liste: schreiben Sie <code>Aufgaben</code>.',
    pickDone: 'Mehrere gefunden. Welche abhaken?',
    pickDelete: 'Mehrere gefunden. Welche löschen?',
    pickMove: 'Mehrere gefunden. Welche auf {when} verschieben?',
    confirmDelete: 'Aufgabe „{title}“ löschen?',
    deleteBtn: '🗑 Löschen',
    cancelBtn: 'Abbrechen',
    cancelled: 'Abgebrochen.',
    deleted: '🗑 Gelöscht: {title}',
    moved: '📅 {title} → {when}',
    found: '<b>Gefunden für „{q}“</b>',
    foundIdeas: '<b>Ideen</b>',
    nothingFound: 'Für „{q}“ nichts gefunden.',
    noReviews: 'Keine neuen Bewertungen.',
    newReview: '⭐ <b>Neue Bewertung</b> von {name}\n{stars}\n\n{text}',
    approve: '✅ Veröffentlichen',
    hide: '🙈 Ausblenden',
    approved: '✅ Veröffentlicht',
    hidden: '🙈 Ausgeblendet',
    reviewGone: 'Die Bewertung wurde bereits gelöscht.',
    remind: '⏰ <b>Erinnerung</b> · {when}\n{title}',
    snoozeHour: '⏰ +1 Stunde',
    snoozeDay: '📅 Morgen',
    snoozed: '⏰ Erinnere erneut {when}',
    postponed: '📅 Verschoben auf {when}',
    digest: '☀️ <b>Guten Morgen!</b>',
    digestTasks: 'Aufgaben für heute und überfällig: <b>{n}</b>',
    digestReviews: 'Bewertungen warten auf Prüfung: <b>{n}</b>',
    stats: '<b>Übersicht</b>\nOffen: {open}\nFür heute: {today}\nÜberfällig: {overdue}\nErledigt: {done}\nIdeen: {ideas}\nBewertungen zur Prüfung: {pending}',
    test: '🔔 Testnachricht aus dem Nine Studio Admin. Benachrichtigungen funktionieren!',
    overdue: 'überfällig',
    today: 'heute',
    tomorrow: 'morgen',
    yesterday: 'gestern',
    unknown: 'Nicht verstanden. Schreiben Sie <code>Befehle</code> – dort steht alles, was ich kann.',
    kb: [['Heute', 'Aufgaben', 'Ideen'], ['Bewertungen', 'Übersicht', 'Befehle']],
  },
};

/* ---------- Команды словами ---------- */
// Сообщение целиком (без знаков в конце) → действие. Оба языка работают всегда.
const PHRASES = {
  help: ['помощь', 'команды', 'справка', 'что ты умеешь', 'список команд', 'help', 'hilfe', 'befehle'],
  pin: ['шпаргалка', 'закрепить', 'закрепи шпаргалку', 'spickzettel', 'anheften'],
  menu: ['меню', 'кнопки', 'menü', 'menu', 'tasten'],
  tasks: ['задачи', 'все задачи', 'мои задачи', 'список', 'список задач', 'дела', 'aufgaben', 'alle aufgaben', 'liste', 'tasks'],
  today: ['сегодня', 'на сегодня', 'задачи на сегодня', 'что сегодня', 'heute', 'für heute', 'today'],
  tomorrow: ['завтра', 'на завтра', 'задачи на завтра', 'что завтра', 'morgen', 'für morgen', 'tomorrow'],
  week: ['неделя', 'на неделю', 'на неделе', 'эта неделя', 'задачи на неделю', 'woche', 'diese woche', 'week'],
  overdue: ['просрочено', 'просроченные', 'просрочка', 'überfällig', 'overdue'],
  doneList: ['сделано', 'выполнено', 'выполненные', 'сделанные', 'готовые', 'erledigte', 'erledigt', 'done'],
  ideas: ['идеи', 'мои идеи', 'ideen', 'ideas'],
  reviews: ['отзывы', 'bewertungen', 'reviews'],
  stats: ['сводка', 'статистика', 'итоги', 'übersicht', 'statistik', 'stats'],
};
// Первое слово сообщения → действие, остальное — аргумент
const PREFIXES = {
  task: ['задача', 'задачу', 'задачка', 'таск', 'добавь', 'добавить', 'task', 'aufgabe', 'todo'],
  urgent: ['срочно', 'важно', 'срочная', 'важная', 'dringend', 'wichtig', 'urgent'],
  idea: ['идея', 'идею', 'идейка', 'idea', 'idee'],
  remind: ['напомни', 'напомнить', 'напоминание', 'erinnere', 'erinnern', 'erinnerung', 'remind'],
  done: ['готово', 'выполнено', 'выполнил', 'выполнила', 'сделал', 'сделала', 'сделано', 'закрыть', 'закрой', 'erledigt', 'fertig', 'done'],
  delete: ['удалить', 'удали', 'löschen', 'lösche', 'delete'],
  move: ['перенести', 'перенеси', 'отложить', 'отложи', 'verschieben', 'verschiebe', 'move'],
  find: ['найти', 'найди', 'поиск', 'искать', 'suche', 'suchen', 'finde', 'find'],
};
// Старые команды со слешем продолжают работать
const SLASH = { start: 'help', help: 'help', tasks: 'tasks', today: 'today', ideas: 'ideas', reviews: 'reviews', stats: 'stats', add: 'task', task: 'task', idea: 'idea' };

const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').replace(/[\s!?.…,;:]+$/, '').trim();
const PHRASE_MAP = new Map();
for (const [action, list] of Object.entries(PHRASES)) for (const p of list) PHRASE_MAP.set(norm(p), action);
const PREFIX_MAP = new Map();
for (const [action, list] of Object.entries(PREFIXES)) for (const w of list) PREFIX_MAP.set(norm(w), action);
const PREFIX_RE = new RegExp(`^(${[...PREFIX_MAP.keys()].sort((a, b) => b.length - a.length).join('|')})(?=$|[\\s:.,;!—–-])[\\s:.,;!—–-]*([\\s\\S]*)$`, 'iu');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const short = (s, n = 40) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

const DEFAULTS = {
  botToken: '', botUsername: '', botName: '',
  adminChatId: null, adminName: '', adminUsername: '', linkedAt: null,
  linkCode: null, linkCodeExp: 0, ownerUsername: '',
  lang: 'ru',
  lastDigest: null,
  pinnedHelpId: null, helpVersion: '',
};
const NOTIFY_DEFAULTS = { reviews: true, reminders: true, digest: true, digestHour: 9 };

// Настройки бота в db.json. Объект дополняется на месте — ссылки на него остаются живыми.
function tg() {
  const state = db.load();
  const t = state.telegram || (state.telegram = {});
  for (const [k, v] of Object.entries(DEFAULTS)) if (!(k in t)) t[k] = v;
  t.notify = t.notify || {};
  for (const [k, v] of Object.entries(NOTIFY_DEFAULTS)) if (!(k in t.notify)) t.notify[k] = v;
  return t;
}

const dict = () => TEXT[tg().lang] || TEXT.ru;
function tr(key, vars = {}) {
  return (dict()[key] || TEXT.ru[key] || key).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const endOfDay = (d) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// «сегодня, 15:00», «завтра, 09:30», «пт, 25 дек., 10:00»
function humanWhen(iso) {
  const d = new Date(iso);
  const locale = tg().lang === 'de' ? 'de-DE' : 'ru-RU';
  const time = d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const diff = Math.round((startOfDay(d) - startOfDay(new Date())) / 86400000);
  if (diff === 0) return `${tr('today')}, ${time}`;
  if (diff === 1) return `${tr('tomorrow')}, ${time}`;
  if (diff === -1) return `${tr('yesterday')}, ${time}`;
  const sameYear = d.getFullYear() === new Date().getFullYear();
  const day = d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
  return `${day}, ${time}`;
}

/* ---------- Telegram Bot API ---------- */
class TelegramError extends Error {
  constructor(status, description) {
    super(description || `telegram ${status}`);
    this.status = status;
  }
}

async function callApi(token, method, params = {}, signal) {
  // В адресе есть токен — его нельзя писать в логи, поэтому ошибки содержат только метод
  let res;
  try {
    res = await fetch(`${API_BASE}/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new TelegramError(0, 'network');
  }
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new TelegramError(data.error_code || res.status, data.description);
  return data.result;
}

/* ---------- Состояние опроса ---------- */
const runtime = {
  token: null,       // токен, с которым сейчас идёт опрос
  controller: null,  // AbortController текущего запроса getUpdates
  running: false,
  error: null,       // 'unauthorized' | 'conflict' | 'network' | null
  offset: 0,
  loopId: 0,
};

function status() {
  const t = tg();
  return {
    hasToken: Boolean(t.botToken),
    running: runtime.running && !runtime.error,
    error: runtime.error,
    botUsername: t.botUsername,
    botName: t.botName,
  };
}

/** Проверить токен через getMe. Возвращает { username, name } или бросает TelegramError. */
async function verifyToken(token) {
  const me = await callApi(token, 'getMe');
  return { username: me.username || '', name: me.first_name || '' };
}

function restart() {
  runtime.loopId += 1;
  if (runtime.controller) runtime.controller.abort();
  runtime.controller = null;
  runtime.running = false;
  runtime.error = null;
  runtime.offset = 0;
  const token = tg().botToken;
  runtime.token = token || null;
  if (token) pollLoop(runtime.loopId, token);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function pollLoop(id, token) {
  let backoff = 2000;
  let webhookCleared = false;
  // Быстрая проверка связи: getUpdates висит до 25 секунд, а статус нужен сразу
  while (id === runtime.loopId) {
    try {
      await callApi(token, 'getMe');
      if (id !== runtime.loopId) return;
      runtime.running = true;
      runtime.error = null;
      syncCommands();
      break;
    } catch (err) {
      if (id !== runtime.loopId) return;
      if (err.status === 401 || err.status === 404) { runtime.error = 'unauthorized'; return; }
      runtime.error = 'network';
      await sleep(backoff);
      backoff = Math.min(backoff * 2, 60000);
    }
  }
  backoff = 2000;
  while (id === runtime.loopId) {
    runtime.controller = new AbortController();
    try {
      const updates = await callApi(token, 'getUpdates', {
        offset: runtime.offset, timeout: POLL_TIMEOUT, allowed_updates: ['message', 'callback_query'],
      }, runtime.controller.signal);
      if (id !== runtime.loopId) return;
      runtime.running = true;
      runtime.error = null;
      backoff = 2000;
      for (const u of updates) {
        runtime.offset = u.update_id + 1;
        try { await handleUpdate(token, u); } catch (err) { console.error('Telegram: ошибка обработки:', err.message); }
      }
    } catch (err) {
      if (id !== runtime.loopId || err.name === 'AbortError') return;
      if (err.status === 401 || err.status === 404) {
        // Токен отозван или неверный — ждём, пока админ сохранит новый
        runtime.error = 'unauthorized';
        runtime.running = false;
        return;
      }
      if (err.status === 409 && !webhookCleared) {
        // У бота настроен webhook — getUpdates с ним не работает
        webhookCleared = true;
        await callApi(token, 'deleteWebhook').catch(() => {});
        continue;
      }
      runtime.error = err.status === 409 ? 'conflict' : 'network';
      await sleep(backoff);
      backoff = Math.min(backoff * 2, 60000);
    }
  }
}

/**
 * Профиль бота на языке бота: убираем меню «/» (всё теперь словами),
 * обновляем описание и, если шпаргалка устарела, присылаем и закрепляем новую.
 */
function syncCommands() {
  const t = tg();
  if (!t.botToken) return;
  const token = t.botToken;
  callApi(token, 'deleteMyCommands').catch(() => {});
  callApi(token, 'setMyShortDescription', { short_description: tr('short') }).catch(() => {});
  callApi(token, 'setMyDescription', { description: tr('about') }).catch(() => {});
  ensureCheatSheet(token).catch(() => {});
}

/* ---------- Отправка ---------- */
async function send(text, extra = {}) {
  const t = tg();
  if (!t.botToken || !t.adminChatId) return false;
  try {
    await callApi(t.botToken, 'sendMessage', {
      chat_id: t.adminChatId, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra,
    });
    return true;
  } catch (err) {
    console.error('Telegram: не удалось отправить сообщение:', err.message);
    return false;
  }
}

/* ---------- Безопасность входа в админку ---------- */
const SEC_TEXT = {
  ru: {
    setupKey: '🔐 <b>Регистрация администратора</b>\nКлюч для первой регистрации на сайте:\n<code>{key}</code>\n\nЕсли регистрацию начали не вы — ничего не делайте: без ключа зарегистрироваться нельзя.',
    registered: '👤 Администратор «{login}» зарегистрирован.\n{who}',
    loginCode: '🔐 Код для входа в админку: <code>{code}</code>\n{who}\nДействует 5 минут. Если входите не вы — нажмите «Это не я» и смените пароль.',
    loginOk: '✅ Вход в админку\n{who}',
    locked: '⚠️ Несколько неверных паролей подряд — вход в админку закрыт на {min} мин.\n{who}',
    pwChanged: '🔑 Пароль администратора изменён, остальные сессии завершены.\n{who}',
    tfaOff: '⚠️ Подтверждение входа через Telegram выключено.\n{who}',
    tfaOn: '🔐 Подтверждение входа через Telegram включено.',
    btnDeny: '🚫 Это не я',
    btnKill: '🚫 Не я — завершить все сессии',
    denied: '🚫 Вход отклонён. Вход в админку закрыт на 30 минут — смените пароль.',
    killed: '🚫 Все сессии завершены: {n}. Если это были не вы — смените пароль.',
    gone: 'Этот запрос уже неактуален.',
  },
  de: {
    setupKey: '🔐 <b>Administrator-Registrierung</b>\nSchlüssel für die erste Registrierung auf der Website:\n<code>{key}</code>\n\nWenn Sie die Registrierung nicht gestartet haben, tun Sie nichts: Ohne Schlüssel ist keine Registrierung möglich.',
    registered: '👤 Administrator „{login}“ registriert.\n{who}',
    loginCode: '🔐 Code für die Anmeldung: <code>{code}</code>\n{who}\nGültig für 5 Minuten. Wenn Sie das nicht sind, tippen Sie „Das bin ich nicht“ und ändern Sie das Passwort.',
    loginOk: '✅ Anmeldung im Admin-Bereich\n{who}',
    locked: '⚠️ Mehrere falsche Passwörter – die Anmeldung ist für {min} Min. gesperrt.\n{who}',
    pwChanged: '🔑 Das Administrator-Passwort wurde geändert, andere Sitzungen wurden beendet.\n{who}',
    tfaOff: '⚠️ Bestätigung der Anmeldung über Telegram ist ausgeschaltet.\n{who}',
    tfaOn: '🔐 Bestätigung der Anmeldung über Telegram ist eingeschaltet.',
    btnDeny: '🚫 Das bin ich nicht',
    btnKill: '🚫 Nicht ich – alle Sitzungen beenden',
    denied: '🚫 Anmeldung abgelehnt. Die Anmeldung ist 30 Minuten gesperrt – ändern Sie das Passwort.',
    killed: '🚫 Alle Sitzungen beendet: {n}. Wenn Sie das nicht waren, ändern Sie das Passwort.',
    gone: 'Diese Anfrage ist nicht mehr aktuell.',
  },
};

function secText(key, vars = {}) {
  const d = SEC_TEXT[tg().lang] || SEC_TEXT.ru;
  return (d[key] || SEC_TEXT.ru[key] || key).replace(/\{(\w+)\}/g, (_, k) => esc(vars[k] ?? ''));
}

// Бот привязан и работает — можно присылать коды входа
function securityReady() {
  const t = tg();
  return Boolean(t.botToken && t.adminChatId && runtime.running && !runtime.error);
}

// buttons: [[{ key, data }]] — подписи берутся из SEC_TEXT
function sendSecurity(key, vars = {}, buttons = null) {
  const extra = buttons
    ? { reply_markup: { inline_keyboard: buttons.map((row) => row.map((b) => ({ text: secText(b.key), callback_data: b.data }))) } }
    : {};
  return send(secText(key, vars), extra);
}

let securityHandler = null;
const onSecurity = (fn) => { securityHandler = fn; };

const reply = (token, chatId, text, extra = {}) =>
  callApi(token, 'sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true, ...extra });

// Постоянные кнопки под полем ввода — нажатие просто отправляет это слово
const keyboard = () => ({
  keyboard: dict().kb.map((row) => row.map((text) => ({ text }))),
  resize_keyboard: true,
  is_persistent: true,
});

// Шпаргалка с кнопками; pin — закрепить её в чате (старую открепляем)
async function sendCheatSheet(token, chatId, pin) {
  const msg = await reply(token, chatId, tr('help'), { reply_markup: keyboard() });
  if (!pin || !msg?.message_id) return;
  const t = tg();
  if (t.pinnedHelpId) await callApi(token, 'unpinChatMessage', { chat_id: chatId, message_id: t.pinnedHelpId }).catch(() => {});
  await callApi(token, 'pinChatMessage', { chat_id: chatId, message_id: msg.message_id, disable_notification: true }).catch(() => {});
  t.pinnedHelpId = msg.message_id;
  t.helpVersion = `${HELP_VERSION}:${t.lang}`;
  db.save();
}

async function ensureCheatSheet(token) {
  const t = tg();
  if (!t.adminChatId || t.helpVersion === `${HELP_VERSION}:${t.lang}`) return;
  t.helpVersion = `${HELP_VERSION}:${t.lang}`; // сразу, чтобы не прислать дважды
  db.save();
  await sendCheatSheet(token, t.adminChatId, true);
}

/* ---------- Пользователи бота ---------- */
function rememberUser(from, isAdmin) {
  const state = db.load();
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ');
  let user = state.users.find((u) => u.telegramId === from.id);
  if (!user) {
    user = { id: db.newId(), telegramId: from.id, linkedAt: new Date().toISOString() };
    state.users.push(user);
  }
  Object.assign(user, { name, telegramUsername: from.username || '', isAdmin: Boolean(isAdmin), lastSeenAt: new Date().toISOString() });
  db.save();
}

/* ---------- Привязка чата администратора ---------- */
function createLinkCode() {
  const t = tg();
  t.linkCode = crypto.randomBytes(6).toString('base64url'); // 8 символов, подходит для /start
  t.linkCodeExp = Date.now() + LINK_CODE_TTL;
  db.save();
  return { code: t.linkCode, expiresAt: new Date(t.linkCodeExp).toISOString() };
}

function unlink() {
  const t = tg();
  const state = db.load();
  state.users.forEach((u) => { if (u.telegramId === t.adminChatId) u.isAdmin = false; });
  Object.assign(t, {
    adminChatId: null, adminName: '', adminUsername: '', linkedAt: null,
    linkCode: null, linkCodeExp: 0, ownerUsername: '',
    pinnedHelpId: null, helpVersion: '',
  });
  db.save();
}

const normUsername = (u) => String(u || '').trim().replace(/^@/, '').toLowerCase();
const isOwnerUsername = (u) => Boolean(tg().ownerUsername) && normUsername(u) === tg().ownerUsername;

// Запомнить чат владельца (в личке chat.id совпадает с id пользователя)
function linkChat(from, chatId) {
  const t = tg();
  const state = db.load();
  state.users.forEach((u) => { u.isAdmin = u.telegramId === from.id; });
  Object.assign(t, {
    adminChatId: chatId,
    adminName: [from.first_name, from.last_name].filter(Boolean).join(' ') || from.username || '',
    adminUsername: from.username || '',
    linkedAt: new Date().toISOString(),
    linkCode: null, linkCodeExp: 0,
    lastDigest: dayKey(), // первая утренняя сводка — завтра, а не сразу после привязки
    helpVersion: `${HELP_VERSION}:${t.lang}`, // шпаргалку пришлём сами сразу после приветствия
  });
  db.save();
  rememberUser(from, true);
}

/**
 * Владелец по нику из Telegram. Если этот человек уже писал боту — привязываем сразу
 * и шлём приветствие; иначе привяжем, как только он напишет.
 * Возвращает 'linked' | 'waiting'.
 */
async function setOwner(username) {
  const t = tg();
  const name = normUsername(username);
  t.ownerUsername = name;
  t.linkCode = null;
  t.linkCodeExp = 0;
  db.save();
  const known = db.load().users.find((u) => normUsername(u.telegramUsername) === name);
  if (!known) return 'waiting';
  linkChat({ id: known.telegramId, first_name: known.name, username: known.telegramUsername }, known.telegramId);
  await send(tr('welcome'));
  await sendCheatSheet(t.botToken, known.telegramId, true).catch(() => {});
  return 'linked';
}

function codeMatches(code) {
  const t = tg();
  if (!t.linkCode || Date.now() > t.linkCodeExp || typeof code !== 'string') return false;
  const a = Buffer.from(code);
  const b = Buffer.from(t.linkCode);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ---------- Списки ---------- */
const dueMs = (x) => (x.due ? Date.parse(x.due) : Infinity);
const openTasks = () => db.load().tasks.filter((x) => x.status === 'open').sort((a, b) => dueMs(a) - dueMs(b));
const todayTasks = () => openTasks().filter((x) => x.due && dueMs(x) <= endOfDay(new Date()).getTime());
const LISTS = {
  tasks: () => ['tasksTitle', openTasks(), 'noTasks'],
  today: () => ['todayTitle', todayTasks(), 'noToday'],
  tomorrow: () => {
    const from = startOfDay(addDays(new Date(), 1)).getTime();
    const to = endOfDay(addDays(new Date(), 1)).getTime();
    return ['tomorrowTitle', openTasks().filter((x) => dueMs(x) >= from && dueMs(x) <= to), 'noTomorrow'];
  },
  week: () => {
    const to = endOfDay(addDays(new Date(), 6)).getTime();
    return ['weekTitle', openTasks().filter((x) => x.due && dueMs(x) <= to), 'noWeek'];
  },
  overdue: () => ['overdueTitle', openTasks().filter((x) => dueMs(x) < Date.now()), 'noOverdue'],
  doneList: () => ['doneTitle', db.load().tasks.filter((x) => x.status === 'done')
    .sort((a, b) => Date.parse(b.updatedAt || 0) - Date.parse(a.updatedAt || 0)), 'noDone'],
};

// Номера в последнем показанном списке: «Готово 2» = вторая задача из него
let lastList = [];

function taskLine(x, i) {
  const late = x.status === 'open' && x.due && dueMs(x) < Date.now();
  const due = x.due ? ` — ${late ? '⚠️ ' + tr('overdue') + ', ' : ''}${esc(humanWhen(x.due))}` : '';
  const mark = x.status === 'done' ? '✓ ' : x.priority === 'high' ? '🔴 ' : x.priority === 'low' ? '⚪ ' : '';
  return `${i + 1}. ${mark}${esc(x.title)}${due}`;
}

function taskList(titleKey, list, emptyKey) {
  if (!list.length) return { text: tr(emptyKey) };
  const shown = list.slice(0, MAX_LIST);
  lastList = shown.map((x) => x.id);
  const lines = shown.map(taskLine);
  if (list.length > MAX_LIST) lines.push(tr('more', { n: list.length - MAX_LIST }));
  const open = shown.filter((x) => x.status === 'open');
  return {
    text: `${tr(titleKey, { n: list.length })}\n\n${lines.join('\n')}\n\n${tr('listTip')}`,
    extra: open.length ? { reply_markup: { inline_keyboard: open.map((x) => [{ text: tr('doneBtn', { title: short(x.title, 32) }), callback_data: `done:${x.id}` }]) } } : {},
  };
}

const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const reviewMessage = (r) => ({
  text: tr('newReview', { name: esc(r.name), stars: stars(r.rating), text: esc(r.text) }),
  extra: { reply_markup: { inline_keyboard: [[{ text: tr('approve'), callback_data: `rv:a:${r.id}` }, { text: tr('hide'), callback_data: `rv:h:${r.id}` }]] } },
});

function summary() {
  const { tasks, reviews, ideas } = db.load();
  const now = Date.now();
  return tr('stats', {
    open: tasks.filter((x) => x.status === 'open').length,
    today: todayTasks().length,
    done: tasks.filter((x) => x.status === 'done').length,
    overdue: tasks.filter((x) => x.status === 'open' && x.due && Date.parse(x.due) < now).length,
    ideas: ideas.length,
    pending: reviews.filter((r) => r.status === 'pending').length,
  });
}

/* ---------- Изменение задач ---------- */
const lower = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е');

/** Номер(а) из последнего списка или часть названия → { tasks } | { many } | { error } */
function resolveTasks(query) {
  const q = query.trim();
  if (/^\d+(?:[\s,]+\d+)*$/.test(q)) {
    const base = lastList.length ? lastList : openTasks().slice(0, MAX_LIST).map((x) => x.id);
    const all = db.load().tasks;
    const found = [];
    for (const n of q.split(/[\s,]+/).map(Number)) {
      const task = all.find((x) => x.id === base[n - 1]);
      if (!task) return { error: tr('badNumber', { n }) };
      if (!found.includes(task)) found.push(task);
    }
    return { tasks: found };
  }
  const needle = lower(q);
  const matches = openTasks().filter((x) => lower(x.title).includes(needle));
  if (!matches.length) return { error: tr('notFound', { q: esc(short(q, 60)) }) };
  const exact = matches.filter((x) => lower(x.title) === needle);
  if (exact.length === 1) return { tasks: exact };
  if (matches.length === 1) return { tasks: matches };
  return { many: matches.slice(0, 8) };
}

function setDue(task, date) {
  task.due = date.toISOString();
  delete task.remindedFor;
  // Срок меньше чем через час — напоминаем ровно в срок, иначе как обычно, за час
  if (date.getTime() - Date.now() <= REMIND_BEFORE) task.remindAt = task.due;
  else delete task.remindAt;
  task.updatedAt = new Date().toISOString();
}

function markDone(task) {
  task.status = 'done';
  task.updatedAt = new Date().toISOString();
}

/** Текст после «Задача …»: срочность и срок из первой строки, остальные строки — описание. */
function createTask(content, { high = false, remind = false } = {}) {
  const [first, ...more] = content.replace(/\r/g, '').split('\n');
  const p = parsePriority(first);
  const w = parseWhen(p.rest);
  const title = w.rest || p.rest || first.trim();
  const due = w.date;
  const remindAt = due && (remind || due.getTime() - Date.now() <= REMIND_BEFORE) ? due : null;
  return items.addTask([title, ...more].join('\n'), {
    source: 'telegram', due, remindAt, priority: high || p.high ? 'high' : 'medium',
  });
}

function addedMessage(task, remind) {
  const undo = { reply_markup: { inline_keyboard: [[{ text: tr('undoBtn'), callback_data: `un:${task.id}` }]] } };
  if (remind) return { text: tr('reminderSet', { when: esc(humanWhen(task.due)), title: esc(task.title) }), extra: undo };
  const lines = [tr('added', { title: esc(task.title) })];
  if (task.due) lines.push(tr('dueLine', { when: esc(humanWhen(task.due)) }));
  if (task.priority === 'high') lines.push(tr('highLine'));
  return { text: lines.join('\n'), extra: undo };
}

/* ---------- Обработка входящих ---------- */
async function handleUpdate(token, update) {
  if (update.callback_query) return handleCallback(token, update.callback_query);
  const msg = update.message;
  if (!msg || !msg.chat || msg.chat.type !== 'private' || !msg.from) return;
  const t = tg();
  const chatId = msg.chat.id;
  const text = (msg.text || '').trim();
  const [rawCmd, ...rest] = text.split(/\s+/);
  const cmd = rawCmd.startsWith('/') ? rawCmd.slice(1).split('@')[0].toLowerCase() : '';
  const arg = rest.join(' ').trim();

  // Привязка: /start <код из админки>
  if (cmd === 'start' && arg && codeMatches(arg)) {
    linkChat(msg.from, chatId);
    await reply(token, chatId, tr('welcome'));
    return sendCheatSheet(token, chatId, true);
  }

  // Привязка по нику: владелец указан в админке и написал боту
  if (isOwnerUsername(msg.from.username) && t.adminChatId !== chatId) {
    linkChat(msg.from, chatId);
    await reply(token, chatId, tr('welcome'));
    await sendCheatSheet(token, chatId, true);
    if (cmd === 'start' || cmd === 'help' || !text) return null;
    // иначе продолжаем: первое же сообщение («Задача …») тоже обработаем
  }

  const isAdmin = t.adminChatId === chatId;
  rememberUser(msg.from, isAdmin);
  if (!isAdmin) return reply(token, chatId, cmd === 'start' && arg ? tr('badCode') : tr('notAdmin'));
  if (!text) return reply(token, chatId, tr('unknown'));

  // Старые команды со слешем
  if (cmd) {
    const action = SLASH[cmd];
    if (!action) return reply(token, chatId, tr('unknown'));
    return run(token, chatId, action, text.replace(/^\/\S+[ \t]*/, '').trim());
  }

  // Сообщение целиком — команда («Сегодня», «Задачи», «Сводка»…)
  const phrase = PHRASE_MAP.get(norm(text));
  if (phrase) return run(token, chatId, phrase, '');

  // Первое слово — команда («Задача …», «Готово 2», «Перенести …»)
  const m = text.match(PREFIX_RE);
  if (m) return run(token, chatId, PREFIX_MAP.get(norm(m[1])), m[2].trim());

  // Без команды — спрашиваем, куда сохранить
  const key = rememberDraft(text);
  return reply(token, chatId, tr('choose', { text: esc(short(text, 300)) }), {
    reply_markup: { inline_keyboard: [[
      { text: tr('asTask'), callback_data: `as:t:${key}` },
      { text: tr('asIdea'), callback_data: `as:i:${key}` },
    ]] },
  });
}

async function run(token, chatId, action, arg) {
  const say = (text, extra) => reply(token, chatId, text, extra);

  if (LISTS[action]) {
    const m = taskList(...LISTS[action]());
    return say(m.text, m.extra);
  }

  switch (action) {
    case 'help':
      return sendCheatSheet(token, chatId, false);
    case 'pin':
      return sendCheatSheet(token, chatId, true);
    case 'menu':
      return say(tr('menu'), { reply_markup: keyboard() });

    case 'task':
    case 'urgent':
    case 'remind': {
      if (!arg) return say(tr(action === 'remind' ? 'remindHint' : 'taskHint'));
      if (action === 'remind' && !parseWhen(arg.split('\n')[0]).date) return say(tr('remindHint'));
      const task = createTask(arg, { high: action === 'urgent', remind: action === 'remind' });
      const m = addedMessage(task, action === 'remind');
      return say(m.text, m.extra);
    }

    case 'idea': {
      if (!arg) return say(tr('ideaHint'));
      const idea = items.addIdea(arg, { source: 'telegram' });
      return say(tr('ideaAdded', { text: esc(short(idea.text, 500)) }));
    }

    case 'ideas': {
      const all = db.load().ideas;
      if (!all.length) return say(tr('noIdeas'));
      const list = all.slice(0, MAX_LIST);
      const lines = list.map((x, i) => `${i + 1}. ${esc(short(x.text.replace(/\s+/g, ' '), 120))}`);
      return say(`${tr('ideasTitle', { n: all.length })}\n\n${lines.join('\n')}`, {
        reply_markup: { inline_keyboard: list.map((x) => [{ text: tr('toTaskBtn', { title: short(x.text.replace(/\s+/g, ' '), 32) }), callback_data: `it:${x.id}` }]) },
      });
    }

    case 'reviews': {
      const pending = db.load().reviews.filter((r) => r.status === 'pending').slice(0, MAX_LIST);
      if (!pending.length) return say(tr('noReviews'));
      for (const r of pending) {
        const m = reviewMessage(r);
        await say(m.text, m.extra);
      }
      return null;
    }

    case 'stats':
      return say(summary());

    case 'done': {
      if (!arg) return say(tr('doneHint'));
      const r = resolveTasks(arg);
      if (r.error) return say(r.error);
      if (r.many) return say(tr('pickDone'), pickKeyboard(r.many, (x) => `done:${x.id}`, '✓ '));
      const lines = r.tasks.map((x) => {
        if (x.status === 'done') return tr('alreadyDone', { title: esc(x.title) });
        markDone(x);
        return tr('taskDone', { title: esc(x.title) });
      });
      db.save();
      return say(lines.join('\n'));
    }

    case 'delete': {
      if (!arg) return say(tr('deleteHint'));
      const r = resolveTasks(arg);
      if (r.error) return say(r.error);
      if (r.many) return say(tr('pickDelete'), pickKeyboard(r.many, (x) => `dy:${x.id}`, '🗑 '));
      for (const x of r.tasks) {
        await say(tr('confirmDelete', { title: esc(x.title) }), {
          reply_markup: { inline_keyboard: [[{ text: tr('deleteBtn'), callback_data: `dy:${x.id}` }, { text: tr('cancelBtn'), callback_data: 'no' }]] },
        });
      }
      return null;
    }

    case 'move': {
      if (!arg) return say(tr('moveHint'));
      const w = parseWhen(arg);
      if (!w.date) return say(tr('moveWhen'));
      const target = w.rest.replace(/\s+(на|auf|zum|für|to|on)$/i, '').trim();
      if (!target) return say(tr('moveHint'));
      const r = resolveTasks(target);
      if (r.error) return say(r.error);
      const when = humanWhen(w.date);
      if (r.many) {
        const stamp = w.date.getTime().toString(36);
        return say(tr('pickMove', { when: esc(when) }), pickKeyboard(r.many, (x) => `mv:${x.id}:${stamp}`, '📅 '));
      }
      for (const x of r.tasks) setDue(x, w.date);
      db.save();
      return say(r.tasks.map((x) => tr('moved', { title: esc(x.title), when: esc(when) })).join('\n'));
    }

    case 'find': {
      if (!arg) return say(tr('findHint'));
      const needle = lower(arg);
      const state = db.load();
      const tasks = state.tasks
        .filter((x) => lower(`${x.title}\n${x.description || ''}`).includes(needle))
        .sort((a, b) => (a.status === b.status ? dueMs(a) - dueMs(b) : a.status === 'open' ? -1 : 1))
        .slice(0, MAX_LIST);
      const ideas = state.ideas.filter((x) => lower(x.text).includes(needle)).slice(0, 5);
      if (!tasks.length && !ideas.length) return say(tr('nothingFound', { q: esc(short(arg, 60)) }));
      const parts = [tr('found', { q: esc(short(arg, 60)) })];
      if (tasks.length) {
        lastList = tasks.map((x) => x.id);
        parts.push(tasks.map(taskLine).join('\n'));
      }
      if (ideas.length) parts.push(`${tr('foundIdeas')}\n${ideas.map((x) => `💡 ${esc(short(x.text.replace(/\s+/g, ' '), 120))}`).join('\n')}`);
      return say(parts.join('\n\n'));
    }

    default:
      return say(tr('unknown'));
  }
}

const pickKeyboard = (list, data, icon) => ({
  reply_markup: { inline_keyboard: [...list.map((x) => [{ text: icon + short(x.title, 40), callback_data: data(x) }]), [{ text: tr('cancelBtn'), callback_data: 'no' }]] },
});

// Тексты без ключевого слова ждут выбора «В задачи / В идеи» (в памяти, последние 50)
const drafts = new Map();
function rememberDraft(text) {
  const key = crypto.randomBytes(6).toString('base64url');
  drafts.set(key, text);
  if (drafts.size > 50) drafts.delete(drafts.keys().next().value);
  return key;
}

async function handleCallback(token, q) {
  const t = tg();
  const answer = (text) => callApi(token, 'answerCallbackQuery', { callback_query_id: q.id, text }).catch(() => {});
  if (!q.message || q.message.chat.id !== t.adminChatId) return answer(tr('notAdmin'));
  const data = String(q.data || '');
  const state = db.load();
  const chat = { chat_id: q.message.chat.id, message_id: q.message.message_id };
  const edit = (body, extra = {}) => callApi(token, 'editMessageText', { ...chat, parse_mode: 'HTML', text: body, ...extra }).catch(() => {});
  const dropRow = () => {
    // Убираем строку с нажатой кнопкой из сообщения
    const keyboard = (q.message.reply_markup?.inline_keyboard || []).filter((row) => !row.some((b) => b.callback_data === data));
    return callApi(token, 'editMessageReplyMarkup', { ...chat, reply_markup: { inline_keyboard: keyboard } }).catch(() => {});
  };
  const findTask = (id) => state.tasks.find((x) => x.id === id);

  // Кнопки из сообщений о входе в админку
  if (data.startsWith('sec:')) {
    const result = securityHandler ? await securityHandler(data) : null;
    const line = result ? secText(result.key, result.vars) : secText('gone');
    await edit(`${esc(q.message.text || '')}\n\n<b>${line}</b>`, { reply_markup: { inline_keyboard: [] } });
    return answer('');
  }

  if (data === 'no') {
    await edit(tr('cancelled'));
    return answer(tr('cancelled'));
  }

  if (data.startsWith('done:')) {
    const task = findTask(data.slice(5));
    if (!task || task.status === 'done') return answer(tr('taskGone'));
    markDone(task);
    db.save();
    await dropRow();
    return answer(tr('taskDone', { title: short(task.title, 60) }));
  }

  // Удаление: подтверждение или выбор из найденных
  if (data.startsWith('dy:')) {
    const task = findTask(data.slice(3));
    if (!task) { await edit(tr('taskGone')); return answer(tr('taskGone')); }
    state.tasks = state.tasks.filter((x) => x !== task);
    db.save();
    await edit(tr('deleted', { title: esc(task.title) }));
    return answer(tr('deleted', { title: short(task.title, 60) }));
  }

  // «Отменить» под только что добавленной задачей
  if (data.startsWith('un:')) {
    const task = findTask(data.slice(3));
    if (!task) { await edit(tr('taskGone')); return answer(tr('taskGone')); }
    state.tasks = state.tasks.filter((x) => x !== task);
    db.save();
    await edit(tr('undone', { title: esc(task.title) }));
    return answer(tr('undone', { title: short(task.title, 60) }));
  }

  const mv = data.match(/^mv:(.+):([0-9a-z]+)$/);
  if (mv) {
    const task = findTask(mv[1]);
    if (!task || task.status !== 'open') { await edit(tr('taskGone')); return answer(tr('taskGone')); }
    const date = new Date(parseInt(mv[2], 36));
    setDue(task, date);
    db.save();
    await edit(tr('moved', { title: esc(task.title), when: esc(humanWhen(date)) }));
    return answer('📅');
  }

  // Напоминание: «+1 час» — напомнить ещё раз, «Завтра» — перенести срок на завтра
  const sn = data.match(/^sn:([hd]):(.+)$/);
  if (sn) {
    const task = findTask(sn[2]);
    if (!task || task.status !== 'open') { await edit(tr('taskGone')); return answer(tr('taskGone')); }
    let note;
    if (sn[1] === 'h') {
      task.remindAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      note = tr('snoozed', { when: esc(humanWhen(task.remindAt)) });
    } else {
      const base = task.due ? new Date(task.due) : null;
      const next = addDays(startOfDay(new Date()), 1);
      if (base) next.setHours(base.getHours(), base.getMinutes(), 0, 0);
      else next.setHours(DEFAULT_HOUR, 0, 0, 0);
      task.due = next.toISOString();
      task.remindAt = task.due;
      note = tr('postponed', { when: esc(humanWhen(task.due)) });
    }
    task.updatedAt = new Date().toISOString();
    db.save();
    await edit(`${tr('remind', { title: esc(task.title), when: esc(humanWhen(task.due || task.remindAt)) })}\n\n<i>${note}</i>`);
    return answer(note.replace(/<[^>]+>/g, ''));
  }

  const as = data.match(/^as:([ti]):(.+)$/);
  if (as) {
    const text = drafts.get(as[2]);
    if (!text) { await edit(tr('expired')); return answer(tr('expired')); }
    drafts.delete(as[2]);
    if (as[1] === 't') {
      const task = createTask(text);
      const m = addedMessage(task, false);
      await edit(m.text, m.extra);
      return answer(tr('added', { title: short(task.title, 60) }).replace(/<[^>]+>/g, ''));
    }
    const idea = items.addIdea(text, { source: 'telegram' });
    await edit(tr('ideaAdded', { text: esc(short(idea.text, 500)) }));
    return answer('💡');
  }

  if (data.startsWith('it:')) {
    const task = items.ideaToTask(data.slice(3));
    if (!task) return answer(tr('ideaGone'));
    await dropRow();
    return answer(tr('ideaToTask', { title: short(task.title, 60) }));
  }

  const rv = data.match(/^rv:([ah]):(.+)$/);
  if (rv) {
    const review = state.reviews.find((r) => r.id === rv[2]);
    if (!review) return answer(tr('reviewGone'));
    review.status = rv[1] === 'a' ? 'approved' : 'hidden';
    db.save();
    const label = tr(rv[1] === 'a' ? 'approved' : 'hidden');
    await edit(`${reviewMessage(review).text}\n\n<i>${label}</i>`);
    return answer(label);
  }
  return answer('');
}

/* ---------- Уведомления ---------- */
function notifyReview(review) {
  if (!tg().notify.reviews) return;
  const m = reviewMessage(review);
  send(m.text, m.extra);
}

const sendTest = () => send(tr('test'));

const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

async function tick() {
  const t = tg();
  if (!t.botToken || !t.adminChatId || runtime.error === 'unauthorized') return;
  const state = db.load();
  const now = Date.now();

  if (t.notify.reminders) {
    for (const task of state.tasks) {
      if (task.status !== 'open') continue;
      // Точное время («Напомни …», «+1 час») или обычное — за час до срока
      const key = task.remindAt || task.due;
      if (!key || task.remindedFor === key) continue;
      const due = task.remindAt ? Date.parse(task.remindAt) : Date.parse(task.due);
      const ready = task.remindAt
        ? due <= now && due > now - 6 * 60 * 60 * 1000
        : due - now <= REMIND_BEFORE && due > now - 5 * 60 * 1000;
      if (!ready) continue;
      task.remindedFor = key; // помечаем до отправки, чтобы не слать дважды
      db.save();
      await send(tr('remind', { title: esc(task.title), when: esc(humanWhen(task.due || task.remindAt)) }), {
        reply_markup: { inline_keyboard: [[
          { text: tr('doneShort'), callback_data: `done:${task.id}` },
          { text: tr('snoozeHour'), callback_data: `sn:h:${task.id}` },
          { text: tr('snoozeDay'), callback_data: `sn:d:${task.id}` },
        ]] },
      });
    }
  }

  const today = dayKey();
  if (t.notify.digest && new Date().getHours() >= t.notify.digestHour && t.lastDigest !== today) {
    t.lastDigest = today;
    db.save();
    const list = todayTasks();
    const pending = state.reviews.filter((r) => r.status === 'pending').length;
    if (list.length || pending) {
      const lines = [tr('digest'), tr('digestTasks', { n: list.length })];
      if (pending) lines.push(tr('digestReviews', { n: pending }));
      const m = list.length ? taskList('todayTitle', list, 'noToday') : null;
      await send(lines.join('\n') + (m ? `\n\n${m.text.split('\n\n').slice(1).join('\n\n')}` : ''), m ? m.extra : {});
    }
  }
}

let timer = null;
function start() {
  tg();
  restart();
  if (!timer) timer = setInterval(() => tick().catch((err) => console.error('Telegram:', err.message)), 60 * 1000);
  setTimeout(() => tick().catch(() => {}), 5000);
}

module.exports = {
  start, restart, status, syncCommands, verifyToken, createLinkCode, unlink, setOwner, notifyReview, sendTest, settings: tg, tick,
  securityReady, sendSecurity, onSecurity,
  _internal: { resolveTasks, createTask, humanWhen, PHRASE_MAP, PREFIX_RE },
};
