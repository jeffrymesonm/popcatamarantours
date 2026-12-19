/**
 * booking.js — Wires the booking form (src/partials/booking.html) to the booking rules (booking-core.js).
 *
 * - Reads the form into a BookingValues object, shows the field group of the origin chosen (cruise ship, or hotel
 *   and airport; "on my own" has none) and keeps a live estimate under the form: the boat, the extra people, the
 *   port transfer or "we quote it", the total and the boat's deposit. Prices come from the page's price tables
 *   through SitePrices (prices.js); the arithmetic is SiteBookingCore.estimate.
 * - "Book on WhatsApp" (the submit button, also Enter) and "Book by email" ([data-booking-email], which holds the
 *   address) validate the form (only the chosen origin's fields count), show the errors in the page language and
 *   focus the first one, or open WhatsApp / the email app with the booking already written (SiteBookingCore.
 *   messageLines, in the message language: the page language). Nothing is sent to any server.
 * - The boat comes preselected from "Book this boat" in a boat sheet (the "fleet:book" event of fleet.js) or from
 *   ?boat=<id> in the address, which wins over the boat of a boat's page (data-default-boat). A cruise port's page
 *   starts on its port (data-default-origin, data-default-port). The earliest date is today in the Dominican Republic, wherever the visitor is.
 * - If prices.js, booking-core.js, whatsapp.js, i18n.js or the dictionaries did not load (a failed download on a
 *   ship's Wi-Fi), the buttons still reach the business: WhatsApp opens the plain chat and email an empty message
 *   (useDirectChannels). The form never submits (method="dialog"), so no name ever lands in the URL.
 */
