/**
 * content.test.mjs — Tests for the loader of the pages written as text files (tools/lib/content.mjs): what a pair of
 * files becomes, and that every mistake in a file is reported with the name of that file.
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadContent } from '../lib/content.mjs';

const tempDirs = [];
after(() => { for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true }); });

/**
 * A guide file.
 * @param {Record<string, string>} [meta] - Front matter values to change ('' removes the value).
 * @param {string} [body] - Markdown.
 * @returns {string} File contents.
 */
function guide(meta = {}, body = 'Lead.\n\nMore [booking]({{page:booking}}).') {
  const values = { title: 'T', description: 'D', h1: 'H', slug: 'a-guide', date: '2026-12-19', updated: '2026-12-19', image: 'assets/img/x.webp', ...meta };
  return `---\n${Object.entries(values).map(([key, value]) => `${key}: ${value}`).join('\n')}\n---\n${body}\n`;
}

/**
 * Loads a temporary folder holding the given files.
 * @param {Record<string, string>} files - Contents by path.
 * @returns {object} loadContent's result.
 */
function load(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pct-content-'));
  tempDirs.push(root);
  for (const [file, contents] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), contents);
  }
  return loadContent(root);
}

const pair = (en, es) => ({ 'src/blog/price.en.md': en, 'src/blog/price.es.md': es });

test('a pair of files becomes a page with both URLs; the newest guide comes first', () => {
  const { guides, entries, errors } = load({
    ...pair(guide({ slug: 'price' }), guide({ slug: 'precio' })),
    'src/blog/new.en.md': guide({ slug: 'new', date: '2027-01-05', updated: '2027-01-06' }),
    'src/blog/new.es.md': guide({ slug: 'nuevo', date: '2027-01-05', updated: '2027-01-06' })
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(guides.map((page) => page.id), ['guide-new', 'guide-price']);
  assert.deepEqual(guides[1].versions, { en: '/blog/price/', es: '/es/blog/precio/' });
  assert.equal(guides[0].updated, '2027-01-06');
  assert.equal(guides[0].kind, 'guide');
  assert.equal(entries.get('guide-price:es').meta.slug, 'precio');
});

test('a page file keeps its id, and its questions are separated from its text', () => {
  const file = '---\ntitle: T\ndescription: D\nh1: H\nimage: assets/img/x.webp\n---\nLead.\n\n## Frequently asked questions\n\n### One?\n\nYes.\n';
  const { entries, guides, errors } = load({ 'src/pages/sosua.en.md': file, 'src/pages/sosua.es.md': file });
  assert.deepEqual(errors, []);
  assert.deepEqual(guides, []);
  assert.deepEqual(entries.get('sosua:en').faq, [{ q: 'One?', a: 'Yes.' }]);
  assert.equal(entries.get('sosua:en').body.trim(), 'Lead.');
});

test('focus, the part of the photo to keep in view, is two percentages', () => {
  assert.deepEqual(load(pair(guide({ focus: '50% 20%' }), guide({ slug: 'guia', focus: '0% 100%' }))).errors, []);
  const { errors } = load(pair(guide({ focus: 'top" onload="x' }), guide({ slug: 'guia' })));
  assert.equal(errors.length, 1);
  assert.match(errors[0], /price\.en\.md: focus/);
});

test('mistakes that would reach visitors as raw text, a stale price or a broken link are reported', () => {
  const mistakes = [
    ['It costs $1,100.', /\$1,100/], ['It costs US $900.', /US \$900/], ['It costs 900 dollars.', /900 dollars/], ['Cuesta 900 dólares.', /900 dólares/],
    ['It costs USD 900.', /USD 900/], ['It costs 900 USD.', /900 USD/],
    ['From {price:fp43}.', /\{price:fp43\}/], ['From {{ price:fp43 }}.', /\{\{ price:fp43 \}\}/],
    ['See [this](/boats/ "Boats").', /\]\(/], ['See [this](https://example.com/a_(b)).', /\]\(/],
    ['* one\n* two', /\* one/], ['- one\n  - two', /- two/], ['#### Small', /####/], ['> quoted', /> quoted/], ['A **bold text.', /\*\*/],
    ['See [this](https://popcatamarantours.com/boats/viking-48/).', /\{\{page:/], ['Catamar\uFFFDn.', /UTF-8/]
  ];
  for (const [text, expected] of mistakes) {
    const { errors } = load(pair(guide({}, `Lead.\n\n${text}`), guide({ slug: 'guia' })));
    assert.ok(errors.some((error) => error.includes('src/blog/price.en.md') && expected.test(error)), `${text} → ${errors.join(' | ') || 'no error'}`);
    const inAnswer = load(pair(guide({}, `Lead.\n\n## Frequently asked questions\n\n### One?\n\n${text}`), guide({ slug: 'guia' })));
    assert.ok(inAnswer.errors.length, `${text}: also inside an answer`);
  }
  const fine = 'Rounded up to the dollar, 4 hours, 45 min, *soft* and **strong**, [a](https://example.com/), {{price:fp43}}.\n\n- one\n- two\n\n1. first';
  assert.deepEqual(load(pair(guide({}, `Lead.\n\n${fine}`), guide({ slug: 'guia' }))).errors, []);
});

test('both languages of a guide carry the same dates', () => {
  const { errors } = load(pair(guide({ updated: '2027-01-02' }), guide({ slug: 'guia' })));
  assert.ok(errors.some((error) => /src\/blog\/price\..*updated/.test(error)), errors.join(' | '));
});

test('a site without text pages loads nothing', () => {
  assert.deepEqual(load({ 'README.md': 'x' }).errors, []);
});

for (const [name, files, message] of [
  ['a missing translation', { 'src/blog/price.en.md': guide() }, /price\.es\.md/],
  ['a hand-written price', pair(guide(), guide({}, 'Cuesta US$900.')), /price\.es\.md.*US\$900.*\{\{price:/],
  ['an impossible date', pair(guide({ date: '2026-02-31' }), guide()), /price\.en\.md.*date/],
  ['an update before the date', pair(guide({ updated: '2026-12-01' }), guide()), /price\.en\.md.*updated/],
  ['a missing title', pair(guide({ title: '' }), guide()), /price\.en\.md.*title/],
  ['a missing slug', pair(guide({ slug: '' }), guide()), /price\.en\.md.*slug/],
  ['a slug with spaces or accents', pair(guide(), guide({ slug: 'Cuánto cuesta' })), /price\.es\.md.*slug/],
  ['a link typed by hand', pair(guide(), guide({}, '[x](/boats/)')), /price\.es\.md.*\/boats\//],
  ['a # heading', pair(guide({}, '# Uno'), guide()), /price\.en\.md.*##/],
  ['no front matter', pair('Hola', guide()), /price\.en\.md.*front matter/],
  ['a file name without language', { ...pair(guide(), guide()), 'src/blog/other.md': guide() }, /other\.md/],
  ['a repeated slug', { ...pair(guide(), guide()), 'src/blog/b.en.md': guide({ slug: 'b' }), 'src/blog/b.es.md': guide() }, /slug.*a-guide/]
]) {
  test(`${name} is an error that names the file`, () => {
    const { errors } = load(files);
    assert.ok(errors.some((error) => message.test(error)), errors.join('\n') || 'no errors');
  });
}
