/**
 * preloader.js — Dark intro screen shown while the hero loads: its video, if it has one (<video data-hero-video> with
 * data-src / data-src-small), or else its first photo ([data-hero-slide], hero-carousel.js).
 *
 * A short brand moment, about a second, not a wait: every time below is on top of what the visitor already waited.
 * Timeline: the brand line fills from left to right and the bar grows to 90% (CSS).
 * When the video can show its first frame (or after 8 s), or the first photo has loaded (or after 0.8 s), or on a
 * load error, the bar completes (0.2 s) and the content lifts away (0.25 s). Then <html> gets .is-loaded and
 * "site:loaded" fires, which brings in the hero copy while the screen fades out (0.5 s).
 * No preloader at all (CSS hides it; the page is marked loaded at once) with reduced motion, or when the visitor is
 * already on the site: the inline script of src/index.html then marks <html> with .intro-seen.
 */
(function () {
  'use strict';

  // Tells the head's safety net this script started (otherwise it removes the preloader once the page loads).
  document.documentElement.classList.add('preloader-ready');

  var root = document.documentElement;
  var preloader = document.querySelector('[data-preloader]');
  var video = document.querySelector('[data-hero-video]');
  var photo = document.querySelector('[data-hero-slide]');

  var MIN_VISIBLE_MS = 500;    // time to read the brand line, even when the photo is cached
  var MAX_WAIT_MS = 8000;      // never block the page longer than this
  var PHOTO_MAX_WAIT_MS = 800; // hero without video: the photo is decoration, not worth a longer wait
  var BAR_FINISH_MS = 200;     // these three match the preloader's transitions in styles.css
  var CONTENT_EXIT_MS = 250;
  var SCREEN_FADE_MS = 500;

  var startedAt = Date.now();
  var finished = false;

  /**
   * How long the preloader has been on screen. It shows from the first paint, before this script arrives, so on a
   * slow connection that time already counts.
   * @returns {number} Milliseconds.
   */
  function visibleFor() {
    var perf = window.performance;
    var paint = perf && perf.getEntriesByType ? perf.getEntriesByType('paint')[0] : null;
    return paint ? perf.now() - paint.startTime : Date.now() - startedAt;
  }

  /**
   * Marks the page as loaded and announces it to other scripts.
   * @returns {void}
   */
  function markLoaded() {
    root.classList.add('is-loaded');
    window.dispatchEvent(new CustomEvent('site:loaded'));
  }

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!preloader || reducedMotion || root.classList.contains('intro-seen')) {
    if (preloader) preloader.hidden = true;
    markLoaded();
    return;
  }

  /**
   * Runs the exit sequence once (bar completes → content lifts → screen fades).
   * @returns {void}
   */
  function finish() {
    if (finished) return;
    finished = true;
    var wait = Math.max(0, MIN_VISIBLE_MS - visibleFor());

    window.setTimeout(function () {
      preloader.classList.add('is-ready');
      window.setTimeout(function () {
        preloader.classList.add('is-leaving');
        window.setTimeout(function () {
          preloader.classList.add('is-done');
          markLoaded();
          window.setTimeout(function () { preloader.hidden = true; }, SCREEN_FADE_MS);
        }, CONTENT_EXIT_MS);
      }, BAR_FINISH_MS);
    }, wait);
  }

  var hasSource = Boolean(video && (video.getAttribute('data-src') || video.getAttribute('data-src-small')));

  if (hasSource && video.readyState < 2) {
    video.addEventListener('loadeddata', finish, { once: true });
    video.addEventListener('error', finish, { once: true });
    window.setTimeout(finish, MAX_WAIT_MS);
  } else if (!hasSource && photo) {
    // No video: wait for the first photo instead, for a shorter time (slow ship Wi-Fi).
    var image = new Image();
    image.onload = finish;
    image.onerror = finish;
    image.src = photo.src;
    if (image.complete) finish();
    window.setTimeout(finish, PHOTO_MAX_WAIT_MS);
  } else {
    finish();
  }
})();
