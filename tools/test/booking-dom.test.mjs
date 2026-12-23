/**
 * booking-dom.test.mjs — Tests for the form wiring of assets/js/booking.js, run in a sandbox with a small fake of
 * the booking form (only what booking.js touches: its fields, error boxes, origin groups, estimate and status), the
 * real dictionaries and i18n.js, the real booking-core.js and formspree.js, a price table stub, a WhatsApp stub and
 * a stand-in for fetch (no test ever reaches Formspree).
 * Covers: the origin groups, clearing an error once the visitor fixes it, the "choose a boat" placeholder, the
 * estimate in the singular for one extra person, the message sent, and booking by email.
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

const PRICES = {
  fp43: { flat: 1100, capacity: 15, extra: 25, deposit: 400 },
  libreterre: { flat: 1250, capacity: 20, extra: 25, deposit: 550 }
};
const ROWS = [{ min: 1, max: 8, amount: 160 }, { min: 9, max: 15, amount: 195 }, { min: 16, max: 20, amount: 300 },
  { min: 21, max: 28, amount: 375 }, { min: 29, max: 45, amount: 595 }];
const TRANSFERS = { port: ROWS, sosua: [{ min: 1, max: 15, amount: 75 }], cabarete: [{ min: 1, max: 15, amount: 85 }] };

/** A fake element: attributes, children, listeners, text and the few properties booking.js reads. */
class FakeElement {
  constructor(tag, attributes = {}) {
    this.tagName = tag.toUpperCase();
    this.attributes = { ...attributes };
    this.children = [];
    this.listeners = {};
    this.hidden = false;
    this.value = '';
    this.checked = false;
    this.ownText = '';
    this.className = '';
    const classes = new Set();
    this.classList = {
      add: (name) => classes.add(name),
      remove: (name) => classes.delete(name),
      contains: (name) => classes.has(name),
      toggle: (name, force) => ((force === undefined ? !classes.has(name) : force) ? classes.add(name) : classes.delete(name))
    };
  }

  get textContent() {
    return [this.ownText, ...this.children.map((child) => child.textContent)].filter(Boolean).join(' | ');
  }

  set textContent(text) {
    this.ownText = text;
    this.children = [];
  }

  getAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name) ? this.attributes[name] : null; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); }
  appendChild(child) { this.children.push(child); return child; }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  focus() { FakeElement.focused = this; }
}

/**
 * Builds the fake form, loads the scripts and returns handles to drive it.
 * @param {{lang?: string, placeholder?: boolean, search?: string, defaults?: Record<string, string>}} [options] - Page
 *   language, whether the boat select starts on the "choose a boat" placeholder (as the real partial does),
 *   location.search, and the form's data-default-* attributes; formspree: false = formspree.js did not load;
 *   answer = what the stand-in for fetch returns.
 * @returns {object} The form pieces, helpers that fire events, the WhatsApp messages and the emails sent.
 */
