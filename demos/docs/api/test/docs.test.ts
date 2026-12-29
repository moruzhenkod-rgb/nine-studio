import assert from 'node:assert/strict';
import test from 'node:test';
import { fromText, sentences } from '../src/text.ts';

test('предложения не рвутся на сокращениях и датах', () => {
  assert.deepEqual(sentences('Срок до 31. März 2027. Danach verfällt er, z. B. bei Krankheit. Цена 5 руб. за час, т. е. дёшево.'), ['Срок до 31. März 2027.', 'Danach verfällt er, z. B. bei Krankheit.', 'Цена 5 руб. за час, т. е. дёшево.']);
  assert.deepEqual(sentences('Ключи в комнате 12. Потерянный ключ стоит 25 евро.'), ['Ключи в комнате 12.', 'Потерянный ключ стоит 25 евро.']);
  assert.deepEqual(sentences('Bring a document, e.g. a passport. Ask Mr. Smith. It costs 1.2 euros.'), ['Bring a document, e.g. a passport.', 'Ask Mr. Smith.', 'It costs 1.2 euros.']);
  assert.ok(sentences('слово '.repeat(400)).every((s) => s.length <= 500));
});
test('разбор текста гостя: заголовки, переносы, списки', () => {
  const d = fromText('x', 'Т', '# Оплата\nСчёт приходит\nпервого числа. Платить картой.\n\nСроки\n\n- Ремонт за два дня.\n- Доставка за час.\n\nПросто абзац.');
  assert.deepEqual(d.sections, [{ title: 'Оплата', sentences: ['Счёт приходит первого числа.', 'Платить картой.'] }, { title: 'Сроки', sentences: ['Ремонт за два дня.', 'Доставка за час.', 'Просто абзац.'] }]);
  assert.equal(fromText('x', 'Т', '???').sections.length, 1);
});
