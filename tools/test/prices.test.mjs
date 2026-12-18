/**
 * prices.test.mjs — Tests for the build-time price reader (tools/lib/prices.mjs) on the real fleet tables of
 * src/partials/fleet.html. assets/js/prices.js must follow the same rules (prices-browser.test.mjs).
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  parsePriceTables, minPrice, minWasPrice, maxPrice, priceCount, wasPriceErrors, formatUsd, fillPriceFrom
} from '../lib/prices.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fleet = fs.readFileSync(path.join(ROOT, 'src/partials/fleet.html'), 'utf8');
const tables = parsePriceTables(fleet);

const BOAT_IDS = ['fp43', 'ocean-king', 'libreterre', 'cat-jacuzzi', 'viking', 'yacht-jacuzzi'];

/**
 * A one-boat charter table whose flat cell is the given markup.
 * @param {string} cell - Inner HTML of the flat row's price cell.
 * @returns {string} Table markup.
 */
function tableWith(cell) {
  return `<table class="prices" data-prices="boat-x" data-tour="boats" data-pricing="charter" data-deposit="400">
    <thead><tr><th>Grupo</th><th data-option="boat">Precio</th></tr></thead>
    <tbody><tr data-min="1" data-max="15" data-charge="flat"><th>1 a 15</th><td>${cell}</td></tr></tbody></table>`;
}

test('six boat tables, in page order, and one transfer table', () => {
  assert.deepEqual(tables.filter((table) => table.pricing === 'charter').map((table) => table.id),
    BOAT_IDS.map((id) => `boat-${id}`));
  assert.equal(tables.filter((table) => table.pricing === 'transfer').length, 1);
});

test('each boat table: flat price up to its capacity, the extra person and the deposit', () => {
  const expected = {
    fp43: [1100, 15, 25, 400], 'ocean-king': [1000, 15, 45, 400], libreterre: [1250, 20, 25, 550],
    'cat-jacuzzi': [1300, 15, 30, 700], viking: [900, 15, 30, 400], 'yacht-jacuzzi': [950, 15, 40, 400]
  };
  for (const id of BOAT_IDS) {
    const table = tables.find((candidate) => candidate.id === `boat-${id}`);
    const flat = table.rows.find((row) => row.charge === 'flat');
    const extra = table.rows.find((row) => row.charge === 'extra');
    assert.deepEqual([flat.cells[0], flat.max, extra.cells[0], table.deposit], expected[id], id);
    assert.equal(extra.min, flat.max + 1, id);
  }
});

test('from prices: per boat, the group, never the transfer', () => {
  assert.equal(minPrice(tables, 'boat-libreterre'), 1250);
  assert.equal(minPrice(tables, 'boat-viking'), 900);
  assert.equal(minPrice(tables, 'boats'), 900);
  assert.equal(minWasPrice(tables, 'boats'), 1000);
  assert.equal(minPrice(tables, 'boats-transfer'), null);
  assert.equal(minPrice(tables, 'nope'), null);
});

test('price range and count of the group leave the extra rows and the transfer out', () => {
  assert.equal(maxPrice(tables, 'boats'), 1300);
  assert.equal(priceCount(tables, 'boats'), 6);
});

test('a crossed-out price not above the charged one is an error', () => {
  assert.equal(wasPriceErrors(parsePriceTables(tableWith('<s>US$900</s> US$900'))).length, 1);
  assert.deepEqual(wasPriceErrors(parsePriceTables(tableWith('<s>US$1,000</s> US$900'))), []);
  assert.deepEqual(wasPriceErrors(tables), []);
});

test('fillPriceFrom writes the charged price, its crossed-out regular price first, and reports unknown scopes', () => {
  const result = fillPriceFrom('<strong data-price-from="boats">?</strong><b data-price-from="nope">?</b>', tables);
  assert.equal(result.html, '<s class="price-was">US$1,000</s> <strong data-price-from="boats">US$900</strong><b data-price-from="nope">?</b>');
  assert.deepEqual(result.unknown, ['nope']);
});

test('formatUsd', () => {
  assert.equal(formatUsd(1250), 'US$1,250');
  assert.equal(formatUsd(160), 'US$160');
});
