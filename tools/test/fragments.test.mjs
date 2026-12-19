/**
 * fragments.test.mjs — Tests for the pieces of src/partials/fleet.html that other pages reuse
 * (tools/lib/fragments.mjs): a boat's sheet inline, boat cards as links, and the price tables the form needs.
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { boatSheet, boatCards, hiddenPriceTables } from '../lib/fragments.mjs';
import { parsePriceTables } from '../lib/prices.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const fleet = fs.readFileSync(path.join(ROOT, 'src/partials/fleet.html'), 'utf8');
const BOAT_IDS = ['fp43', 'ocean-king', 'libreterre', 'cat-jacuzzi', 'viking', 'yacht-jacuzzi'];
const count = (html, pattern) => (html.match(pattern) || []).length;

test('boatSheet: the sheet inline, without dialog, close button, its own heading or a link to itself', () => {
  for (const id of BOAT_IDS) {
    const html = boatSheet(fleet, id);
    assert.match(html, new RegExp(`data-prices="boat-${id}"`), id);
    assert.match(html, new RegExp(`data-gallery="${id}"`), id);
    assert.match(html, /class="includes"/, id);
    assert.doesNotMatch(html, /<\/?dialog|data-boat-close|<h3|boat-sheet__more/, id);
    assert.equal(count(html, /<table\b/g), 1, `${id}: only its own table`);
    assert.equal(count(html, /<div\b/g), count(html, /<\/div>/g), `${id}: balanced markup`);
  }
});

test('boatCards: the boats asked for, in that order, as links to their pages', () => {
  const html = boatCards(fleet, ['libreterre', 'cat-jacuzzi']);
  assert.match(html, /^<ul class="fleet__grid">/);
  assert.deepEqual([...html.matchAll(/<a class="boat-card__open" href="\{\{page-url:boat-([\w-]+)\}\}">/g)].map((match) => match[1]), ['libreterre', 'cat-jacuzzi']);
  assert.doesNotMatch(html, /<button|<\/button>|data-boat-open|aria-controls|\sid="/);
  assert.equal(count(html, /<a\b/g), count(html, /<\/a>/g));
  assert.equal(count(html, /data-price-from="boat-/g), 2);
});

test('hiddenPriceTables and the sheet hold every price table exactly once', () => {
  const all = parsePriceTables(fleet).map((table) => table.id).sort();
  const boatPage = parsePriceTables(boatSheet(fleet, 'fp43') + hiddenPriceTables(fleet, ['fp43']));
  assert.deepEqual(boatPage.map((table) => table.id).sort(), all);
  const topicPage = hiddenPriceTables(fleet, []);
  assert.deepEqual(parsePriceTables(topicPage).map((table) => table.id).sort(), all);
  assert.match(topicPage, /^<div hidden data-price-tables>/);
});

test('an unknown boat is an error', () => {
  assert.throws(() => boatSheet(fleet, 'nope'), /nope/);
  assert.throws(() => boatCards(fleet, ['viking', 'nope']), /nope/);
});