function loadForm({ lang = 'en', placeholder = true, search = '', defaults = {}, formspree = true,
  answer = () => Promise.resolve({ ok: true }) } = {}) {
  const field = (name, extra = {}) => Object.assign(new FakeElement('input', { name }), { name }, extra);
  const boatOptions = [
    ...(placeholder ? [{ value: '', text: 'Choose a boat' }] : []),
    { value: 'fp43', text: "Fountaine Pajot 43'" },
    { value: 'libreterre', text: "Libreterre · Privilege 52'" }
  ];
  const boat = field('boat', { options: boatOptions, value: boatOptions[0].value });
  Object.defineProperty(boat, 'selectedIndex', { get: () => boat.options.findIndex((option) => option.value === boat.value) });
  const elements = {
    boat,
    date: field('date'),
    people: field('people'),
    port: field('port', { value: 'unsure' }),
    ship: field('ship'),
    allAboard: field('allAboard'),
    portTransfer: field('portTransfer'),
    zone: field('zone'),
    hotel: field('hotel'),
    hotelTransfer: field('hotelTransfer'),
    occasion: field('occasion'),
    name: field('name'),
    email: field('email')
  };
  const radios = ['cruise', 'hotel', 'own'].map((value) => field('origin', { value }));
  const fieldset = new FakeElement('fieldset');
  const errorBoxes = Object.fromEntries(['boat', 'date', 'people', 'origin', 'allAboard', 'ship', 'zone', 'hotel', 'name', 'email']
    .map((name) => [name, Object.assign(new FakeElement('p', { 'data-error-for': name }), { hidden: true })]));
  const groups = ['cruise', 'hotel'].map((name) => Object.assign(new FakeElement('div', { 'data-origin-group': name }), { hidden: true }));
  const estimate = new FakeElement('div');
  const status = new FakeElement('p');
  const mailButton = new FakeElement('button', { 'data-booking-email': 'popcatamarantours@gmail.com',
    'data-formspree-endpoint': 'https://formspree.io/f/test' });
  const mailLabel = new FakeElement('span');
  const emailStep = Object.assign(new FakeElement('div'), { hidden: true });
  const form = new FakeElement('form', defaults);
  form.elements = elements;
  form.querySelector = (selector) => {
    if (selector === '[data-booking-email]') return mailButton;
    if (selector === '[data-email-label]') return mailLabel;
    if (selector === '[data-email-step]') return emailStep;
    if (selector === '[data-estimate]') return estimate;
    if (selector === '[data-booking-status]') return status;
    if (selector === '.booking-origin') return fieldset;
    if (selector === 'input[name="origin"]:checked') return radios.find((radio) => radio.checked) || null;
    if (selector === 'input[name="origin"]') return radios[0];
    const error = selector.match(/^\[data-error-for="([^"]+)"\]$/);
    if (error) return errorBoxes[error[1]] || null;
    throw new Error(`fake form: unsupported selector ${selector}`);
  };
  form.querySelectorAll = (selector) => {
    if (selector === '[data-origin-group]') return groups;
    if (selector === '[data-error-for]') return Object.values(errorBoxes);
    if (selector === 'input[name="origin"]') return radios;
    throw new Error(`fake form: unsupported selector ${selector}`);
  };

  const sent = [];
  const emails = [];
  const announced = [];
  const location = { search, href: 'https://popcatamarantours.com/' };
  const html = new FakeElement('html', { lang });
  const context = vm.createContext({
    document: {
      documentElement: html,
      querySelector: (selector) => (selector === '[data-booking-form]' ? form : null),
      createElement: (tag) => new FakeElement(tag),
      addEventListener: () => {}
    },
    location,
    fetch: (url, init) => {
      emails.push({ url, fields: Object.fromEntries(new URLSearchParams(String(init.body))) });
      return answer();
    },
    URLSearchParams,
    setTimeout: () => 1,
    clearTimeout: () => {},
    SitePrices: {
      boat: (id) => (Object.prototype.hasOwnProperty.call(PRICES, id) ? PRICES[id] : null),
      transfers: () => TRANSFERS,
      format: (amount) => `US$${amount.toLocaleString('en-US')}`
    },
    SiteWhatsApp: { open: (message) => sent.push(message), url: () => '' },
    localStorage: { getItem: () => null, setItem: () => {} },
    CustomEvent: class { constructor(type, init) { Object.assign(this, { type, ...init }); } },
    dispatchEvent: (event) => announced.push({ type: event.type, detail: { ...event.detail } }),
    Intl,
    Date
  });
  context.window = context;
  context.addEventListener = () => {};
  for (const file of ['translations', 'i18n', 'booking-core', ...(formspree ? ['formspree'] : []), 'booking']) {
    vm.runInContext(read(`assets/js/${file}.js`), context);
  }
  const fire = (type, target) => (form.listeners[type] || []).forEach((fn) => fn({ target, preventDefault() {} }));
  return {
    form, elements, radios, fieldset, errorBoxes, groups, estimate, status, sent, emails, announced, location, emailStep, mailButton, mailLabel,
    /** Checks an origin radio as a click would (input, then change). */
    chooseOrigin(value) {
      const radio = radios.find((item) => item.value === value);
      radios.forEach((item) => { item.checked = item === radio; });
      fire('input', radio);
      fire('change', radio);
    },
    /** Types a value into a field (input event). */
    type(name, value) {
      elements[name].value = value;
      fire('input', elements[name]);
      fire('change', elements[name]);
    },
    submit: () => fire('submit', form),
    /** Clicks "Book by email" and waits for the stand-in of fetch to answer. */
    async clickEmail() {
      mailButton.listeners.click.forEach((fn) => fn({ target: mailButton, preventDefault() {} }));
      await new Promise((resolve) => setImmediate(resolve));
    },
    /** Presses a key in the email field; returns whether the browser's own action was prevented. */
    async pressInEmail(key) {
      let prevented = false;
      (elements.email.listeners.keydown || []).forEach((fn) => fn({ key, target: elements.email, preventDefault() { prevented = true; } }));
      await new Promise((resolve) => setImmediate(resolve));
      return prevented;
    },
    /** Fills a valid booking without an email address. */
    fillBooking() {
      for (const [name, value] of [['boat', 'fp43'], ['date', '2099-01-10'], ['people', '10'], ['name', 'Ana']]) this.type(name, value);
      this.chooseOrigin('own');
    }
  };
}

