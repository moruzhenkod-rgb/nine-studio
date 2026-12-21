// Разбор сроков из обычного текста (RU / DE):
//   «завтра в 15», «в пятницу», «до среды», «через 2 часа», «25.12 18:30», «25 декабря», «в 7 вечера»,
//   «morgen um 15», «am Freitag», «in 2 Stunden», «bis Montag».
// parseWhen(text) → { date: Date | null, rest: текст без найденных слов о сроке }

const DEFAULT_HOUR = 10; // если указан только день

const WEEKDAYS = [
  // [индекс getDay(), варианты RU (им./вин./род.), варианты DE]
  [1, ['понедельник', 'понедельника', 'пн'], ['montag']],
  [2, ['вторник', 'вторника', 'вт'], ['dienstag']],
  [3, ['среда', 'среду', 'среды', 'ср'], ['mittwoch']],
  [4, ['четверг', 'четверга', 'чт'], ['donnerstag']],
  [5, ['пятница', 'пятницу', 'пятницы', 'пт'], ['freitag']],
  [6, ['суббота', 'субботу', 'субботы', 'сб'], ['samstag']],
  [0, ['воскресенье', 'воскресенья', 'вс'], ['sonntag']],
];
const ABBR = new Set(['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']);

const MONTHS = [
  ['января', 'januar', 'jan'], ['февраля', 'februar', 'feb'], ['марта', 'märz', 'mär'], ['апреля', 'april', 'apr'],
  ['мая', 'mai'], ['июня', 'juni', 'jun'], ['июля', 'juli', 'jul'], ['августа', 'august', 'aug'],
  ['сентября', 'september', 'sep'], ['октября', 'oktober', 'okt'], ['ноября', 'november', 'nov'], ['декабря', 'dezember', 'dez'],
];

const B = '(?<![\\p{L}\\p{N}])'; // начало слова (работает и для кириллицы)
const E = '(?![\\p{L}\\p{N}])'; // конец слова

function startOfDay(d) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

