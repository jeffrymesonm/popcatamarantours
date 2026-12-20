/**
 * data-markers.test.mjs — Tests for the {{markers}} that bring prices, capacities, tables and page links into the
 * pages written as text (tools/lib/data-markers.mjs), on the real tables of src/partials/fleet.html.
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { markerResolver, fillDataMarkers } from '../lib/data-markers.mjs';
import { parsePriceTables } from '../lib/prices.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tables = parsePriceTables(fs.readFileSync(path.join(ROOT, 'src/partials/fleet.html'), 'utf8'));
const BOATS = [
  { id: 'fp43', name: "Fountaine Pajot 43'", type: 'Catamaran' }, { id: 'ocean-king', name: 'The Ocean King IV', type: 'Catamaran' },
  { id: 'libreterre', name: "Libreterre · Privilege 52'", type: 'Catamaran' }, { id: 'cat-jacuzzi', name: 'Catamaran with jacuzzi', type: 'Catamaran' },
  { id: 'viking', name: "Viking 48'", type: 'Yacht' }, { id: 'yacht-jacuzzi', name: 'Yacht with jacuzzi', type: 'Yacht' }
];
const pageUrl = (id) => ({ 'boat-viking': '../boats/viking-48/', booking: '../#booking' }[id]);
const resolve = markerResolver({ tables, boats: BOATS, pageUrl, lang: 'en' });
const fill = (text) => fillDataMarkers(text, resolve);

test('one value per marker', () => {
  const values = { 'price:fp43': 'US$1,100', 'capacity:libreterre': '20', 'extra:ocean-king': 'US$45', 'deposit:cat-jacuzzi': 'US$700',
    'per-person:fp43': 'US$74', 'per-person:libreterre': 'US$63', 'per-person:viking': 'US$60', 'total:ocean-king/20': 'US$1,225', 'min-price': 'US$900' };
  for (const [marker, value] of Object.entries(values)) assert.equal(fill(`{{${marker}}}`).html, value, marker);
});

test('a total within the capacity is the price of the boat', () => {
  assert.equal(fill('{{total:fp43/10}} {{total:fp43/15}} {{total:fp43/16}}').html, 'US$1,100 US$1,100 US$1,125');
});

test('the transfer price of "up to n people", only when the table has a row that ends there', () => {
  assert.equal(fill('{{transfer:8}} {{transfer:15}} {{transfer:45}}').html, 'US$160 US$195 US$595');
  // Only the largest group of a row: the texts say "for up to 8 people", which a changed row must not turn false.
  assert.deepEqual(fill('{{transfer:7}} {{transfer:46}} {{transfer:x}}').unknown, ['transfer:46', 'transfer:7', 'transfer:x']);
});

test('the transfer price from the hotels of Sosúa and Cabarete', () => {
  assert.equal(fill('{{transfer:sosua/8}} {{transfer:cabarete/8}} {{transfer:cabarete/45}}').html, 'US$50 US$65 US$225');
  assert.deepEqual(fill('{{transfer:sosua/7}} {{transfer:nope/8}}').unknown, ['transfer:nope/8', 'transfer:sosua/7']);
});

test('unknown markers, boats, pages and group sizes are reported, not filled', () => {
  const { html, unknown } = fill('{{price:nope}} {{page:nope}} {{prize:fp43}} {{total:fp43/101}} {{total:fp43}}');
  assert.equal(unknown.length, 5, unknown.join(', '));
  assert.match(html, /\{\{price:nope\}\}/);
});

test('page links', () => {
  assert.equal(fill('<a href="{{page:boat-viking}}">x</a> <a href="{{page:booking}}">y</a>').html, '<a href="../boats/viking-48/">x</a> <a href="../#booking">y</a>');
});

test('boats-table replaces its paragraph: six rows with the numbers of the tables, names linked when the boat has a page', () => {
  const { html, unknown } = fill('<p>a</p>\n<p>{{boats-table}}</p>\n<p>b</p>');
  assert.deepEqual(unknown, []);
  assert.doesNotMatch(html, /<p><div|<\/div><\/p>/);
  const rows = [...html.matchAll(/<tr><th scope="row">([\s\S]*?)<\/tr>/g)].map((match) => match[1].replace(/<[^>]+>/g, '|').replace(/\|+/g, '|'));
  assert.equal(rows.length, 6);
  assert.equal(rows[0], "Fountaine Pajot 43'|Catamaran|15|US$1,100|US$74|US$25|US$400|");
  assert.match(html, /<th scope="row"><a href="\.\.\/boats\/viking-48\/">Viking 48'<\/a><\/th>/);
});

test('transfer-table:hotels: Sosúa and Cabarete side by side, in both languages', () => {
  const en = fill('<p>{{transfer-table:hotels}}</p>').html;
  assert.doesNotMatch(en, /<p>/);
  assert.equal((en.match(/<tr><th scope="row">/g) || []).length, 5);
  assert.match(en, /From Sosúa<\/th><th scope="col">From Cabarete/);
  assert.match(en, /16 to 20 people<\/th><td>US\$100<\/td><td>US\$120/);
  const es = fillDataMarkers('<p>{{transfer-table:hotels}}</p>', markerResolver({ tables, boats: BOATS, pageUrl, lang: 'es' })).html;
  assert.match(es, /29 a 45 personas<\/th><td>US\$195<\/td><td>US\$225/);
});

test('transfer-table: five group sizes, in both languages', () => {
  const en = fill('<p>{{transfer-table}}</p>').html;
  assert.equal((en.match(/<tr><th scope="row">/g) || []).length, 5);
  assert.match(en, /1 to 8 people<\/th><td>US\$160/);
  const es = fillDataMarkers('<p>{{transfer-table}}</p>', markerResolver({ tables, boats: BOATS, pageUrl, lang: 'es' })).html;
  assert.match(es, /29 a 45 personas<\/th><td>US\$595/);
});
