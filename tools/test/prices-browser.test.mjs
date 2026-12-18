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
import { parsePriceTables, minPrice } from '../lib/prices.mjs';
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

test('transferRows(): the five group sizes of the port transport', () => {
  assert.deepEqual(Array.from(loadSitePrices(fleet).transferRows(), (row) => ({ ...row })), [
    { min: 1, max: 8, amount: 160 }, { min: 9, max: 15, amount: 195 }, { min: 16, max: 20, amount: 300 },
    { min: 21, max: 28, amount: 375 }, { min: 29, max: 45, amount: 595 }
  ]);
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
