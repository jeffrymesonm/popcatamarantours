/**
 * prices-browser.test.mjs — Tests for the browser price reader (assets/js/prices.js, window.SitePrices) on the
 * real fleet tables of src/partials/fleet.html, parsed by a tiny fake document (fake-dom.mjs). The build reader
 * (tools/lib/prices.mjs) reads the same tables, so both readers are checked against each other.
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { parsePriceTables, minPrice, transferPrices } from '../lib/prices.mjs';
import { fakeDocument } from './fake-dom.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fleet = fs.readFileSync(path.join(ROOT, 'src/partials/fleet.html'), 'utf8');

/**
 * Loads assets/js/prices.js in a sandbox whose document holds the given markup.
 * @param {string} html - Markup of the page (the fleet partial).
 * @returns {object} window.SitePrices of the sandbox.
 */
function loadSitePrices(html) {
  const script = fs.readFileSync(path.join(ROOT, 'assets/js/prices.js'), 'utf8');
  const context = vm.createContext({ document: fakeDocument(html) });
  context.window = context;
  vm.runInContext(script, context);
  return context.SitePrices;
}

test('boat(): flat price, capacity, extra person and deposit of each boat', () => {
  const prices = loadSitePrices(fleet);
  assert.deepEqual({ ...prices.boat('libreterre') }, { flat: 1250, capacity: 20, extra: 25, deposit: 550 });
  assert.deepEqual({ ...prices.boat('ocean-king') }, { flat: 1000, capacity: 15, extra: 45, deposit: 400 });
  assert.deepEqual({ ...prices.boat('cat-jacuzzi') }, { flat: 1300, capacity: 15, extra: 30, deposit: 700 });
  assert.equal(prices.boat('nope'), null);
});

test('boat(): a table without an extra row has no extra price', () => {
  const html = fleet.replace(/<tr data-min="16" data-charge="extra">[\s\S]*?<\/tr>/, '');
  assert.equal(loadSitePrices(html).boat('fp43').extra, null);
});

test('transfers(): five group sizes from the port, Sosúa and Cabarete, the same the build reads', () => {
  const transfers = loadSitePrices(fleet).transfers();
  const expected = { port: [160, 195, 300, 375, 595], sosua: [50, 75, 100, 150, 195], cabarete: [65, 85, 120, 150, 225] };
  assert.deepEqual(Object.keys(transfers), Object.keys(expected));
  for (const [place, amounts] of Object.entries(expected)) {
    const rows = Array.from(transfers[place], (row) => ({ ...row }));
    assert.deepEqual(rows.map((row) => [row.min, row.max]), [[1, 8], [9, 15], [16, 20], [21, 28], [29, 45]], place);
    assert.deepEqual(rows.map((row) => row.amount), amounts, place);
    assert.deepEqual(transferPrices(parsePriceTables(fleet), place), rows, place);
  }
});

test('transfers(): no table, or a place without its column, gives no prices', () => {
  assert.equal(loadSitePrices('<p>x</p>').transfers().sosua.length, 0);
  const withoutCabarete = fleet.replace(' data-option="cabarete"', '');
  assert.equal(loadSitePrices(withoutCabarete).transfers().cabarete.length, 0);
  assert.deepEqual(transferPrices(parsePriceTables(withoutCabarete), 'cabarete'), []);
});

test('format(): the tables\' own format', () => {
  const prices = loadSitePrices(fleet);
  assert.equal(prices.format(1675), 'US$1,675');
  assert.equal(prices.format(160), 'US$160');
});

test('the browser and the build read the same price for every boat', () => {
  const prices = loadSitePrices(fleet);
  const tables = parsePriceTables(fleet);
  for (const id of ['fp43', 'ocean-king', 'libreterre', 'cat-jacuzzi', 'viking', 'yacht-jacuzzi']) {
    assert.equal(prices.boat(id).flat, minPrice(tables, `boat-${id}`), id);
  }
});
