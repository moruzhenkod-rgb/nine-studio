import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';

const PORT = 3990;
const server = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', fileURLToPath(new URL('../src/server.ts', import.meta.url))], { env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'inherit'] });
after(() => { server.kill(); });
await new Promise<void>((ok, no) => { server.stdout.once('data', () => ok()); server.once('exit', () => no(new Error('сервер не запустился'))); });
const call = async (name: string, body?: unknown, ip = '1.1.1.1') => {
  const r = await fetch(`http://127.0.0.1:${PORT}/api/docs/${name}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1` }, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json() as any };
};

test('вопрос, уточнение и вопрос без ответа', async () => {
  const { data } = await call('library?lang=ru');
  const say = (q: any) => { const s = data.docs.find((d: any) => d.id === q.doc).sections[q.section]; return s.sentences[q.sentence]; };
  const a = await call('ask', { lang: 'ru', q: 'Сколько дней отпуска в год?' });
  assert.match(say(a.data.quotes[0]), /28 рабочих/);
  const b = await call('ask', { lang: 'ru', q: 'А в первый год?', prev: 'Сколько дней отпуска в год?' });
  assert.ok(b.data.quotes.some((q: any) => /первый год/.test(say(q))));
  assert.equal((await call('ask', { lang: 'ru', q: 'Кто президент Франции?' })).data.state, 'none');
});
test('английская библиотека и уточнение', async () => {
  const { data } = await call('library?lang=en');
  const say = (q: any) => data.docs.find((d: any) => d.id === q.doc).sections[q.section].sentences[q.sentence];
  assert.match(say((await call('ask', { lang: 'en', q: 'How many days of holiday per year?' })).data.quotes[0]), /28 working days/);
  assert.ok((await call('ask', { lang: 'en', q: 'And in the first year?', prev: 'How many days of holiday per year?' })).data.quotes.some((q: any) => /first year/.test(say(q))));
});
test('свой документ: ответ, вопрос на другом языке, удаление', async () => {
  const add = await call('add', { title: 'Мастерская', text: 'Ключи\n\nПотерянный ключ стоит 25 евро.\n\nШум\n\nВ воскресенье шуметь нельзя.' });
  const { doc } = add.data;
  const a = await call('ask', { lang: 'de', q: 'Was kostet ein verlorener Schlüssel?', doc: doc.id });
  assert.match(doc.sections[a.data.quotes[0].section].sentences[a.data.quotes[0].sentence], /25 евро/);
  await call('forget', { id: doc.id });
  assert.deepEqual(await call('ask', { q: 'ключ', doc: doc.id }), { status: 404, data: { error: 'GONE' } });
});
test('отказы и ограничение частоты', async () => {
  assert.equal((await call('ask', { q: '  ' }, '2.2.2.2')).status, 400);
  assert.equal((await call('ask', { q: 'я'.repeat(301) }, '2.2.2.2')).status, 413);
  assert.equal((await call('add', { title: 'x', text: 'я'.repeat(40_001) }, '2.2.2.2')).status, 413);
  assert.equal((await call('nothing')).status, 404);
  const all = [];
  for (let i = 0; i < 21; i++) all.push((await call('ask', { q: 'ключ', doc: 'нет' }, '3.3.3.3')).status);
  assert.deepEqual([all[19], all[20]], [404, 429]);
});
