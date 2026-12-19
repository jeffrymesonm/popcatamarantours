/**
 * markdown.test.mjs — Tests for the small Markdown reader of the new pages (tools/lib/markdown.mjs): the front
 * matter, the supported Markdown, the questions section and the plain text for the JSON-LD.
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFrontMatter, splitFaq, renderMarkdown, plainText } from '../lib/markdown.mjs';

test('front matter: values keep colons; a BOM and CRLF line breaks are ignored', () => {
  const { meta, body } = parseFrontMatter('\uFEFF---\r\ntitle: Price: what it costs\r\ndate: 2026-12-19\r\n---\r\nHola\r\n');
  assert.deepEqual({ ...meta }, { title: 'Price: what it costs', date: '2026-12-19' });
  assert.equal(body.trim(), 'Hola');
});

test('missing or unclosed front matter is an error', () => {
  assert.throws(() => parseFrontMatter('Hola'), /front matter/);
  assert.throws(() => parseFrontMatter('---\ntitle: x\nHola'), /front matter/);
  assert.throws(() => parseFrontMatter('---\nno colon here\n---\nHola'), /no colon here/);
});

test('headings, paragraphs, emphasis and links', () => {
  assert.equal(renderMarkdown('## Uno\n\nUn **barco** *grande* en [Sosúa](https://x.com/a?b=1&c=2).'),
    '<h2>Uno</h2>\n<p>Un <strong>barco</strong> <em>grande</em> en <a href="https://x.com/a?b=1&amp;c=2">Sosúa</a>.</p>');
  assert.equal(renderMarkdown('### Dos\nuna línea\notra línea'), '<h3>Dos</h3>\n<p>una línea otra línea</p>');
  assert.equal(renderMarkdown('Un **[enlace](https://x.com)** y 4 * 5 * 6'), '<p>Un <strong><a href="https://x.com">enlace</a></strong> y 4 * 5 * 6</p>');
});

test('lists and tables', () => {
  assert.equal(renderMarkdown('- a\n- b'), '<ul>\n<li>a</li>\n<li>b</li>\n</ul>');
  assert.equal(renderMarkdown('1. a\n2. b'), '<ol>\n<li>a</li>\n<li>b</li>\n</ol>');
  assert.equal(renderMarkdown('- a\n  sigue\n- b'), '<ul>\n<li>a sigue</li>\n<li>b</li>\n</ul>');
  assert.match(renderMarkdown('| A | B |\n|---|---|\n| x \\| y | z |'), /<th scope="col">A<\/th>[\s\S]*<td>x \| y<\/td>\s*<td>z<\/td>/);
});

test('a list right after its introduction, without a blank line, is still a list', () => {
  assert.equal(renderMarkdown('Lleva:\n- a\n- b\n\nFin'), '<p>Lleva:</p>\n<ul>\n<li>a</li>\n<li>b</li>\n</ul>\n<p>Fin</p>');
});

test('HTML is escaped and data markers survive', () => {
  assert.equal(renderMarkdown('<b>5 < 6 & 7</b> {{price:fp43}}'), '<p>&lt;b&gt;5 &lt; 6 &amp; 7&lt;/b&gt; {{price:fp43}}</p>');
  assert.equal(renderMarkdown('[Viking]({{page:boat-viking}})'), '<p><a href="{{page:boat-viking}}">Viking</a></p>');
  assert.equal(renderMarkdown('[x](https://x.com/"onclick="y)'), '<p><a href="https://x.com/&quot;onclick=&quot;y">x</a></p>');
  assert.equal(renderMarkdown('“Comillas”, ’apóstrofo’ y “raya” — así'), '<p>“Comillas”, ’apóstrofo’ y “raya” — así</p>');
});

test('a # heading is an error: the page title comes from the front matter', () => {
  assert.throws(() => renderMarkdown('# Uno'), /##/);
});

test('the FAQ section becomes questions, in both languages', () => {
  for (const title of ['Preguntas frecuentes', 'Frequently asked questions']) {
    const { body, faq } = splitFaq(`Texto.\n\n## ${title}\n\n### ¿Uno?\n\nSí **claro**.\n\n### ¿Dos?\n\nNo.\n\nNunca.`);
    assert.equal(body.trim(), 'Texto.');
    assert.deepEqual(faq.map((item) => [item.q, item.a.trim()]), [['¿Uno?', 'Sí **claro**.'], ['¿Dos?', 'No.\n\nNunca.']]);
  }
  assert.deepEqual(splitFaq('Sin preguntas').faq, []);
});

test('questions: the title counts with any capitals, and nothing under it is dropped in silence', () => {
  assert.deepEqual(splitFaq('Text.\n\n## Frequently Asked Questions\n\n### One?\n\nYes.').faq, [{ q: 'One?', a: 'Yes.' }]);
  assert.throws(() => splitFaq('Text.\n\n## Frequently asked questions\n\nAn introduction.\n\n### One?\n\nYes.'), /An introduction/);
  assert.throws(() => splitFaq('Texto.\n\n## Preguntas frecuentes\n\n**¿Uno?**\n\nSí.'), /### question/);
  assert.throws(() => splitFaq('Text.\n\n## Frequently asked questions\n\n### One?\n\n### Two?\n\nNo.'), /One\?/);
});

test('plainText', () => {
  assert.equal(plainText('<p>Sí &amp; <strong>no</strong></p>\n<p>b</p>'), 'Sí & no b');
  assert.equal(plainText('<ul>\n<li>a</li>\n<li>b</li>\n</ul>'), 'a b');
});
