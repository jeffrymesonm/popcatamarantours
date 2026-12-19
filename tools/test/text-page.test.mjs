/**
 * text-page.test.mjs — Tests of the pieces a text page gives its template (tools/lib/text-page.mjs).
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderTextPage, fillContent } from '../lib/text-page.mjs';

const resolve = (name, arg) => (name === 'price' && arg === 'fp43' ? 'US$1,100' : undefined);
const ENTRY = {
  meta: { title: 'Boats & "more" from {{price:fp43}}', description: 'D', h1: "Fountaine Pajot 43'" },
  body: 'The boat costs **{{price:fp43}}**.\n\n## Aboard\n\nText.',
  faq: [{ q: 'Is it {{price:fp43}} & nothing else?', a: 'Yes.\n\nSee [the form](https://example.com/).' }]
};

test('the first paragraph is the lead and the rest is the body', () => {
  const { fields, unknown } = renderTextPage(ENTRY, resolve);
  assert.equal(fields.lead, 'The boat costs <strong>US$1,100</strong>.');
  assert.ok(fields.body.startsWith('<h2'), fields.body);
  assert.ok(!fields.body.includes('The boat costs'), fields.body);
  assert.equal(fields.title, 'Boats &amp; &quot;more&quot; from US$1,100');
  assert.deepEqual(unknown, []);
});

test('the photo is centered unless the file says which part to keep in view', () => {
  assert.equal(renderTextPage(ENTRY, resolve).fields.focus, '50% 50%');
  assert.equal(renderTextPage({ ...ENTRY, meta: { ...ENTRY.meta, focus: '50% 20%' } }, resolve).fields.focus, '50% 20%');
});

test('questions become the accordion, and plain text for the JSON-LD', () => {
  const { fields, faq } = renderTextPage(ENTRY, resolve);
  assert.match(fields.faq, /id="faq-q1" aria-expanded="false" aria-controls="faq-a1" data-faq-trigger/);
  assert.match(fields.faq, /<span>Is it US\$1,100 &amp; nothing else\?<\/span>/);
  assert.match(fields.faq, /<a href="https:\/\/example\.com\/"/);
  assert.deepEqual(faq, [{ q: 'Is it US$1,100 & nothing else?', a: 'Yes. See the form.' }]);
});

test('a text that does not start with a paragraph is an error, and unknown markers are reported once', () => {
  assert.throws(() => renderTextPage({ ...ENTRY, body: '## Title\n\nText.' }, resolve), /start with a paragraph/);
  assert.deepEqual(renderTextPage({ ...ENTRY, body: '{{nope}} and {{nope}}', faq: [] }, resolve).unknown, ['nope']);
});

test('fillContent leaves a marker without a value for the build to report', () => {
  assert.equal(fillContent('<p>{{content:lead}} {{content:date}} {{home}}</p>', { lead: '$& ok' }), '<p>$& ok {{content:date}} {{home}}</p>');
});
