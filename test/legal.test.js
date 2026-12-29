const test = require('node:test');
const assert = require('node:assert/strict');
const { clean, render } = require('../lib/legal');

const ok = { name: 'Max Muster', street: 'Musterweg 1', city: '12345 Musterstadt', country: 'Deutschland', email: 'max@example.com', phone: '', vat: '' };

test('данные владельца: обязательные поля и очистка формы', () => {
  assert.deepEqual(clean({ ...ok, name: '  Max   Muster ' }).owner, ok);
  assert.deepEqual(clean({ country: 'Deutschland' }), { owner: null });
  for (const [k, v] of [['name', ''], ['street', 'Musterweg'], ['city', ''], ['email', 'max@'], ['phone', 'abc'], ['vat', '1'], ['name', 'x'.repeat(121)]]) assert.equal(clean({ ...ok, [k]: v }).error, k);
});

test('страницы: все языки, введённый текст не становится кодом', () => {
  for (const page of ['impressum', 'datenschutz']) {
    const html = render(page, { ...ok, name: '<script>alert(1)</script>', phone: '+49 30 123456' });
    assert.ok(!html.includes('<script>alert'));
    assert.ok(html.includes('Musterweg 1') && html.includes('tel:+4930123456'));
    assert.ok(html.includes('<article lang="de">') && html.includes('<article lang="ru">') && html.includes('<article lang="en">'));
    assert.ok(!/undefined|null/.test(html));
  }
});
