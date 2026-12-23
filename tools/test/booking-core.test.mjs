/**
 * booking-core.test.mjs — Tests for the pure booking functions (assets/js/booking-core.js, window.SiteBookingCore)
 * and the WhatsApp link (assets/js/whatsapp.js, window.SiteWhatsApp): what a boat costs for a group, the port
 * transfer, the estimate per origin, the validation, the date "today" in the Dominican Republic, the booking
 * message and the boat named in the URL. The message keys come from the real dictionary
 * (assets/js/translations.js, read with the build's loader), so the tests also prove the keys exist.
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { loadDictionaries } from '../lib/dictionaries.mjs';
import { formatUsd } from '../lib/prices.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

/**
 * Runs a browser script in a sandbox with an empty document and returns its window.
 * @param {string} file - Script path from the repository root.
 * @returns {object} The sandbox window.
 */
function loadScript(file) {
  const context = vm.createContext({
    document: { querySelector: () => null, querySelectorAll: () => [] }
  });
  context.window = context;
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context);
  return context;
}

const core = loadScript('assets/js/booking-core.js').SiteBookingCore;
const { quoteBoat, quoteTransfer, estimate, validate, todayIn, messageLines, boatFromQuery } = core;
const W = loadScript('assets/js/whatsapp.js').SiteWhatsApp;
const dictionaries = loadDictionaries([path.join(ROOT, 'assets/js/translations.js')]);

const FP43 = { flat: 1100, capacity: 15, extra: 25, deposit: 400 };
const OCEAN_KING = { flat: 1000, capacity: 15, extra: 45, deposit: 400 };
const LIBRETERRE = { flat: 1250, capacity: 20, extra: 25, deposit: 550 };
const ROWS = [
  { min: 1, max: 8, amount: 160 }, { min: 9, max: 15, amount: 195 }, { min: 16, max: 20, amount: 300 },
  { min: 21, max: 28, amount: 375 }, { min: 29, max: 45, amount: 595 }
];
const SOSUA = [
  { min: 1, max: 8, amount: 50 }, { min: 9, max: 15, amount: 75 }, { min: 16, max: 20, amount: 100 },
  { min: 21, max: 28, amount: 150 }, { min: 29, max: 45, amount: 195 }
];
const CABARETE = [
  { min: 1, max: 8, amount: 65 }, { min: 9, max: 15, amount: 85 }, { min: 16, max: 20, amount: 120 },
  { min: 21, max: 28, amount: 150 }, { min: 29, max: 45, amount: 225 }
];
const TRANSFERS = { port: ROWS, sosua: SOSUA, cabarete: CABARETE };
const IDS = ['fp43', 'ocean-king', 'libreterre', 'cat-jacuzzi', 'viking', 'yacht-jacuzzi'];
const NAMES = { fp43: "Fountaine Pajot 43'", libreterre: "Libreterre · Privilege 52'" };
const TODAY = '2026-12-18';

const BLANK = {
  boat: 'fp43', date: '2026-12-20', people: 10, origin: '', port: 'unsure', ship: '', allAboard: '',
  portTransfer: false, zone: '', hotel: '', hotelTransfer: false, occasion: '', name: 'Ana'
};
const VALID_CRUISE = { ...BLANK, origin: 'cruise', port: 'taino-bay', ship: 'Wonder of the Seas', allAboard: '17:30' };
const VALID_HOTEL = { ...BLANK, origin: 'hotel', zone: 'sosua', hotel: 'Casa Marina' };
const VALID_OWN = { ...BLANK, origin: 'own' };

/**
 * Text helpers the browser hands to messageLines, in one language.
 * @param {string} lang - "en" or "es".
 * @returns {object} { t, format, boatName, date }.
 */
function textIn(lang) {
  const dict = dictionaries[lang];
  return {
    t: (key) => {
      assert.ok(Object.prototype.hasOwnProperty.call(dict, key), `missing ${lang} key ${key}`);
      return dict[key];
    },
    format: formatUsd,
    boatName: (id) => NAMES[id] || id,
    date: (value) => value
  };
}
const TEXT_EN = textIn('en');

test('boat within capacity: the flat price', () => {
  const quote = quoteBoat(FP43, 10);
  assert.equal(quote.total, 1100);
  assert.equal(quote.extraPeople, 0);
  assert.equal(quote.extraTotal, 0);
});

