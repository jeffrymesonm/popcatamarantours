/**
 * fleet.js — The boat sheets of the fleet section (src/partials/fleet.html): one <dialog> per boat.
 *
 * - A card's button ([data-boat-open="<id>"], aria-controls = the sheet's id) opens its sheet as a modal dialog;
 *   the close button ([data-boat-close]), Esc or a click on the backdrop closes it, and the focus goes back to the
 *   card. While a sheet is open the page behind it does not scroll (CSS: html:has(dialog[open])).
 * - Gallery (also on the boat pages, where the sheet is part of the page): each sheet's figure holds its photos
 *   ([data-photo="n"], one visible) and a strip of thumbnail buttons ([data-photo-thumb="n"]); tapping a thumbnail
 *   shows that photo and marks the button with aria-pressed. Each thumbnail is named after its photo's alt text (the
 *   page is already in its language). Hidden photos keep loading="lazy", so a photo downloads only when first shown.
 * - "Book this boat" ([data-book-boat="<id>"], href="#booking") closes the sheet, if it is in one, and fires the window event
 *   "fleet:book" ({ detail: { boat: id } }) before the link takes the visitor to the booking form, so booking.js
 *   can choose that boat.
 * Without JavaScript (CSS: html:not(.js)) or without <dialog> support (html.no-dialog) the sheets are shown one
 * after another under the cards, with their first photo, so every price stays readable.
 */
(function () {
  'use strict';

  // Tells the head's safety net this script started (otherwise it shows the sheets inline: html.no-dialog).
  document.documentElement.classList.add('fleet-ready');

  /**
   * Shows one photo of a gallery and marks its thumbnail.
   * @param {Element} gallery - The figure[data-gallery].
   * @param {string} number - The data-photo value to show.
   * @returns {void}
   */
  function showPhoto(gallery, number) {
    gallery.querySelectorAll('[data-photo]').forEach(function (photo) {
      photo.hidden = photo.getAttribute('data-photo') !== number;
    });
    gallery.querySelectorAll('[data-photo-thumb]').forEach(function (thumb) {
      thumb.setAttribute('aria-pressed', String(thumb.getAttribute('data-photo-thumb') === number));
    });
  }

  /**
   * Names each thumbnail after the photo it shows, and wires the strip.
   * @param {Element} gallery - The figure[data-gallery].
   * @returns {void}
   */
  function setUpGallery(gallery) {
    gallery.querySelectorAll('[data-photo-thumb]').forEach(function (thumb) {
      var photo = gallery.querySelector('[data-photo="' + thumb.getAttribute('data-photo-thumb') + '"]');
      if (photo && photo.alt) thumb.setAttribute('aria-label', photo.alt);
      thumb.addEventListener('click', function () {
        showPhoto(gallery, thumb.getAttribute('data-photo-thumb'));
      });
    });
  }

  /** Card button that opened each sheet, to give the focus back on close. */
  var lastOpener = null;

  document.querySelectorAll('[data-gallery]').forEach(setUpGallery);

  document.querySelectorAll('[data-book-boat]').forEach(function (link) {
    link.addEventListener('click', function () {
      var sheet = link.closest('dialog[open]');
      lastOpener = null;
      if (sheet) sheet.close();
      window.dispatchEvent(new CustomEvent('fleet:book', { detail: { boat: link.getAttribute('data-book-boat') } }));
    });
  });

  var openers = document.querySelectorAll('[data-boat-open]');
  if (!openers.length) return;
  if (typeof HTMLDialogElement === 'undefined') {
    // Very old browser: show the sheets inline, as without JavaScript.
    document.documentElement.classList.add('no-dialog');
    return;
  }

  openers.forEach(function (opener) {
    var sheet = document.getElementById(opener.getAttribute('aria-controls'));
    if (!sheet) return;
    opener.addEventListener('click', function () {
      lastOpener = opener;
      sheet.showModal();
    });
  });

  document.querySelectorAll('[data-boat-sheet]').forEach(function (sheet) {
    sheet.querySelectorAll('[data-boat-close]').forEach(function (button) {
      button.addEventListener('click', function () { sheet.close(); });
    });

    // A click on the backdrop lands on the dialog itself (its content fills the box with an inner wrapper).
    sheet.addEventListener('click', function (event) {
      if (event.target === sheet) sheet.close();
    });

    sheet.addEventListener('close', function () {
      if (lastOpener) lastOpener.focus({ preventScroll: true });
    });
  });
})();
