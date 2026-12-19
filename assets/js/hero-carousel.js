/**
 * hero-carousel.js — The photos of the hero: one per boat, changing on their own (src/index.html).
 *
 * - Each photo stays HOLD_MS, then the next one fades in over it (CSS). The arrows ([data-hero-prev],
 *   [data-hero-next]), the dots ([data-hero-dot]) and a sideways swipe change it too; the pause button
 *   ([data-hero-toggle], aria-pressed) stops them.
 * - Only the first photo loads with the page. The others start hidden with loading="lazy": each downloads while the
 *   one before it is on screen, and is never shown before it is ready. One that fails to download is skipped.
 * - Starts once the preloader has gone ("site:loaded"). Rests while the tab is in the background or the hero is out of
 *   view. Reduced motion: starts paused, and the photos change without a fade.
 * Without JavaScript the first photo stays and the controls are never shown.
 */
(function () {
  'use strict';

  var carousel = document.querySelector('[data-hero-carousel]');
  var controls = document.querySelector('[data-hero-controls]');
  if (!carousel || !controls) return;

  var HOLD_MS = 6000;
  var SWIPE_PX = 48;

  var root = document.documentElement;
  var stage = carousel.parentElement;
  var slides = Array.prototype.slice.call(carousel.querySelectorAll('[data-hero-slide]'));
  var dots = Array.prototype.slice.call(controls.querySelectorAll('[data-hero-dot]'));
  var toggle = controls.querySelector('[data-hero-toggle]');

  /** The photo on screen, and the one asked for last (different while it downloads). */
  var current = 0;
  var wanted = 0;
  var paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var inView = true;
  var timer = null;

  /**
   * Downloads a photo, if it is not here yet.
   * @param {HTMLImageElement} slide - The photo.
   * @returns {Promise<boolean>} True when it can be shown; false when it did not download.
   */
  function load(slide) {
    slide.loading = 'eager';
    slide.hidden = false;
    // A photo that failed before: asking for it again takes setting its address again.
    if (slide.complete && !slide.naturalWidth) slide.src = slide.src;
    return slide.decode().then(function () { return true; }, function () { return false; });
  }

  /**
   * Position of a photo, going round at both ends.
   * @param {number} index - Any position.
   * @returns {number} A valid one.
   */
  function wrap(index) {
    return (index + slides.length) % slides.length;
  }

  /**
   * Starts (or restarts) the wait for the next photo, unless the photos are paused or nobody is looking.
   * @returns {void}
   */
  function schedule() {
    if (timer) window.clearTimeout(timer);
    timer = null;
    if (paused || document.hidden || !inView) return;
    load(slides[wrap(wanted + 1)]);
    timer = window.setTimeout(function () {
      timer = null;
      show(wanted + 1);
    }, HOLD_MS);
  }

  /**
   * Puts a photo on screen: it fades in over the one before, which stays underneath.
   * @param {number} index - Its position.
   * @returns {void}
   */
  function render(index) {
    slides.forEach(function (slide, position) {
      slide.classList.toggle('is-leaving', position === current && position !== index);
      slide.classList.toggle('is-active', position === index);
      slide.classList.toggle('is-entering', position === index);
    });
    dots.forEach(function (dot, position) {
      if (position === index) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
    current = index;
  }

  /**
   * Shows a photo as soon as it is ready. If another one is asked for meanwhile, that one wins.
   * @param {number} index - Its position (may go past either end).
   * @returns {void}
   */
  function show(index) {
    var target = wrap(index);
    wanted = target;
    load(slides[target]).then(function (ready) {
      if (target !== wanted) return;
      if (ready && target !== current) render(target);
      schedule();
    });
  }

  /**
   * Pauses the photos or lets them go on.
   * @param {boolean} value - True to pause.
   * @returns {void}
   */
  function setPaused(value) {
    paused = value;
    toggle.setAttribute('aria-pressed', String(paused));
    schedule();
  }

  /**
   * Changes the photo with a sideways swipe; a mostly vertical one is the page scrolling.
   * @returns {void}
   */
  function listenToSwipes() {
    var start = null;
    stage.addEventListener('touchstart', function (event) {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    stage.addEventListener('touchend', function (event) {
      if (!start) return;
      var end = event.changedTouches[0];
      var dx = end.clientX - start.clientX;
      var dy = end.clientY - start.clientY;
      start = null;
      if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      show(dx < 0 ? wanted + 1 : wanted - 1);
    }, { passive: true });
  }

  /**
   * Shows the controls, wires everything and starts the photos.
   * @returns {void}
   */
  function start() {
    controls.hidden = false;
    controls.querySelector('[data-hero-prev]').addEventListener('click', function () { show(wanted - 1); });
    controls.querySelector('[data-hero-next]').addEventListener('click', function () { show(wanted + 1); });
    dots.forEach(function (dot, index) {
      dot.addEventListener('click', function () { show(index); });
    });
    toggle.addEventListener('click', function () { setPaused(!paused); });
    listenToSwipes();
    document.addEventListener('visibilitychange', schedule);
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (entries) {
        var visible = entries[entries.length - 1].isIntersecting;
        if (visible === inView) return;
        inView = visible;
        schedule();
      }).observe(stage);
    }
    setPaused(paused);
  }

  // Without preloader.js (it did not download) nobody announces "site:loaded".
  if (root.classList.contains('is-loaded') || !root.classList.contains('preloader-ready')) start();
  else window.addEventListener('site:loaded', start, { once: true });
})();