test('choosing an origin shows its field group and hides the other', () => {
  const page = loadForm();
  page.chooseOrigin('cruise');
  assert.deepEqual(page.groups.map((group) => group.hidden), [false, true]);
  page.chooseOrigin('hotel');
  assert.deepEqual(page.groups.map((group) => group.hidden), [true, false]);
  page.chooseOrigin('own');
  assert.deepEqual(page.groups.map((group) => group.hidden), [true, true]);
});

test('choosing an origin after the error clears its red border, its message and the status line', () => {
  const page = loadForm();
  page.type('boat', 'fp43');
  page.submit();
  assert.equal(page.fieldset.getAttribute('aria-invalid'), 'true');
  assert.equal(page.errorBoxes.origin.hidden, false);
  assert.ok(page.status.textContent.length > 0, 'status says to check the fields');
  page.chooseOrigin('hotel');
  assert.equal(page.errorBoxes.origin.hidden, true, 'message hidden');
  assert.equal(page.fieldset.getAttribute('aria-invalid'), null, 'border cleared');
  // Other fields still have errors: the status stays until they are fixed too.
  assert.ok(page.status.textContent.length > 0);
  for (const [name, value] of [['date', '2099-01-10'], ['people', '10'], ['name', 'Ana'], ['zone', 'sosua'], ['hotel', 'Casa Marina']]) {
    page.type(name, value);
  }
  assert.equal(page.status.textContent, '', 'status cleared once every error is fixed');
});

test('no boat chosen: the form asks for one instead of booking the first boat', () => {
  const page = loadForm();
  assert.equal(page.elements.boat.value, '', 'starts on the placeholder');
  for (const [name, value] of [['date', '2099-01-10'], ['people', '10'], ['name', 'Ana']]) page.type(name, value);
  page.chooseOrigin('own');
  page.submit();
  assert.equal(page.errorBoxes.boat.hidden, false, 'boat error shown');
  assert.equal(page.sent.length, 0, 'nothing sent');
  page.type('boat', 'libreterre');
  page.submit();
  assert.equal(page.sent.length, 1);
  assert.ok(page.sent[0].includes("Libreterre · Privilege 52'"), page.sent[0]);
});

test('one extra person reads in the singular in the estimate (English and Spanish)', () => {
  const en = loadForm();
  en.type('boat', 'fp43');
  en.type('people', '16');
  assert.ok(en.estimate.textContent.includes('1 extra person × US$25'), en.estimate.textContent);
  en.type('people', '17');
  assert.ok(en.estimate.textContent.includes('2 extra people × US$25'), en.estimate.textContent);
  const es = loadForm({ lang: 'es' });
  es.type('boat', 'fp43');
  es.type('people', '16');
  assert.ok(es.estimate.textContent.includes('1 persona adicional × US$25'), es.estimate.textContent);
});

