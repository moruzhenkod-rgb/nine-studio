// Ответ ищется в три шага: 1) по смыслу и по точным словам отбираем четыре раздела;
// 2) вторая модель выбирает раздел, где есть ответ; 3) она же выбирает в нём предложение.
import type { Models } from './model.ts';
import type { Doc } from './text.ts';

type Part = { doc: Doc; section: number; text: string; words: Map<string, number>; size: number; vectors: Float32Array[] };
export type Index = { docs: Doc[]; parts: Part[] };
export type Quote = { doc: string; section: number; sentence: number };
export type Answer = { state: 'found' | 'maybe' | 'none'; quotes: Quote[]; score: number };

// Пороги подобраны на вопросах из test/sets/questions.ts
const SECTIONS = 4;
const FOUND = -3.5;
const MAYBE = -5.5;
const NEXT_SENTENCE = 1.2;
const NEXT_SECTION = 1;

// Грубое приведение к основе: «отпуска», «отпуском» → «отпус»
const words = (s: string) => (s.toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\d]+/gu) ?? []).filter((w) => w.length > 2 || /\d/.test(w)).map((w) => w.slice(0, w.length > 7 ? 6 : 5));
const dot = (a: Float32Array, b: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const titled = (title: string, body: string) => (title ? `${title}. ${body}` : body);

/** step вызывается между порциями, чтобы вопросы других гостей не ждали чужой большой документ */
export async function build(models: Models, docs: Doc[], step: <T>(job: () => Promise<T>) => Promise<T> = (job) => job()): Promise<Index> {
  const parts: Part[] = [];
  const texts: { part: Part; text: string }[] = [];
  for (const doc of docs) {
    doc.sections.forEach((s, section) => {
      const text = titled(s.title, s.sentences.join(' '));
      const list = words(text);
      const count = new Map<string, number>();
      for (const w of list) count.set(w, (count.get(w) ?? 0) + 1);
      const part: Part = { doc, section, text, words: count, size: list.length, vectors: [] };
      parts.push(part);
      texts.push({ part, text: `${doc.title}. ${text}` }, ...s.sentences.map((x) => ({ part, text: titled(s.title, x) })));
    });
  }
  for (let i = 0; i < texts.length; i += 16) {
    const some = texts.slice(i, i + 16);
    (await step(() => models.embed(some.map((x) => x.text), 'passage'))).forEach((v, n) => some[n].part.vectors.push(v));
  }
  return { docs, parts };
}

/** Совпадение точных слов (BM25): нужно для имён, номеров и редких названий */
function byWords(parts: Part[], query: string): number[] {
  const avg = parts.reduce((s, p) => s + p.size, 0) / parts.length || 1;
  const score = new Array<number>(parts.length).fill(0);
  for (const w of new Set(words(query))) {
    const df = parts.reduce((n, p) => n + (p.words.has(w) ? 1 : 0), 0);
    if (!df) continue;
    const idf = Math.log(1 + (parts.length - df + 0.5) / (df + 0.5));
    parts.forEach((p, i) => { const tf = p.words.get(w) ?? 0; if (tf) score[i] += (idf * tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * p.size) / avg)); });
  }
  return score;
}

export async function ask(models: Models, { parts }: Index, question: string): Promise<Answer> {
  const none: Answer = { state: 'none', quotes: [], score: -Infinity };
  if (!parts.length) return none;
  const [q] = await models.embed([question], 'query');
  // Первый вектор — раздел целиком, остальные — его предложения
  const meaning = parts.map((p) => dot(q, p.vectors[0]) + Math.max(...p.vectors.slice(1).map((v) => dot(q, v))));
  const exact = byWords(parts, question);
  const order = (a: number[]) => [...a.keys()].sort((i, j) => a[j] - a[i]);
  const top = order(meaning).slice(0, SECTIONS);
  const literal = order(exact)[0];
  if (exact[literal] > 0 && !top.includes(literal)) top[top.length - 1] = literal;

  const fits = await models.rank(question, top.map((i) => parts[i].text));
  const best = Math.max(...fits);
  if (best < MAYBE) return { ...none, score: best };

  const quotes: Quote[] = [];
  for (const n of order(fits).slice(0, 2)) {
    if (fits[n] < best - NEXT_SECTION || (quotes.length && fits[n] < FOUND)) continue;
    const p = parts[top[n]];
    const s = p.doc.sections[p.section];
    const marks = await models.rank(question, s.sentences.map((x) => titled(s.title, x)));
    const line = order(marks);
    const chosen = line.slice(0, quotes.length ? 1 : 2).filter((i) => marks[i] >= marks[line[0]] - NEXT_SENTENCE).sort((a, b) => a - b);
    quotes.push(...chosen.map((sentence) => ({ doc: p.doc.id, section: p.section, sentence })));
  }
  return { state: best >= FOUND ? 'found' : 'maybe', quotes, score: best };
}