function parseWhen(input, now = new Date()) {
  let text = ` ${String(input || '')} `;
  let day = null;      // Date (полночь) — выбранный день
  let time = null;     // { h, m }
  let exact = null;    // Date — «через 2 часа»
  let hasDayWord = false;

  const cut = (re, fn) => {
    const m = text.match(re);
    if (!m) return false;
    if (fn(m) === false) return false;
    text = text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length);
    return true;
  };

  // 1. «через 2 часа», «через полчаса», «in 3 Tagen», «in einer Stunde»
  const NUM = '(\\d+|пару|полчаса|час|минуту|день|неделю|einer|einem|einen|eine|halben)';
  cut(new RegExp(`${B}(?:через|in)\\s+${NUM}?\\s*(минут[уы]?|мин|час(?:а|ов)?|ч|д(?:ень|ня|ней)|сут(?:ки|ок)|недел(?:ю|и|ь)|minuten?|min|stunden?|std|tag(?:e|en)?|wochen?)?${E}`, 'iu'), (m) => {
    let [, n, unit] = m;
    n = (n || '').toLowerCase();
    unit = (unit || '').toLowerCase();
    if (n === 'полчаса') { exact = new Date(now.getTime() + 30 * 60000); return true; }
    if (!unit && ['час', 'минуту', 'день', 'неделю'].includes(n)) { unit = n; n = '1'; }
    if (n === 'halben' && /^stunde/.test(unit)) { exact = new Date(now.getTime() + 30 * 60000); return true; }
    if (!unit) return false;
    const count = /^\d+$/.test(n) ? Number(n) : n === 'пару' ? 2 : 1;
    const ms = /^(мин|minute|min)/.test(unit) ? 60000
      : /^(ч|час|stunde|std)/.test(unit) ? 3600000
        : /^(д|сут|tag)/.test(unit) ? 86400000
          : 7 * 86400000;
    if (ms >= 86400000) {
      // «через 3 дня» — день без точного времени
      day = startOfDay(addDays(now, Math.round((count * ms) / 86400000)));
      hasDayWord = true;
    } else {
      exact = new Date(now.getTime() + count * ms);
    }
    return true;
  });

  // 2. «сегодня / завтра / послезавтра», «heute / morgen / übermorgen» (с «до», «bis»)
  cut(new RegExp(`${B}(?:до\\s+|bis\\s+)?(послезавтра|übermorgen|сегодня|heute|завтра|morgen)${E}`, 'iu'), (m) => {
    const w = m[1].toLowerCase();
    const shift = w === 'послезавтра' || w === 'übermorgen' ? 2 : w === 'завтра' || w === 'morgen' ? 1 : 0;
    day = startOfDay(addDays(now, shift));
    hasDayWord = true;
  });

  // 3. День недели: «в пятницу», «до среды», «пятница», «am Freitag», «bis Montag»
  if (!day) {
    for (const [idx, ru, de] of WEEKDAYS) {
      const words = [...ru, ...de].join('|');
      const found = cut(new RegExp(`${B}(?:(в|во|до|к|ко|am|bis|ab)\\s+)?(${words})${E}`, 'iu'), (m) => {
        // Сокращения («пт», «ср») — только с предлогом, иначе слишком легко ошибиться
        if (ABBR.has(m[2].toLowerCase()) && !m[1]) return false;
        let diff = (idx - now.getDay() + 7) % 7;
        if (diff === 0) diff = 7; // «в пятницу» в пятницу — следующая неделя
        day = startOfDay(addDays(now, diff));
        hasDayWord = true;
        return true;
      });
      if (found) break;
    }
  }

  // 4. Дата: «25.12», «25.12.2027», «до 3.01», «25 декабря», «25. Dezember»
  if (!day) {
    cut(new RegExp(`${B}(?:до\\s+|к\\s+|bis\\s+(?:zum\\s+)?|am\\s+)?(\\d{1,2})\\.(\\d{2}|\\d(?=\\.\\d))(?:\\.(\\d{2,4}))?${E}(?!\\.\\d)`, 'iu'), (m) => {
      const d = Number(m[1]); const mo = Number(m[2]); let y = m[3] ? Number(m[3]) : null;
      if (d < 1 || d > 31 || mo < 1 || mo > 12) return false;
      if (y !== null && y < 100) y += 2000;
      let date = new Date(y ?? now.getFullYear(), mo - 1, d);
      if (y === null && date < startOfDay(now)) date = new Date(now.getFullYear() + 1, mo - 1, d);
      day = date;
      hasDayWord = true;
      return true;
    });
  }
  if (!day) {
    const names = MONTHS.flat().join('|');
    cut(new RegExp(`${B}(?:до\\s+|к\\s+|bis\\s+(?:zum\\s+)?|am\\s+)?(\\d{1,2})\\.?\\s+(${names})\\.?(?:\\s+(\\d{4}))?${E}`, 'iu'), (m) => {
      const d = Number(m[1]);
      const mo = MONTHS.findIndex((v) => v.includes(m[2].toLowerCase()));
      if (d < 1 || d > 31 || mo < 0) return false;
      const y = m[3] ? Number(m[3]) : null;
      let date = new Date(y ?? now.getFullYear(), mo, d);
      if (y === null && date < startOfDay(now)) date = new Date(now.getFullYear() + 1, mo, d);
      day = date;
      hasDayWord = true;
      return true;
    });
  }

  // 5. Время: «в 15:30», «в 7 вечера», «в 9 утра», «к 18:00», «um 15 Uhr», «15:30», «18 Uhr»
  const applyPart = (h, part) => {
    part = (part || '').toLowerCase();
    if ((part === 'вечера' || part === 'дня' || part === 'abends' || part === 'nachmittags') && h < 12) return h + 12;
    if ((part === 'ночи') && h === 12) return 0;
    if ((part === 'утра' || part === 'morgens' || part === 'früh') && h === 12) return 0;
    return h;
  };
  const PART = '(утра|вечера|дня|ночи|morgens|abends|nachmittags|früh)';
  const timeOk = (h, m) => h >= 0 && h <= 23 && m >= 0 && m <= 59;
  // с минутами — однозначно
  cut(new RegExp(`${B}(?:в|во|к|до|um|bis|gegen|ab)?\\s*(\\d{1,2})[:.](\\d{2})${E}(?:\\s*(?:uhr|ч)${E})?(?:\\s+${PART})?`, 'iu'), (m) => {
    const h = applyPart(Number(m[1]), m[3]); const mi = Number(m[2]);
    if (!timeOk(h, mi)) return false;
    time = { h, m: mi };
    return true;
  }) ||
  // «в 7 вечера», «в 15 ч», «18 Uhr», «um 9»
  cut(new RegExp(`${B}(?:(в|во|к|до|um|bis|gegen|ab)\\s+)?(\\d{1,2})(?:\\s*(час(?:а|ов)?|ч|uhr)${E})?(?:\\s+${PART})?${E}`, 'iu'), (m) => {
    const [, prep, hs, unit, part] = m;
    const um = prep && /^(um|gegen)$/i.test(prep);
    // Голое «в 3» без «часов», «вечера» и без дня — скорее всего не время («в 3 этапа»)
    if (!unit && !part && !um && !(prep && hasDayWord)) return false;
    if (!prep && !unit && !part) return false;
    const h = applyPart(Number(hs), part);
    if (!timeOk(h, 0)) return false;
    time = { h, m: 0 };
    return true;
  });

  let date = null;
  if (exact) {
    date = exact;
  } else if (day || time) {
    const base = day ? new Date(day) : startOfDay(now);
    const t = time || { h: DEFAULT_HOUR, m: 0 };
    base.setHours(t.h, t.m, 0, 0);
    // Только время и оно уже прошло — значит завтра
    if (!day && base <= now) base.setDate(base.getDate() + 1);
    date = base;
  }

  const rest = text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/^[\s,.;:—–-]+|[\s,;:—–-]+$/g, '')
    .replace(/\s(?:на|в|во|к|до|am|um|bis)$/i, '')
    .trim();
  return { date, rest };
}

// Срочность: «срочно», «важно», «!!», «dringend», «wichtig»
function parsePriority(input) {
  let text = ` ${input} `;
  let high = false;
  const re = new RegExp(`${B}(срочно|важно|срочная|важная|dringend|wichtig)${E}|!{2,}`, 'giu');
  text = text.replace(re, () => { high = true; return ' '; });
  return { high, rest: text.replace(/\s+/g, ' ').replace(/^[\s,.;:—–-]+|[\s,;:—–-]+$/g, '').trim() };
}

module.exports = { parseWhen, parsePriority, DEFAULT_HOUR };