test('from a hotel, the estimate prices the transfer once the area is chosen, and quotes it from other areas', () => {
  const page = loadForm({ lang: 'es' });
  page.type('boat', 'fp43');
  page.type('people', '10');
  page.chooseOrigin('hotel');
  page.elements.hotelTransfer.checked = true;
  page.type('hotel', 'Velero');
  assert.ok(page.estimate.textContent.includes('Elige tu zona para ver el precio'), page.estimate.textContent);
  page.type('zone', 'cabarete');
  assert.ok(page.estimate.textContent.includes('Transporte | US$85'), page.estimate.textContent);
  assert.ok(page.estimate.textContent.includes('Total estimado | US$1,185'), page.estimate.textContent);
  page.type('zone', 'sosua');
  assert.ok(page.estimate.textContent.includes('Total estimado | US$1,175'), page.estimate.textContent);
  page.type('zone', 'other');
  assert.ok(page.estimate.textContent.includes('te lo cotizamos por WhatsApp o correo'), page.estimate.textContent);
  assert.ok(page.estimate.textContent.includes('Total estimado | US$1,100'), page.estimate.textContent);
});

test('from a hotel without an area, the form asks for it and sends nothing', () => {
  const page = loadForm();
  page.fillBooking();
  page.chooseOrigin('hotel');
  page.type('hotel', 'Velero');
  page.submit();
  assert.equal(page.errorBoxes.zone.hidden, false, 'area error shown');
  assert.equal(page.sent.length, 0, 'nothing sent');
  page.type('zone', 'cabarete');
  page.submit();
  assert.equal(page.sent.length, 1);
});

test('?boat= still preselects a boat over the placeholder', () => {
  const page = loadForm({ search: '?boat=libreterre' });
  assert.equal(page.elements.boat.value, 'libreterre');
});

test('a boat page starts on its boat, and ?boat= wins over it', () => {
  const page = loadForm({ defaults: { 'data-default-boat': 'fp43' } });
  assert.equal(page.elements.boat.value, 'fp43');
  const other = loadForm({ defaults: { 'data-default-boat': 'fp43' }, search: '?boat=libreterre' });
  assert.equal(other.elements.boat.value, 'libreterre');
  assert.equal(loadForm({ defaults: { 'data-default-boat': 'nope' } }).elements.boat.value, '', 'an unknown boat is ignored');
});

test('a port page starts on "cruise ship" with its port, and the visitor can still change it', () => {
  const page = loadForm({ defaults: { 'data-default-origin': 'cruise', 'data-default-port': 'amber-cove' } });
  assert.deepEqual(page.radios.map((radio) => radio.checked), [true, false, false]);
  assert.deepEqual(page.groups.map((group) => group.hidden), [false, true]);
  assert.equal(page.elements.port.value, 'amber-cove');
  page.chooseOrigin('own');
  assert.deepEqual(page.groups.map((group) => group.hidden), [true, true]);
});

test('without defaults the form starts empty, as on the home page', () => {
  const page = loadForm();
  assert.deepEqual(page.radios.map((radio) => radio.checked), [false, false, false]);
  assert.equal(page.elements.port.value, 'unsure');
});

test('"Book by email" checks the booking first, then asks for the email address, then sends it through Formspree', async () => {
  const page = loadForm();
  await page.clickEmail();
  assert.equal(page.errorBoxes.boat.hidden, false, 'the booking is checked first');
  assert.equal(page.emailStep.hidden, true, 'no email field yet');
  page.fillBooking();
  await page.clickEmail();
  assert.equal(page.emailStep.hidden, false, 'email field shown');
  assert.equal(FakeElement.focused, page.elements.email, 'and focused');
  assert.equal(page.mailLabel.textContent, 'Send request');
  assert.equal(page.errorBoxes.email.hidden, true, 'no error before the first try');
  assert.equal(page.emails.length, 0);
  page.type('email', ' ana@example.com ');
  await page.clickEmail();
  assert.equal(page.emails.length, 1);
  assert.equal(page.emails[0].url, 'https://formspree.io/f/test');
  const { _subject: subject, message, email } = page.emails[0].fields;
  assert.equal(email, 'ana@example.com', 'the address the team replies to');
  assert.equal(subject, "Booking: Fountaine Pajot 43', Saturday, January 10, 2099");
  for (const text of ["Fountaine Pajot 43'", 'US$1,100', 'Ana', 'January 10, 2099']) assert.ok(message.includes(text), message);
  assert.ok(page.status.textContent.includes('ana@example.com'), page.status.textContent);
  assert.equal(page.status.classList.contains('is-error'), false);
  assert.equal(page.location.href, 'https://popcatamarantours.com/', 'the email app never opens');
  assert.equal(page.sent.length, 0, 'nor WhatsApp');
});