test('above capacity: extra per person', () => {
  assert.equal(quoteBoat(LIBRETERRE, 22).total, 1300);
  assert.equal(quoteBoat(LIBRETERRE, 22).extraPeople, 2);
  assert.equal(quoteBoat(OCEAN_KING, 16).total, 1045);
  assert.equal(quoteBoat(LIBRETERRE, 20).total, 1250);
});

test('a boat without an extra price charges no extras', () => {
  const quote = quoteBoat({ ...FP43, extra: null }, 18);
  assert.equal(quote.total, 1100);
  assert.equal(quote.extraEach, null);
});

test('transfer by group size, quoted above 45', () => {
  assert.deepEqual([1, 8, 9, 20, 21, 45].map((n) => quoteTransfer(ROWS, n).amount), [160, 160, 195, 300, 375, 595]);
  assert.deepEqual({ ...quoteTransfer(ROWS, 46) }, { state: 'quote', max: 45 });
});

test('estimate: cruise with transfer adds it; from the airport or another area it is quoted; on my own has none', () => {
  const base = { ...BLANK, boat: 'libreterre', people: 22 };
  const cruise = estimate({ ...base, origin: 'cruise', portTransfer: true }, LIBRETERRE, TRANSFERS);
  assert.equal(cruise.total, 1675);
  assert.equal(cruise.deposit, 550);
  assert.deepEqual({ ...cruise.transfer }, { state: 'priced', amount: 375 });
  const hotel = estimate({ ...base, origin: 'hotel', zone: 'other', hotelTransfer: true }, LIBRETERRE, TRANSFERS);
  assert.deepEqual({ ...hotel.transfer }, { state: 'quote', max: null });
  assert.equal(hotel.total, 1300);
  assert.equal(estimate({ ...base, origin: 'own' }, LIBRETERRE, TRANSFERS).transfer.state, 'none');
  assert.equal(estimate({ ...base, origin: 'cruise', portTransfer: false }, LIBRETERRE, TRANSFERS).total, 1300);
});

test('estimate: from a hotel in Sosúa or Cabarete the transfer has its own price by group size, added to the total', () => {
  const sizes = [1, 8, 9, 15, 16, 20, 21, 28, 29, 45];
  const expected = {
    sosua: [50, 50, 75, 75, 100, 100, 150, 150, 195, 195],
    cabarete: [65, 65, 85, 85, 120, 120, 150, 150, 225, 225]
  };
  for (const [zone, amounts] of Object.entries(expected)) {
    sizes.forEach((people, index) => {
      const values = { ...VALID_HOTEL, zone, people, hotelTransfer: true };
      const result = estimate(values, LIBRETERRE, TRANSFERS);
      assert.deepEqual({ ...result.transfer }, { state: 'priced', amount: amounts[index] }, `${zone}, ${people}`);
      assert.equal(result.total, result.boat.total + amounts[index], `${zone}, ${people}`);
    });
    const large = estimate({ ...VALID_HOTEL, zone, people: 46, hotelTransfer: true }, LIBRETERRE, TRANSFERS);
    assert.deepEqual({ ...large.transfer }, { state: 'quote', max: 45 }, `${zone}: above 45`);
    assert.equal(estimate({ ...VALID_HOTEL, zone }, FP43, TRANSFERS).transfer.state, 'none', `${zone}: not switched on`);
  }
});

test('estimate: the transfer switched on before choosing the area has no price yet', () => {
  for (const zone of ['', 'constructor']) {
    const result = estimate({ ...VALID_HOTEL, zone, hotelTransfer: true }, FP43, TRANSFERS);
    assert.deepEqual({ ...result.transfer }, { state: 'zone' });
    assert.equal(result.total, 1100);
  }
});

test('estimate: a cruise group above 45 gets its transfer quoted, never priced', () => {
  const result = estimate({ ...VALID_CRUISE, boat: 'libreterre', people: 46, portTransfer: true }, LIBRETERRE, TRANSFERS);
  assert.deepEqual({ ...result.transfer }, { state: 'quote', max: 45 });
  assert.equal(result.total, 1250 + 26 * 25);
});

