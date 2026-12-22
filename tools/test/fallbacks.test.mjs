/**
 * fallbacks.test.mjs — What the page does when its scripts fail to load (a dropped download on a cruise ship's
 * Wi-Fi), and how long the still hero may keep the preloader up:
 * - the inline script of src/partials/head.html checks, once the page has loaded, which scripts started (each one
 *   marks <html> with "<name>-ready") and switches the matching fallback on: no-reveal (every [data-reveal] block
 *   shown), no-faq (every answer open), no-dialog (boat sheets inline), is-loaded (preloader gone);
 * - the inline script of src/partials/booking.html makes "Book on WhatsApp" and "Book by email" reach the business
 *   until booking.js marks the form data-ready;
 * - with no hero video, the preloader waits at most PHOTO_MAX_WAIT_MS for the first photo of the hero, and with the
 *   photo ready it is over in about a second;
 * - the inline script of src/index.html skips the preloader for a visitor who is already on the site.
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
    getAttribute: (name) => (name === 'data-booking-email' ? 'popcatamarantours@gmail.com' : null),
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
  assert.equal(page.location.href, 'mailto:popcatamarantours@gmail.com');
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

test('preloader: with no video it waits at most 0.8 s for the first photo; with a video, up to 8 s', () => {
  const photos = [];
  assert.equal(Math.max(...preloaderTimers(false, photos)), 800);
  assert.deepEqual(photos, ['assets/img/hero-catamaran.webp']);
  assert.equal(Math.max(...preloaderTimers(true)), 8000);
});

/**
 * Runs assets/js/preloader.js on a virtual clock until no timer is left.
 * @param {object} options - What the page looks like.
 * @param {boolean} [options.photoReady] - The first photo is already in the cache (else, it never arrives).
 * @param {number} [options.paintedFor] - How long the intro was on screen before the script started, in ms.
 * @param {string[]} [options.rootClasses] - Classes the head scripts already put on <html>.
 * @returns {{loadedAt: number|null, hidden: boolean}} When the hero copy came in, in ms after the script started
 *   (null: never), and whether the intro ended up hidden.
 */
function playPreloader({ photoReady = true, paintedFor = 0, rootClasses = [] } = {}) {
  let now = 5000;
  let loadedAt = null;
  const start = now;
  const queue = [];
  const preloader = { classList: classList(), hidden: false };
  const context = vm.createContext({
    document: {
      documentElement: { classList: classList(rootClasses) },
      querySelector: (selector) => ({ '[data-preloader]': preloader,
        '[data-hero-slide]': { src: 'assets/img/hero-catamaran.webp' } }[selector] || null)
    },
    matchMedia: () => ({ matches: false }),
    Image: class { constructor() { this.complete = photoReady; } set src(url) { this.url = url; } },
    CustomEvent: function CustomEvent(type) { this.type = type; },
    dispatchEvent: (event) => { if (event.type === 'site:loaded') loadedAt = now - start; },
    setTimeout: (fn, ms) => { queue.push({ fn, at: now + ms }); return queue.length; },
    performance: { now: () => now, getEntriesByType: (type) => (type === 'paint' ? [{ startTime: start - paintedFor }] : []) },
    Date: { now: () => now }
  });
  context.window = context;
  vm.runInContext(read('assets/js/preloader.js'), context);
  while (queue.length) {
    queue.sort((a, b) => a.at - b.at);
    const next = queue.shift();
    now = next.at;
    next.fn();
  }
  return { loadedAt, hidden: preloader.hidden };
}

test('preloader: the intro takes about a second, and never more than a second and a half', () => {
  const ready = playPreloader();
  assert.ok(ready.loadedAt >= 800 && ready.loadedAt <= 1000, `photo ready: ${ready.loadedAt} ms`);
  assert.equal(ready.hidden, true);
  const slow = playPreloader({ photoReady: false });
  assert.ok(slow.loadedAt <= 1500, `photo never arrives: ${slow.loadedAt} ms`);
});

test('preloader: the time it was already on screen while the scripts downloaded counts', () => {
  assert.ok(playPreloader({ paintedFor: 3000 }).loadedAt <= 500);
});

test('preloader: no intro for a visitor who is already on the site', () => {
  assert.deepEqual(playPreloader({ rootClasses: ['js', 'intro-seen'] }), { loadedAt: 0, hidden: true });
});

/**
 * Runs the inline script of src/index.html that decides whether the intro plays.
 * @param {string} pathname - The home page being opened ("/" or "/es/").
 * @param {string} referrer - Path of the page before it on this site, a full URL of another site, or "".
 * @param {string} [type] - Navigation type: "navigate", "reload" or "back_forward".
 * @returns {boolean} Whether it skips the intro.
 */
function skipsIntro(pathname, referrer, type = 'navigate') {
  const script = read('src/index.html').match(/<script data-intro>([\s\S]*?)<\/script>/)[1];
  const origin = 'https://popcatamarantours.com';
  const root = { classList: classList(['js']) };
  const context = vm.createContext({
    document: { documentElement: root, referrer: referrer.startsWith('/') ? origin + referrer : referrer },
    location: { origin, pathname },
    performance: { getEntriesByType: () => [{ type }] },
    URL
  });
  context.window = context;
  vm.runInContext(script, context);
  return root.classList.contains('intro-seen');
}

test('intro: plays on arrival, also after the language redirect from "/"', () => {
  assert.equal(skipsIntro('/', ''), false, 'typed address');
  assert.equal(skipsIntro('/', 'https://www.google.com/'), false, 'from Google');
  assert.equal(skipsIntro('/es/', ''), false);
  assert.equal(skipsIntro('/es/', '/'), false, 'redirected by language');
});

test('intro: does not play again when the visitor comes back to the home page', () => {
  assert.equal(skipsIntro('/', '/boats/viking-48/'), true, 'from a boat');
  assert.equal(skipsIntro('/es/', '/es/barcos/viking-48/'), true);
  assert.equal(skipsIntro('/', '/es/'), true, 'changed language');
  assert.equal(skipsIntro('/', '', 'reload'), true);
  assert.equal(skipsIntro('/', 'https://www.google.com/', 'back_forward'), true);
});

test('intro: when it is skipped, the stylesheet shows the hero copy at once', () => {
  const css = read('assets/css/styles.css');
  assert.match(css, /\.intro-seen \.preloader \{[^}]*display: none;/);
  assert.match(css, /\.intro-seen \.hero__content[^{]*\{[^}]*opacity: 1;[^}]*transition: none;/);
  assert.ok(css.indexOf('.intro-seen .preloader') > css.indexOf('.js .preloader'), 'preloader order');
  assert.ok(css.indexOf('.intro-seen .hero__content') > css.indexOf('.is-loaded .hero__content'), 'hero order');
});

test('hero: only the title comes in word by word; the paragraph below it appears whole', () => {
  const html = read('src/index.html');
  assert.match(html, /<h1 class="hero__title"[^>]* data-words /);
  assert.doesNotMatch(html.match(/<p class="hero__lead"[^>]*>/)[0], /data-words/);
});