test('a wrong email address is marked, and nothing is sent until it is fixed', async () => {
  const page = loadForm({ lang: 'es' });
  page.fillBooking();
  await page.clickEmail();
  page.type('email', 'ana@example');
  await page.clickEmail();
  assert.equal(page.emails.length, 0);
  assert.equal(page.errorBoxes.email.hidden, false);
  assert.ok(page.errorBoxes.email.textContent.includes('correo válido'), page.errorBoxes.email.textContent);
  assert.equal(page.elements.email.getAttribute('aria-invalid'), 'true');
  page.type('email', 'ana@example.com');
  assert.equal(page.errorBoxes.email.hidden, true, 'cleared as the visitor fixes it');
  await page.clickEmail();
  assert.equal(page.emails.length, 1);
});

test('WhatsApp never asks for the email address', async () => {
  const page = loadForm();
  page.fillBooking();
  await page.clickEmail();
  page.type('email', 'nope');
  await page.clickEmail();
  page.submit();
  assert.equal(page.sent.length, 1);
  assert.equal(page.errorBoxes.email.hidden, true);
});

test('while the request is on its way a second click sends nothing, and the same request is never sent twice', async () => {
  let accept;
  const page = loadForm({ answer: () => new Promise((resolve) => { accept = () => resolve({ ok: true }); }) });
  page.fillBooking();
  await page.clickEmail();
  page.type('email', 'ana@example.com');
  await page.clickEmail();
  assert.equal(page.mailButton.getAttribute('aria-disabled'), 'true');
  assert.equal(page.mailLabel.textContent, 'Sending…');
  await page.clickEmail();
  assert.equal(page.emails.length, 1, 'waiting');
  accept();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(page.mailButton.getAttribute('aria-disabled'), 'false');
  const received = page.status.textContent;
  await page.clickEmail();
  assert.equal(page.emails.length, 1, 'already received');
  assert.equal(page.status.textContent, received, 'and says so again');
  page.type('people', '12');
  assert.equal(page.status.textContent, '', 'a changed booking is not the one received');
  await page.clickEmail();
  assert.equal(page.emails.length, 2);
});

test('when Formspree does not take the request the form says so, and it can be sent again', async () => {
  for (const failure of [() => Promise.resolve({ ok: false }), () => Promise.reject(new Error('offline'))]) {
    const page = loadForm({ answer: failure });
    page.fillBooking();
    await page.clickEmail();
    page.type('email', 'ana@example.com');
    await page.clickEmail();
    assert.equal(page.status.classList.contains('is-error'), true);
    assert.ok(page.status.textContent.includes('WhatsApp'), page.status.textContent);
    await page.clickEmail();
    assert.equal(page.emails.length, 2, 'tried again');
  }
});

test('Enter in the email field sends by email, not by WhatsApp', async () => {
  const page = loadForm();
  page.fillBooking();
  await page.clickEmail();
  page.type('email', 'ana@example.com');
  assert.equal(await page.pressInEmail('a'), false);
  assert.equal(await page.pressInEmail('Enter'), true, 'the form is not submitted');
  assert.equal(page.emails.length, 1);
  assert.equal(page.sent.length, 0);
});

test('without formspree.js, "Book by email" still opens the email app with the booking written', async () => {
  const page = loadForm({ formspree: false });
  page.fillBooking();
  await page.clickEmail();
  assert.match(page.location.href, /^mailto:popcatamarantours@gmail\.com\?subject=Booking/);
  assert.equal(page.emailStep.hidden, true);
  assert.equal(page.emails.length, 0);
});

test('a booking is announced with its channel and nothing else, once it is sent', async () => {
  const page = loadForm({ lang: 'en' });
  page.submit();
  assert.deepEqual(page.announced, [], 'not while the form has errors');
  page.fillBooking();
  page.submit();
  assert.deepEqual(page.announced, [{ type: 'booking:sent', detail: { channel: 'whatsapp' } }]);
  await page.clickEmail();
  assert.equal(page.announced.length, 1, 'not when it only asks for the email address');
  page.type('email', 'ana@example.com');
  await page.clickEmail();
  assert.deepEqual(page.announced[1], { type: 'booking:sent', detail: { channel: 'email' } });
});
