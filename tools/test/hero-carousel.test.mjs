/**
 * hero-carousel.test.mjs — Tests for the photo carousel of the hero (assets/js/hero-carousel.js), run in a sandbox with
 * fake photos, buttons and timers. Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { ROOT } from './helpers.mjs';

/** A fake element: class list, attributes and listeners. */
class FakeElement {
  constructor(classes = []) {
    const names = new Set(classes);
    this.classList = {
      add: (name) => names.add(name),
      remove: (name) => names.delete(name),
      contains: (name) => names.has(name),
      toggle: (name, force) => (force ? names.add(name) : names.delete(name))
    };
    this.attributes = {};
    this.listeners = {};
    this.hidden = false;
  }

  setAttribute(name, value) { this.attributes[name] = String(value); }
  removeAttribute(name) { delete this.attributes[name]; }
  getAttribute(name) { return this.attributes[name] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  fire(type, event = {}) { (this.listeners[type] || []).forEach((fn) => fn(event)); }
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

/**
 * Loads the carousel with three photos.
 * @param {{reducedMotion?: boolean, broken?: number[], loaded?: boolean}} [options] - Whether the visitor asks for less
 *   motion, the photos that never download, and whether the preloader has already gone.
 * @returns {object} The fakes, the photo shown and helpers that move the clock.
 */
function load({ reducedMotion = false, broken = [], loaded = true } = {}) {
  const slides = [0, 1, 2].map((index) => {
    const slide = new FakeElement(index === 0 ? ['is-active'] : []);
    slide.hidden = index > 0;
    slide.complete = index === 0;
    slide.naturalWidth = index === 0 ? 100 : 0;
    slide.decode = () => (broken.includes(index) ? Promise.reject(new Error('offline')) : Promise.resolve());
    return slide;
  });
  const dots = slides.map(() => new FakeElement());
  const [prev, next, toggle, stage, carousel, controls] = Array.from({ length: 6 }, () => new FakeElement());
  carousel.parentElement = stage;
  carousel.querySelectorAll = () => slides;
  controls.hidden = true;
  controls.querySelectorAll = () => dots;
  controls.querySelector = (selector) => ({ '[data-hero-prev]': prev, '[data-hero-next]': next, '[data-hero-toggle]': toggle }[selector]);
  const page = new FakeElement();
  page.documentElement = new FakeElement(loaded ? ['preloader-ready', 'is-loaded'] : ['preloader-ready']);
  page.querySelector = (selector) => ({ '[data-hero-carousel]': carousel, '[data-hero-controls]': controls }[selector] || null);
  page.hidden = false;
  const windowEvents = new FakeElement();
  let timer = null;
  const context = vm.createContext({
    document: page,
    matchMedia: () => ({ matches: reducedMotion }),
    addEventListener: (type, fn) => windowEvents.addEventListener(type, fn),
    setTimeout: (fn, ms) => { timer = { fn, ms }; return 1; },
    clearTimeout: () => { timer = null; }
  });
  context.window = context;
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/js/hero-carousel.js'), 'utf8'), context);
  return {
    slides, dots, prev, next, toggle, stage, controls, page, windowEvents,
    shown: () => slides.findIndex((slide) => slide.classList.contains('is-active')),
    waiting: () => timer !== null,
    /** Lets the time of one photo pass. */
    async tick() {
      const { fn } = timer;
      timer = null;
      fn();
      await settle();
    },
    async press(button) { button.fire('click'); await settle(); }
  };
}

test('the photos change on their own, one after another, and start over', async () => {
  const hero = load();
  await settle();
  assert.equal(hero.controls.hidden, false, 'controls shown');
  assert.equal(hero.slides[1].hidden, false, 'the next photo downloads ahead');
  assert.equal(hero.slides[2].hidden, true, 'the others wait');
  const seen = [hero.shown()];
  for (let i = 0; i < 3; i += 1) { await hero.tick(); seen.push(hero.shown()); }
  assert.deepEqual(seen, [0, 1, 2, 0]);
  assert.deepEqual(hero.dots.map((dot) => dot.getAttribute('aria-current')), ['true', null, null]);
});

test('nothing moves until the preloader has gone', async () => {
  const hero = load({ loaded: false });
  await settle();
  assert.equal(hero.waiting(), false);
  hero.windowEvents.fire('site:loaded');
  await settle();
  assert.equal(hero.waiting(), true);
});

test('the arrows and the dots change the photo, both ways', async () => {
  const hero = load();
  await hero.press(hero.prev);
  assert.equal(hero.shown(), 2);
  await hero.press(hero.next);
  assert.equal(hero.shown(), 0);
  await hero.press(hero.dots[1]);
  assert.equal(hero.shown(), 1);
  assert.equal(hero.waiting(), true, 'and the photos go on');
});

test('the pause button stops the photos and starts them again', async () => {
  const hero = load();
  await hero.press(hero.toggle);
  assert.equal(hero.toggle.getAttribute('aria-pressed'), 'true');
  assert.equal(hero.waiting(), false);
  await hero.press(hero.next);
  assert.equal(hero.shown(), 1, 'the arrows still work');
  assert.equal(hero.waiting(), false, 'and it stays paused');
  await hero.press(hero.toggle);
  assert.equal(hero.toggle.getAttribute('aria-pressed'), 'false');
  assert.equal(hero.waiting(), true);
});

test('with reduced motion it starts paused', async () => {
  const hero = load({ reducedMotion: true });
  await settle();
  assert.equal(hero.waiting(), false);
  assert.equal(hero.toggle.getAttribute('aria-pressed'), 'true');
});

test('a photo that does not download is skipped, and the one on screen stays meanwhile', async () => {
  const hero = load({ broken: [1] });
  await settle();
  await hero.tick();
  assert.equal(hero.shown(), 0);
  await hero.tick();
  assert.equal(hero.shown(), 2);
});

test('a sideways swipe changes the photo; scrolling the page does not', async () => {
  const hero = load();
  const swipe = async (dx, dy) => {
    hero.stage.fire('touchstart', { touches: [{ clientX: 200, clientY: 200 }] });
    hero.stage.fire('touchend', { changedTouches: [{ clientX: 200 + dx, clientY: 200 + dy }] });
    await settle();
  };
  await swipe(-90, 10);
  assert.equal(hero.shown(), 1);
  await swipe(90, 10);
  assert.equal(hero.shown(), 0);
  await swipe(-60, 200);
  assert.equal(hero.shown(), 0);
});

test('it rests while the tab is in the background', async () => {
  const hero = load();
  await settle();
  hero.page.hidden = true;
  hero.page.fire('visibilitychange');
  assert.equal(hero.waiting(), false);
  hero.page.hidden = false;
  hero.page.fire('visibilitychange');
  assert.equal(hero.waiting(), true);
});