(function () {
  'use strict';

  var form = document.querySelector('[data-booking-form]');
  if (!form) return;

  var TOUR_TIME_ZONE = 'America/Santo_Domingo';
  var mailButton = form.querySelector('[data-booking-email]');

  /**
   * Fallback without the booking scripts: each button opens its channel without the booking.
   * @param {HTMLFormElement} bookingForm - The booking form.
   * @returns {void}
   */
  function useDirectChannels(bookingForm) {
    bookingForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var chatLink = document.querySelector('a[href^="https://wa.me/"]');
      if (chatLink) window.open(chatLink.href.split('?')[0], '_blank', 'noopener');
    });
    if (mailButton) {
      mailButton.addEventListener('click', function () {
        window.location.href = 'mailto:' + mailButton.getAttribute('data-booking-email');
      });
    }
  }

  var i18n = window.SiteI18n;
  var core = window.SiteBookingCore;
  var prices = window.SitePrices;
  var whatsapp = window.SiteWhatsApp;
  var canWrite = Boolean(i18n && core && prices && whatsapp)
    && i18n.t('booking.msg.greeting', i18n.messageLanguage()) !== 'booking.msg.greeting';
  // From here on booking.js handles both buttons: the inline fallback of the booking partial stands aside.
  form.setAttribute('data-ready', '');
  if (!canWrite) {
    useDirectChannels(form);
    return;
  }

  var fields = form.elements;
  var boatSelect = fields.boat;
  var estimateBox = form.querySelector('[data-estimate]');
  var statusBox = form.querySelector('[data-booking-status]');
  // The first option is the "choose a boat" placeholder (value ''): it is not a boat.
  var boatIds = Array.prototype.map.call(boatSelect.options, function (option) { return option.value; })
    .filter(function (id) { return id !== ''; });

  /**
   * A string in the page language.
   * @param {string} key - Translation key.
   * @returns {string} The text.
   */
  function t(key) {
    return i18n.t(key);
  }

  /**
   * A string in the message language (the language the team reads the booking in).
   * @param {string} key - Translation key.
   * @returns {string} The text.
   */
  function tm(key) {
    return i18n.t(key, i18n.messageLanguage());
  }

  /**
   * Fills {placeholders} in a text.
   * @param {string} text - Text with {name} placeholders.
   * @param {Object<string, string|number>} data - Values by name.
   * @returns {string} The filled text.
   */
  function fill(text, data) {
    return text.replace(/\{(\w+)\}/g, function (match, name) {
      return Object.prototype.hasOwnProperty.call(data, name) ? String(data[name]) : match;
    });
  }

  /**
   * Today's date where the boats sail.
   * @returns {string} "YYYY-MM-DD".
   */
  function today() {
    return core.todayIn(TOUR_TIME_ZONE, new Date());
  }

  /**
   * The origin radio that is checked.
   * @returns {string} "cruise", "hotel", "own" or ''.
   */
  function origin() {
    var checked = form.querySelector('input[name="origin"]:checked');
    return checked ? checked.value : '';
  }

  /**
   * Reads the group size.
   * @returns {number} People, or NaN when the field is empty or not a number.
   */
  function people() {
    var value = fields.people.value.trim();
    return value === '' ? NaN : Number(value);
  }

  /**
   * The form as BookingValues (see booking-core.js).
   * @returns {object} The values.
   */
  function read() {
    return {
      boat: boatSelect.value,
      date: fields.date.value,
      people: people(),
      origin: origin(),
      port: fields.port.value,
      ship: fields.ship.value,
      allAboard: fields.allAboard.value,
      portTransfer: fields.portTransfer.checked,
      hotel: fields.hotel.value,
      hotelTransfer: fields.hotelTransfer.checked,
      occasion: fields.occasion.value,
      name: fields.name.value
    };
  }

  /**
   * Shows the field group of the origin chosen and hides the others.
   * @returns {void}
   */
  function syncGroups() {
    var chosen = origin();
    form.querySelectorAll('[data-origin-group]').forEach(function (group) {
      group.hidden = group.getAttribute('data-origin-group') !== chosen;
    });
  }

  /**
   * Adds one label/amount row to the estimate.
   * @param {DocumentFragment} list - The rows being built.
   * @param {string} label - Left text.
   * @param {string} value - Right text.
   * @param {string} [modifier] - Extra class ("total", "deposit").
   * @returns {void}
   */
  function addRow(list, label, value, modifier) {
    var row = document.createElement('div');
    row.className = 'booking-estimate__row' + (modifier ? ' booking-estimate__row--' + modifier : '');
    var name = document.createElement('dt');
    name.textContent = label;
    var amount = document.createElement('dd');
    amount.textContent = value;
    row.appendChild(name);
    row.appendChild(amount);
    list.appendChild(row);
  }

  /**
   * Rewrites the estimate for the current values (or the hint while the boat or group size is missing).
   * @returns {void}
   */
  function renderEstimate() {
    var values = read();
    var price = prices.boat(values.boat);
    var count = values.people;
    estimateBox.textContent = '';
    if (!price || !(count >= 1 && count <= 50 && count % 1 === 0)) {
      var hint = document.createElement('p');
      hint.className = 'booking-estimate__empty';
      hint.textContent = t('booking.est.empty');
      estimateBox.appendChild(hint);
      return;
    }
    var result = core.estimate(values, price, prices.transferRows());
    var list = document.createElement('dl');
    list.className = 'booking-estimate__list';
    addRow(list, fill(t('booking.est.boat'), { capacity: result.boat.capacity }), prices.format(result.boat.flat));
    if (result.boat.extraTotal > 0) {
      var extraKey = result.boat.extraPeople === 1 ? 'booking.est.extraOne' : 'booking.est.extra';
      addRow(list, fill(t(extraKey), { count: result.boat.extraPeople, each: prices.format(result.boat.extraEach) }),
        prices.format(result.boat.extraTotal));
    }
    if (result.transfer.state === 'priced') {
      addRow(list, t('booking.est.transfer'), prices.format(result.transfer.amount));
    } else if (result.transfer.state === 'quote') {
      addRow(list, t('booking.est.transfer'), result.transfer.max === null
        ? t('booking.est.transferQuote')
        : fill(t('booking.est.transferQuoteMax'), { max: result.transfer.max }));
    }
    addRow(list, t('booking.est.total'), prices.format(result.total), 'total');
    addRow(list, t('booking.est.deposit'), prices.format(result.deposit), 'deposit');
    estimateBox.appendChild(list);
  }

  /**
   * Shows the errors next to their fields (or clears them) and marks the fields invalid.
   * @param {Object<string, string>} errors - Error key by field name (booking-core.js validate).
   * @returns {void}
   */
  function renderErrors(errors) {
    form.querySelectorAll('[data-error-for]').forEach(function (box) {
      var name = box.getAttribute('data-error-for');
      var key = Object.prototype.hasOwnProperty.call(errors, name) ? errors[name] : null;
      box.textContent = key ? t(key) : '';
      box.hidden = !key;
      var field = name === 'origin' ? form.querySelector('.booking-origin') : fields[name];
      if (field && field.setAttribute) {
        if (key) field.setAttribute('aria-invalid', 'true');
        else field.removeAttribute('aria-invalid');
      }
    });
  }

  /**
   * Hides one field's error once the visitor changes that field (for the origin radios, the mark is on their
   * fieldset), and the "check the marked fields" status once no error is left on screen.
   * @param {string} name - Field name.
   * @returns {void}
   */
  function clearError(name) {
    var box = form.querySelector('[data-error-for="' + name + '"]');
    if (!box || box.hidden) return;
    box.hidden = true;
    var field = name === 'origin' ? form.querySelector('.booking-origin') : fields[name];
    if (field && field.removeAttribute) field.removeAttribute('aria-invalid');
    var stillShown = Array.prototype.some.call(form.querySelectorAll('[data-error-for]'), function (item) { return !item.hidden; });
    if (!stillShown) renderStatus('');
  }

  /**
   * Shows a short status under the buttons.
   * @param {string} key - Translation key ('' clears it).
   * @param {boolean} [isError] - Error tone.
   * @returns {void}
   */
  function renderStatus(key, isError) {
    statusBox.textContent = key ? t(key) : '';
    statusBox.classList.toggle('is-error', Boolean(isError));
  }

  /**
   * Validates the form; on errors shows them and focuses the first invalid field.
   * @returns {object|null} The values when valid, else null.
   */
  function validate() {
    var values = read();
    var errors = core.validate(values, today(), boatIds);
    renderErrors(errors);
    var names = Object.keys(errors);
    if (!names.length) return values;
    renderStatus('booking.status.errors', true);
    var order = ['boat', 'date', 'people', 'origin', 'allAboard', 'ship', 'hotel', 'name'];
    var first = order.filter(function (name) { return names.indexOf(name) > -1; })[0];
    var target = first === 'origin' ? form.querySelector('input[name="origin"]') : fields[first];
    if (target && target.focus) target.focus();
    return null;
  }

  /**
   * The written date in the message language, e.g. "December 20, 2026" / "20 de diciembre de 2026".
   * @param {string} value - "YYYY-MM-DD".
   * @returns {string} The date.
   */
  function writtenDate(value) {
    var date = new Date(value + 'T00:00:00Z');
    if (isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat(i18n.messageLanguage() === 'en' ? 'en-US' : 'es-DO', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'
    }).format(date);
  }

  /**
   * The booking message for valid values.
   * @param {object} values - BookingValues.
   * @returns {string} The text.
   */
  function message(values) {
    var result = core.estimate(values, prices.boat(values.boat), prices.transferRows());
    return core.messageLines(values, result, {
      t: tm,
      format: prices.format,
      boatName: function () { return boatSelect.options[boatSelect.selectedIndex].text.trim(); },
      date: writtenDate
    }).join('\n');
  }

  /**
   * Chooses a boat in the form, when the form offers it.
   * @param {string|null} id - Boat id.
   * @returns {void}
   */
  function chooseBoat(id) {
    if (!id || boatIds.indexOf(id) === -1) return;
    boatSelect.value = id;
    renderEstimate();
  }

  /**
   * Starts the form on what its page is about: data-default-boat (a boat's page), data-default-origin and
   * data-default-port (a cruise port's page). A value the browser kept from before, e.g. on "back", stays.
   * @returns {void}
   */
  function applyDefaults() {
    if (!boatSelect.value) chooseBoat(form.getAttribute('data-default-boat'));
    var defaultOrigin = form.getAttribute('data-default-origin');
    if (!defaultOrigin || origin()) return;
    form.querySelectorAll('input[name="origin"]').forEach(function (radio) {
      radio.checked = radio.value === defaultOrigin;
    });
    var port = form.getAttribute('data-default-port');
    if (port) fields.port.value = port;
  }

  fields.date.min = today();
  applyDefaults();
  chooseBoat(core.boatFromQuery(window.location.search, boatIds));
  syncGroups();
  renderEstimate();

  form.addEventListener('change', function (event) {
    if (event.target.name === 'origin') syncGroups();
    renderEstimate();
  });
  form.addEventListener('input', function (event) {
    renderEstimate();
    clearError(event.target.name);
  });

  window.addEventListener('fleet:book', function (event) {
    chooseBoat(event.detail && event.detail.boat);
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var values = validate();
    if (!values) return;
    whatsapp.open(message(values));
    renderStatus('booking.status.whatsapp');
  });

  if (mailButton) {
    mailButton.addEventListener('click', function () {
      var values = validate();
      if (!values) return;
      var subject = fill(tm('booking.msg.subject'), {
        boat: boatSelect.options[boatSelect.selectedIndex].text.trim(),
        date: writtenDate(values.date)
      });
      window.location.href = 'mailto:' + mailButton.getAttribute('data-booking-email')
        + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(message(values));
      renderStatus('booking.status.email');
    });
  }
})();
