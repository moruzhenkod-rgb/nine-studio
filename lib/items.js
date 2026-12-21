// Создание задач и идей — общее для админки и Telegram-бота.
const db = require('./db');

const MAX_TITLE = 200;
const MAX_DESCRIPTION = 2000;
const MAX_IDEA = 2000;

// Первая строка — заголовок задачи, остальное — описание
function splitText(text) {
  const clean = String(text || '').replace(/\r/g, '').trim();
  const [first, ...rest] = clean.split('\n');
  let title = first.trim();
  let description = rest.join('\n').trim();
  if (title.length > MAX_TITLE) {
    description = `${title.slice(MAX_TITLE)}\n${description}`.trim();
    title = title.slice(0, MAX_TITLE);
  }
  return { title, description: description.slice(0, MAX_DESCRIPTION) };
}

function addTask(text, { source = 'admin', description, due = null, priority = 'medium', remindAt = null } = {}) {
  const parts = splitText(text);
  if (!parts.title) return null;
  const now = new Date().toISOString();
  const task = {
    id: db.newId(),
    title: parts.title,
    description: (description ?? parts.description).slice(0, MAX_DESCRIPTION),
    priority,
    status: 'open',
    due: due ? new Date(due).toISOString() : null,
    createdAt: now,
    updatedAt: now,
    source,
  };
  if (remindAt) task.remindAt = new Date(remindAt).toISOString();
  db.load().tasks.unshift(task);
  db.save();
  return task;
}

function addIdea(text, { source = 'admin' } = {}) {
  const clean = String(text || '').replace(/\r/g, '').trim().slice(0, MAX_IDEA);
  if (!clean) return null;
  const now = new Date().toISOString();
  const idea = { id: db.newId(), text: clean, source, createdAt: now, updatedAt: now };
  db.load().ideas.unshift(idea);
  db.save();
  return idea;
}

// Идея становится задачей и исчезает из списка идей
function ideaToTask(id) {
  const state = db.load();
  const idea = state.ideas.find((x) => x.id === id);
  if (!idea) return null;
  const task = addTask(idea.text, { source: 'idea' });
  state.ideas = state.ideas.filter((x) => x.id !== id);
  db.save();
  return task;
}

/**
 * Разбор «живого» текста задачи (как в Telegram-боте):
 * «сдать отчёт завтра в 15 срочно» → { title: 'сдать отчёт', due, priority: 'high' }.
 * Срочность и срок ищутся в первой строке, остальные строки — описание.
 */
function parseTaskText(content) {
  const { parseWhen, parsePriority } = require('./when');
  const [first = '', ...more] = String(content || '').replace(/\r/g, '').split('\n');
  const p = parsePriority(first);
  const w = parseWhen(p.rest);
  return {
    title: (w.rest || p.rest || first.trim()).slice(0, MAX_TITLE),
    description: more.join('\n').trim().slice(0, MAX_DESCRIPTION),
    due: w.date,
    priority: p.high ? 'high' : 'medium',
  };
}

module.exports = { addTask, addIdea, ideaToTask, parseTaskText, MAX_IDEA };
