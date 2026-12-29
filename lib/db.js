// Простое файловое хранилище в data/db.json.
// Позже его можно заменить на SQLite, не меняя остальной код.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { EventEmitter } = require('events');

// DATA_DIR можно переопределить (например, для тестов на отдельной копии данных)
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
const FILE = path.join(DATA_DIR, 'db.json');

const newId = () => crypto.randomUUID();

// Стартовые проекты портфолио — дальше редактируются в админке.
function seedProjects() {
  const now = new Date().toISOString();
  return [
    {
      title: 'NEIN2NINE',
      description: {
        ru: 'Десктоп-тренажёр немецкого языка A1–C2: слова, фразы, диалоги, грамматика, интервальные повторения и экзамены формата Goethe/telc. Прогресс хранится локально.',
        de: 'Desktop-Trainer für Deutsch A1–C2: Wörter, Phrasen, Dialoge, Grammatik, Spaced Repetition und Prüfungen im Goethe/telc-Format. Der Fortschritt bleibt lokal.',
        en: 'Desktop trainer for German A1–C2: words, phrases, dialogues, grammar, spaced repetition and exams in the Goethe/telc format. Progress is stored locally.',
      },
      tags: ['Electron', 'Node.js', 'SQLite'],
      year: 2026,
      url: '',
    },
    {
      title: 'NINETECH',
      description: {
        ru: 'Офлайн-тренажёр по программированию — от HTML/CSS и JavaScript до фуллстека. Уровни Novice → Senior, редактор с автопроверкой, экзамены и достижения.',
        de: 'Offline-Programmiertrainer – von HTML/CSS und JavaScript bis Fullstack. Level Novice → Senior, Editor mit Auto-Check, Prüfungen und Erfolge.',
        en: 'Offline programming trainer, from HTML/CSS and JavaScript to full stack. Levels from Novice to Senior, an editor with automatic checks, exams and achievements.',
      },
      tags: ['Electron', 'Node.js', 'SQLite'],
      year: 2026,
      url: '',
    },
    {
      title: 'Fitness App',
      description: {
        ru: 'Веб-приложение для отслеживания тренировок, прогресса и достижений с общением между пользователями. Финальный проект курса DAN.IT.',
        de: 'Web-App zum Verfolgen von Trainings, Fortschritt und Erfolgen mit Austausch zwischen Nutzern. Abschlussprojekt des DAN.IT-Kurses.',
        en: 'Web app for tracking workouts, progress and achievements, with messaging between users. Final project of the DAN.IT course.',
      },
      tags: ['React', 'Node.js', 'Express', 'MongoDB'],
      year: null,
      url: 'https://moruzhenkod.gitlab.io/final/',
    },
  ].map((p, i) => ({ id: newId(), visible: true, order: i, createdAt: now, ...p }));
}

const EMPTY = {
  admin: null,
  tasks: [],
  ideas: [],
  users: [],
  projects: [],
  reviews: [],
  telegram: { botToken: '', botUsername: '' },
  legal: null,
};

let state = null;

function load() {
  if (state) return state;
  let saved = {};
  try {
    saved = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  state = { ...structuredClone(EMPTY), ...saved };
  if (!('projects' in saved)) {
    state.projects = seedProjects();
    save();
  }
  return state;
}

// Сообщаем открытым вкладкам админки, что данные изменились (несколько сохранений подряд — одно событие)
const events = new EventEmitter();
events.setMaxListeners(100);
let changeTimer = null;

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, FILE);
  if (!changeTimer) changeTimer = setTimeout(() => { changeTimer = null; events.emit('change'); }, 100);
}

module.exports = { load, save, newId, events, DATA_DIR };
