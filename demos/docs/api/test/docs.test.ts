import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test, { after } from 'node:test';
import { loadModels } from '../src/model.ts';
import { ask, build } from '../src/search.ts';
import { fromMarkdown, fromText, sentences } from '../src/text.ts';
import { NEW } from './data/questions-new.ts';
import { ANSWERED, MISSING } from './data/questions.ts';

test('предложения не рвутся на сокращениях и датах', () => {
  assert.deepEqual(sentences('Срок до 31. März 2027. Danach verfällt er, z. B. bei Krankheit. Цена 5 руб. за час, т. е. дёшево.'), ['Срок до 31. März 2027.', 'Danach verfällt er, z. B. bei Krankheit.', 'Цена 5 руб. за час, т. е. дёшево.']);
  assert.deepEqual(sentences('Ключи в комнате 12. Потерянный ключ стоит 25 евро.'), ['Ключи в комнате 12.', 'Потерянный ключ стоит 25 евро.']);
  assert.ok(sentences('слово '.repeat(400)).every((s) => s.length <= 500));
});
test('разбор текста гостя: заголовки, переносы, списки', () => {
  const d = fromText('x', 'Т', '# Оплата\nСчёт приходит\nпервого числа. Платить картой.\n\nСроки\n\n- Ремонт за два дня.\n- Доставка за час.\n\nПросто абзац.');
  assert.deepEqual(d.sections, [{ title: 'Оплата', sentences: ['Счёт приходит первого числа.', 'Платить картой.'] }, { title: 'Сроки', sentences: ['Ремонт за два дня.', 'Доставка за час.', 'Просто абзац.'] }]);
  assert.equal(fromText('x', 'Т', '???').sections.length, 1);
});

const m = await loadModels();
after(() => m.stop());
for (const lang of ['ru', 'de'] as const) {
  test(`ответы: ${lang}`, async (t) => {
    const docs = ['leave', 'coffee', 'bikes'].map((id) => fromMarkdown(id, readFileSync(new URL(`../library/${lang}/${id}.md`, import.meta.url), 'utf8')));
    const index = await build(m, docs);
    const run = async (list: [string, string | null][]) => {
      let quote = 0; let section = 0; let silent = 0; let sure = 0; const from = performance.now();
      for (const [q, want] of list) {
        const r = await ask(m, index, q);
        const at = r.quotes.map((x) => docs.find((d) => d.id === x.doc)!.sections[x.section]);
        if (want === null) { if (r.state === 'none') silent++; if (r.state === 'found') { sure++; t.diagnostic(`лишний ответ: ${q} ${r.score.toFixed(1)}`); } continue; }
        const inQuote = r.quotes.some((x, i) => at[i].sentences[x.sentence].includes(want));
        if (inQuote) quote++;
        if (at.some((s) => s.sentences.some((x) => x.includes(want)))) section++;
        if (!inQuote) t.diagnostic(`мимо: ${q} | ${r.state} ${r.score.toFixed(1)} | ${r.quotes.map((x, i) => at[i].sentences[x.sentence].slice(0, 50)).join(' / ')}`);
      }
      const answered = list.filter((x) => x[1] !== null).length;
      t.diagnostic(`цитата верна ${quote}/${answered}, раздел ${section}/${answered}; без ответа: молчит ${silent}, уверенно ошибся ${sure} из ${list.length - answered}; ${Math.round((performance.now() - from) / list.length)} мс`);
      return { quote: quote / answered, section: section / answered, sure: sure / (list.length - answered) };
    };
    const known = await run([...ANSWERED[lang], ...MISSING[lang].map((q) => [q, null] as [string, null])]);
    const fresh = await run(NEW[lang]);
    for (const r of [known, fresh]) assert.ok(r.quote >= 0.8 && r.section >= 0.85 && r.sure <= 0.2, JSON.stringify(r));
  });
}