test('switching origin: the other branch never counts', () => {
  const leftOver = { ...VALID_HOTEL, portTransfer: true, hotelTransfer: false };
  assert.equal(estimate(leftOver, FP43, TRANSFERS).transfer.state, 'none');
  assert.equal(estimate({ ...VALID_OWN, portTransfer: true, hotelTransfer: true }, FP43, TRANSFERS).transfer.state, 'none');
  const own = { ...VALID_CRUISE, origin: 'own' };
  assert.deepEqual({ ...validate(own, TODAY, IDS) }, {});
  const text = messageLines(own, estimate(own, FP43, TRANSFERS), TEXT_EN).join('\n');
  assert.ok(!text.includes('Wonder of the Seas'), text);
  assert.ok(!text.includes('17:30'), text);
  const hotelWithShip = { ...VALID_HOTEL, ship: 'Wonder of the Seas' };
  assert.ok(!messageLines(hotelWithShip, estimate(hotelWithShip, FP43, TRANSFERS), TEXT_EN).join('\n').includes('Wonder'));
});

test('validation: a valid booking for each origin has no errors', () => {
  for (const values of [VALID_CRUISE, VALID_HOTEL, VALID_OWN]) {
    assert.deepEqual({ ...validate(values, TODAY, IDS) }, {}, values.origin);
  }
});

test('validation per origin', () => {
  assert.deepEqual({ ...validate({ ...VALID_CRUISE, ship: '  ', allAboard: '' }, TODAY, IDS) },
    { ship: 'booking.error.ship', allAboard: 'booking.error.allAboard' });
  assert.equal(validate({ ...VALID_CRUISE, allAboard: '25:00' }, TODAY, IDS).allAboard, 'booking.error.allAboard');
  assert.deepEqual({ ...validate({ ...VALID_HOTEL, hotel: ' ' }, TODAY, IDS) }, { hotel: 'booking.error.hotel' });
  for (const zone of ['', 'constructor']) {
    assert.deepEqual({ ...validate({ ...VALID_HOTEL, zone }, TODAY, IDS) }, { zone: 'booking.error.zone' });
  }
  assert.deepEqual({ ...validate({ ...VALID_HOTEL, zone: 'other' }, TODAY, IDS) }, {});
  assert.deepEqual({ ...validate({ ...VALID_OWN, origin: '' }, TODAY, IDS) }, { origin: 'booking.error.origin' });
  assert.deepEqual({ ...validate({ ...VALID_OWN, origin: 'boat' }, TODAY, IDS) }, { origin: 'booking.error.origin' });
});

test('validation: boat, date, people and name', () => {
  assert.equal(validate({ ...VALID_OWN, boat: 'constructor' }, TODAY, IDS).boat, 'booking.error.boat');
  assert.equal(validate({ ...VALID_OWN, date: '' }, TODAY, IDS).date, 'booking.error.date');
  assert.equal(validate({ ...VALID_OWN, date: '2026-02-31' }, TODAY, IDS).date, 'booking.error.date');
  assert.equal(validate({ ...VALID_OWN, date: '2026-12-17' }, TODAY, IDS).date, 'booking.error.datePast');
  assert.equal(validate({ ...VALID_OWN, date: TODAY }, TODAY, IDS).date, undefined);
  assert.equal(validate({ ...VALID_OWN, people: 101 }, TODAY, IDS).people, 'booking.error.people');
  assert.equal(validate({ ...VALID_OWN, people: 100 }, TODAY, IDS).people, undefined, '100 people: the team answers, no limit per boat');
  assert.equal(validate({ ...VALID_OWN, people: 0 }, TODAY, IDS).people, 'booking.error.people');
  assert.equal(validate({ ...VALID_OWN, people: 2.5 }, TODAY, IDS).people, 'booking.error.people');
  assert.equal(validate({ ...VALID_OWN, people: NaN }, TODAY, IDS).people, 'booking.error.people');
  assert.equal(validate({ ...VALID_OWN, name: ' ' }, TODAY, IDS).name, 'booking.error.name');
});

test('today is the Dominican date', () => {
  assert.equal(todayIn('America/Santo_Domingo', new Date('2026-12-19T02:30:00Z')), '2026-12-18');
  assert.equal(todayIn('America/Santo_Domingo', new Date('2026-12-19T04:30:00Z')), '2026-12-19');
});

test('message: cruise guest, with every line the team needs', () => {
  const values = { ...VALID_CRUISE, boat: 'libreterre', people: 22, portTransfer: true, occasion: 'Birthday' };
  const text = messageLines(values, estimate(values, LIBRETERRE, TRANSFERS), TEXT_EN).join('\n');
  for (const part of ['Libreterre', '2026-12-20', '22', 'Taíno Bay', 'Wonder of the Seas', '17:30', 'US$375',
    'US$1,675', 'US$550', 'Birthday', 'Ana']) {
    assert.ok(text.includes(part), `${part} in:\n${text}`);
  }
  assert.ok(text.startsWith(dictionaries.en['booking.msg.greeting']), text);
});

