/**
 * fallbacks.test.mjs — What the page does when its scripts fail to load (a dropped download on a cruise ship's
 * Wi-Fi), and how long the still hero may keep the preloader up:
 * - the inline script of src/partials/head.html checks, once the page has loaded, which scripts started (each one
 *   marks <html> with "<name>-ready") and switches the matching fallback on: no-reveal (every [data-reveal] block
 *   shown), no-faq (every answer open), no-dialog (boat sheets inline), is-loaded (preloader gone);
 * - the inline script of src/partials/booking.html makes "Book on WhatsApp" and "Book by email" reach the business
 *   until booking.js marks the form data-ready;
 * - with no hero video, the preloader waits at most POSTER_WAIT_MS for the first photo of the hero.
 * The inline scripts run in a sandbox with small fakes of the document and window.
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

/**
 * A classList over a Set.
 * @param {string[]} initial - Classes already present.
 * @returns {object} add / remove / contains / toggle and the backing set.
 */
function classList(initial = []) {
  const set = new Set(initial);
  return {
    set,
    add: (...names) => names.forEach((name) => set.add(name)),
    remove: (...names) => names.forEach((name) => set.delete(name)),
    contains: (name) => set.has(name),
    toggle: (name, force) => ((force === undefined ? !set.has(name) : force) ? set.add(name) : set.delete(name))
  };
}

/**
 * Runs the inline script of src/partials/head.html.
 * @param {string[]} ready - Classes the page scripts already put on <html>.
 * @returns {{root: object, fire: Function, timers: Array<{fn: Function, ms: number}>}} The fake <html>, a function
 *   that fires the window load event, and the timers the script set.
 */
function runHeadScript(ready) {
  const script = read('src/partials/head.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  const root = { classList: classList(ready) };
  const listeners = {};
  const timers = [];
  const context = vm.createContext({
    document: { documentElement: root },
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }
  });
  context.window = context;
  context.addEventListener = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  vm.runInContext(script, context);
  return { root, fire: () => (listeners.load || []).forEach((fn) => fn()), timers };
}

test('head: once the page has loaded, every script that never started gets its fallback', () => {
  const page = runHeadScript([]);
  assert.ok(page.root.classList.contains('js'));
  page.fire();
  for (const name of ['no-reveal', 'no-faq', 'no-dialog', 'is-loaded']) {
    assert.ok(page.root.classList.contains(name), name);
  }
});

test('head: scripts that started keep the page as it is', () => {
  const page = runHeadScript(['reveal-ready', 'faq-ready', 'fleet-ready', 'preloader-ready']);
  page.fire();
  for (const name of ['no-reveal', 'no-faq', 'no-dialog', 'is-loaded']) {
    assert.ok(!page.root.classList.contains(name), name);
  }
});

test('head: the safety timer runs the same check if the load event never comes', () => {
  const page = runHeadScript([]);
  const timer = page.timers.find((item) => item.ms === 10000);
  assert.ok(timer, 'a 10 s safety timer');
  timer.fn();
  assert.ok(page.root.classList.contains('no-reveal') && page.root.classList.contains('is-loaded'));
});

test('every page script marks <html> as ready when it starts', () => {
  for (const [file, flag] of [['assets/js/reveal.js', 'reveal-ready'], ['assets/js/faq.js', 'faq-ready'],
    ['assets/js/fleet.js', 'fleet-ready'], ['assets/js/preloader.js', 'preloader-ready']]) {
    assert.match(read(file), new RegExp(`documentElement\\.classList\\.add\\('${flag}'\\)`), file);
  }
  assert.match(read('assets/js/booking.js'), /form\.setAttribute\('data-ready', ''\)/, 'booking.js marks the form');
});

test('the stylesheet shows what a missing script would have revealed', () => {
  const css = read('assets/css/styles.css');
  assert.match(css, /\.no-reveal \[data-reveal\][^{]*\{[^}]*opacity: 1;[^}]*transform: none;/);
  assert.match(css, /\.no-faq \.faq__panel[^{]*\{[^}]*grid-template-rows: 1fr;[^}]*visibility: visible;/);
  assert.match(css, /\.no-dialog \.boat-sheet/);
  // The fallback rules come after the hidden states they undo (same specificity: the later rule wins).
  assert.ok(css.indexOf('.no-reveal [data-reveal]') > css.indexOf('.js [data-reveal].is-visible'), 'reveal order');
  assert.ok(css.indexOf('.no-faq .faq__panel') > css.indexOf('.js .faq__panel'), 'faq order');
});

/**
 * Runs the inline script of src/partials/booking.html against a fake form.
 * @param {boolean} ready - Whether booking.js already marked the form.
 * @returns {object} The recorded window.open calls, the location, and functions that submit / click the email button.
 */
function runBookingFallback(ready) {
  const script = read('src/partials/booking.html').match(/<script>([\s\S]*?)<\/script>/)[1];
  const listeners = {};
  const mailListeners = [];
  const attributes = ready ? { 'data-ready': '' } : {};
  const mailButton = {
    getAttribute: (name) => (name === 'data-booking-email' ? 'popcruiseexcursions@gmail.com' : null),
    addEventListener: (type, fn) => mailListeners.push(fn)
  };
  const form = {
    hasAttribute: (name) => Object.prototype.hasOwnProperty.call(attributes, name),
    querySelector: (selector) => (selector === '[data-booking-email]' ? mailButton : null),
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); }
  };
  const opened = [];
  const location = { href: 'https://popcatamarantours.com/' };
  const context = vm.createContext({
    document: { querySelector: (selector) => (selector === '[data-booking-form]' ? form : null) },
    location
  });
  context.window = context;
  context.open = (...args) => { opened.push(args); return null; };
  vm.runInContext(script, context);
  return {
    opened,
    location,
    submit() {
      const event = { defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      (listeners.submit || []).forEach((fn) => fn(event));
      return event;
    },
    clickEmail: () => mailListeners.forEach((fn) => fn())
  };
}

test('booking fallback: before booking.js is ready, the buttons open WhatsApp and the email app', () => {
  const page = runBookingFallback(false);
  const event = page.submit();
  assert.ok(event.defaultPrevented, 'the form is never submitted');
  assert.deepEqual(page.opened.map((args) => args[0]), ['https://wa.me/18296277733']);
  page.clickEmail();
  assert.equal(page.location.href, 'mailto:popcruiseexcursions@gmail.com');
});

test('booking fallback: once booking.js is ready it stands aside', () => {
  const page = runBookingFallback(true);
  page.submit();
  page.clickEmail();
  assert.deepEqual(page.opened, []);
  assert.equal(page.location.href, 'https://popcatamarantours.com/');
});

/**
 * Runs assets/js/preloader.js with a hero video, or with the photo carousel, and records its timers.
 * @param {boolean} hasVideo - Whether the hero is a <video> with data-src (else, the carousel).
 * @param {string[]} [waitedFor] - Receives the photos it waits for.
 * @returns {number[]} The delays of the timers it set, in ms.
 */
function preloaderTimers(hasVideo, waitedFor = []) {
  const delays = [];
  const video = {
    readyState: 0,
    poster: 'assets/img/hero-catamaran.webp',
    getAttribute: (name) => ({ 'data-src': hasVideo ? 'assets/video/hero.mp4' : null, poster: 'assets/img/hero-catamaran.webp' }[name] ?? null),
    addEventListener: () => {}
  };
  const preloader = { classList: classList(), hidden: false };
  const context = vm.createContext({
    document: {
      documentElement: { classList: classList() },
      querySelector: (selector) => ({ '[data-preloader]': preloader, '[data-hero-video]': hasVideo ? video : null,
        '[data-hero-slide]': { src: 'assets/img/hero-catamaran.webp' } }[selector] || null)
    },
    matchMedia: () => ({ matches: false }),
    Image: class { constructor() { this.complete = false; } set src(url) { waitedFor.push(url); } },
    CustomEvent: function CustomEvent() {},
    dispatchEvent: () => {},
    setTimeout: (fn, ms) => { delays.push(ms); return delays.length; },
    Date
  });
  context.window = context;
  vm.runInContext(read('assets/js/preloader.js'), context);
  return delays;
}

test('preloader: with no video it waits at most 2.5 s for the first photo; with a video, up to 8 s', () => {
  const photos = [];
  assert.equal(Math.max(...preloaderTimers(false, photos)), 2500);
  assert.deepEqual(photos, ['assets/img/hero-catamaran.webp']);
  assert.equal(Math.max(...preloaderTimers(true)), 8000);
});