test('message: a hotel in Cabarete, with its transfer priced', () => {
  const values = { ...VALID_HOTEL, zone: 'cabarete', hotel: 'Velero', hotelTransfer: true };
  for (const [lang, parts] of [['en', ['Hotel in Cabarete — Velero', 'hotel ↔ Sosúa beach round trip, US$85', 'US$1,185']],
    ['es', ['Hotel en Cabarete — Velero', 'ida y vuelta hotel ↔ playa de Sosúa, US$85', 'US$1,185']]]) {
    const text = messageLines(values, estimate(values, FP43, TRANSFERS), textIn(lang)).join('\n');
    for (const part of parts) assert.ok(text.includes(part), `${part} in:\n${text}`);
    assert.ok(!text.includes(dictionaries[lang]['booking.msg.transferQuote']), text);
  }
});

test('message: a guest from another area asks for a transfer quote; occasion only when given', () => {
  const values = { ...VALID_HOTEL, zone: 'other', hotel: 'Playa Dorada', hotelTransfer: true };
  const text = messageLines(values, estimate(values, FP43, TRANSFERS), TEXT_EN).join('\n');
  assert.ok(text.includes('Playa Dorada'), text);
  assert.ok(text.includes(dictionaries.en['booking.msg.transferQuote']), text);
  assert.ok(!text.includes(dictionaries.en['booking.msg.occasion']), text);
});

test('message: on my own says the group meets at the beach, with no transfer line', () => {
  const text = messageLines(VALID_OWN, estimate(VALID_OWN, FP43, TRANSFERS), TEXT_EN).join('\n');
  assert.ok(text.includes(dictionaries.en['booking.msg.fromOwn']), text);
  assert.ok(!text.includes(dictionaries.en['booking.msg.transfer']), text);
});

test('message: written in Spanish from the Spanish dictionary', () => {
  const values = { ...VALID_CRUISE, port: 'unsure' };
  const text = messageLines(values, estimate(values, FP43, TRANSFERS), textIn('es')).join('\n');
  assert.ok(text.startsWith(dictionaries.es['booking.msg.greeting']), text);
  assert.ok(text.includes(dictionaries.es['booking.port.unsure']), text);
});

test('message: one extra person reads in the singular in Spanish', () => {
  const one = { ...VALID_OWN, people: 16 };
  const textOne = messageLines(one, estimate(one, FP43, TRANSFERS), textIn('es')).join('\n');
  assert.ok(textOne.includes('1 adicional × US$25'), textOne);
  assert.ok(!textOne.includes('1 adicionales'), textOne);
  const two = { ...VALID_OWN, people: 17 };
  assert.ok(messageLines(two, estimate(two, FP43, TRANSFERS), textIn('es')).join('\n').includes('2 adicionales × US$25'));
});

test('boat from ?boat=', () => {
  assert.equal(boatFromQuery('?boat=viking', IDS), 'viking');
  assert.equal(boatFromQuery('?lang=en&boat=cat-jacuzzi', IDS), 'cat-jacuzzi');
  assert.equal(boatFromQuery('?boat=constructor', IDS), null);
  assert.equal(boatFromQuery('?boat=%E0%A4%A', IDS), null);
  assert.equal(boatFromQuery('', IDS), null);
});

test('WhatsApp URL encodes accents, emoji, & # and line breaks', () => {
  const message = 'Ana & Luis 🎉 #1\nHotel Río';
  assert.equal(W.url(message), `https://wa.me/18296277733?text=${encodeURIComponent(message)}`);
  assert.equal(W.url(''), 'https://wa.me/18296277733');
});

test('the WhatsApp link with the booking is clicked outside the page, where Google Analytics cannot read it', () => {
  const links = [];
  const context = vm.createContext({
    document: {
      querySelectorAll: () => [],
      createElement: () => { const link = { clicks: 0, click() { this.clicks += 1; } }; links.push(link); return link; },
      get body() { throw new Error('the link must not be added to the page'); }
    }
  });
  context.window = context;
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/whatsapp.js'), 'utf8'), context);
  context.SiteWhatsApp.open('Ana, 6');
  assert.deepEqual(links.map(({ href, target, rel, clicks }) => ({ href, target, rel, clicks })),
    [{ href: 'https://wa.me/18296277733?text=Ana%2C%206', target: '_blank', rel: 'noopener', clicks: 1 }]);
});
