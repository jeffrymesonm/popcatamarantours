/**
 * booking-core.js — The booking rules, as pure functions: no DOM, no globals but the one it exposes.
 *
 * booking.js reads the form into a BookingValues object and the price tables through SitePrices, then asks these
 * functions what the booking costs, whether it is complete and what the message says. tools/test/booking-core.test.mjs
 * runs this file in Node.
 *
 * BookingValues = { boat, date (YYYY-MM-DD), people (number), origin ('cruise' | 'hotel' | 'own' | ''),
 *   port ('amber-cove' | 'taino-bay' | 'unsure'), ship, allAboard (HH:MM), portTransfer (boolean),
 *   zone ('sosua' | 'cabarete' | 'other' | ''), hotel, hotelTransfer (boolean), occasion, name }
 * Only the fields of the chosen origin count: a ship typed before switching to "On my own", or the port transfer
 * switched on before choosing "Hotel or airport", neither blocks the booking nor reaches the total or the message.
 *
 * Prices (from SitePrices): a boat costs its flat price for up to `capacity` people, plus `extra` for each person
 * above that (no extra price: no extras). The round trip to Sosúa beach can be added from the cruise port and from
 * the hotels of Sosúa and Cabarete, priced by group size from the transfer rows of that place; a group above the
 * largest row gets it quoted. From the airport or any other area it is always quoted on WhatsApp or by email, apart
 * from the total. The deposit is the boat's fixed amount.
 *
 * Exposes window.SiteBookingCore = { todayIn, quoteBoat, quoteTransfer, estimate, validate, messageLines,
 *   boatFromQuery }.
 */
(function () {
  'use strict';

  var MIN_PEOPLE = 1;
  var MAX_PEOPLE = 100;
  var ORIGINS = ['cruise', 'hotel', 'own'];
  var PORTS = ['amber-cove', 'taino-bay', 'unsure'];
  /** Areas a hotel can be in: the priced ones have their own column in the transfer table; "other" is quoted. */
  var PRICED_ZONES = ['sosua', 'cabarete'];
  var ZONES = PRICED_ZONES.concat('other');
  var DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
  var TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

  /**
   * Today's date in a time zone (the tour happens in the Dominican Republic, whatever the visitor's own zone).
   * @param {string} timeZone - IANA zone, e.g. "America/Santo_Domingo".
   * @param {Date} now - The current instant.
   * @returns {string} "YYYY-MM-DD".
   */
  function todayIn(timeZone, now) {
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(now);
    var value = {};
    parts.forEach(function (part) { value[part.type] = part.value; });
    return value.year + '-' + value.month + '-' + value.day;
  }

  /**
   * What a boat costs for a group.
   * @param {{flat: number, capacity: number, extra: number|null}} price - The boat's prices.
   * @param {number} people - Group size.
   * @returns {{flat: number, capacity: number, extraPeople: number, extraEach: number|null, extraTotal: number,
   *   total: number}} The flat price, the people above capacity, what each of them pays, and the total.
   */
  function quoteBoat(price, people) {
    var extraPeople = Math.max(0, people - price.capacity);
    var extraEach = price.extra === null || price.extra === undefined ? null : price.extra;
    var extraTotal = extraEach === null ? 0 : extraPeople * extraEach;
    return {
      flat: price.flat,
      capacity: price.capacity,
      extraPeople: extraPeople,
      extraEach: extraEach,
      extraTotal: extraTotal,
      total: price.flat + extraTotal
    };
  }

  /**
   * Price of the transfer from one place for a group.
   * @param {Array<{min: number, max: number, amount: number}>} rows - Transfer rows of that place, by group size.
   * @param {number} people - Group size.
   * @returns {{state: 'priced', amount: number}|{state: 'quote', max: number}} The price of the row covering the
   *   group, or "quote" with the largest group the table prices.
   */
  function quoteTransfer(rows, people) {
    var largest = 0;
    for (var i = 0; i < rows.length; i += 1) {
      if (people >= rows[i].min && people <= rows[i].max) return { state: 'priced', amount: rows[i].amount };
      largest = Math.max(largest, rows[i].max);
    }
    return { state: 'quote', max: largest };
  }

  /**
   * The transfer of a booking, priced from the place the visitor comes from.
   * @param {object} values - BookingValues.
   * @param {Object<string, Array<{min: number, max: number, amount: number}>>} transfers - Transfer rows by place
   *   (port, sosua, cabarete).
   * @returns {object} The transfer of estimate().
   */
  function transferOf(values, transfers) {
    if (values.origin === 'cruise' && values.portTransfer) return quoteTransfer(transfers.port, values.people);
    if (values.origin === 'hotel' && values.hotelTransfer) {
      if (isOneOf(PRICED_ZONES, values.zone)) return quoteTransfer(transfers[values.zone], values.people);
      return isOneOf(ZONES, values.zone) ? { state: 'quote', max: null } : { state: 'zone' };
    }
    return { state: 'none' };
  }

  /**
   * The estimate shown under the form and written in the message.
   * @param {object} values - BookingValues.
   * @param {{flat: number, capacity: number, extra: number|null, deposit: number}} price - The chosen boat's prices.
   * @param {Object<string, Array<{min: number, max: number, amount: number}>>} transfers - Transfer rows by place
   *   (port, sosua, cabarete).
   * @returns {{boat: object, transfer: object, total: number, deposit: number}} boat = quoteBoat(); transfer =
   *   {state: 'none'} | {state: 'priced', amount} | {state: 'quote', max: number|null} (null: from the airport or
   *   another area, never priced here) | {state: 'zone'} (switched on before choosing the area, which the form
   *   requires); total = boat total plus a priced transfer; deposit = the boat's.
   */
  function estimate(values, price, transfers) {
    var boat = quoteBoat(price, values.people);
    var transfer = transferOf(values, transfers);
    return {
      boat: boat,
      transfer: transfer,
      total: boat.total + (transfer.state === 'priced' ? transfer.amount : 0),
      deposit: price.deposit
    };
  }

  /**
   * Whether a "YYYY-MM-DD" string is a real calendar date.
   * @param {string} value - Candidate date.
   * @returns {boolean} True for an existing date.
   */
  function isDate(value) {
    var match = DATE.exec(value || '');
    if (!match) return false;
    var date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
    return date.getUTCFullYear() === +match[1] && date.getUTCMonth() === +match[2] - 1 && date.getUTCDate() === +match[3];
  }

  /**
   * Whether a value is one of a list (exact match: "constructor" is never a boat).
   * @param {string[]} list - Allowed values.
   * @param {string} value - Candidate.
   * @returns {boolean} True when listed.
   */
  function isOneOf(list, value) {
    return list.indexOf(value) !== -1;
  }

  /**
   * Trimmed text of a field.
   * @param {string|undefined} value - Field value.
   * @returns {string} The value without surrounding spaces ('' when missing).
   */
  function clean(value) {
    return String(value === undefined || value === null ? '' : value).trim();
  }

  /**
   * Checks a booking. Only the fields of the chosen origin are checked.
   * @param {object} values - BookingValues.
   * @param {string} today - Earliest allowed date, "YYYY-MM-DD" (todayIn).
   * @param {string[]} boatIds - The boats the form offers.
   * @returns {Object<string, string>} Error key by field name (booking.error.*); empty when the booking is valid.
   */
  function validate(values, today, boatIds) {
    var errors = {};
    if (!isOneOf(boatIds, values.boat)) errors.boat = 'booking.error.boat';
    if (!isDate(values.date)) errors.date = 'booking.error.date';
    else if (values.date < today) errors.date = 'booking.error.datePast';
    var people = values.people;
    if (typeof people !== 'number' || people % 1 !== 0 || people < MIN_PEOPLE || people > MAX_PEOPLE) {
      errors.people = 'booking.error.people';
    }
    if (!isOneOf(ORIGINS, values.origin)) errors.origin = 'booking.error.origin';
    if (values.origin === 'cruise') {
      if (!clean(values.ship)) errors.ship = 'booking.error.ship';
      if (!TIME.test(clean(values.allAboard))) errors.allAboard = 'booking.error.allAboard';
    }
    if (values.origin === 'hotel') {
      if (!isOneOf(ZONES, values.zone)) errors.zone = 'booking.error.zone';
      if (!clean(values.hotel)) errors.hotel = 'booking.error.hotel';
    }
    if (!clean(values.name)) errors.name = 'booking.error.name';
    return errors;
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
   * The booking message (WhatsApp text or email body), one line per entry.
   * @param {object} values - A valid BookingValues.
   * @param {object} result - estimate() of the same values.
   * @param {{t: Function, format: Function, boatName: Function, date: Function}} text - t(key) gives a string in
   *   the message language; format(n) an amount; boatName(id) the boat's name; date(value) the written date.
   * @returns {string[]} The lines, starting with the greeting and a blank line.
   */
  function messageLines(values, result, text) {
    var t = text.t;
    var format = text.format;
    var line = function (key, value) { return '• ' + t(key) + ': ' + value; };
    var from = t('booking.msg.fromOwn');
    if (values.origin === 'cruise') {
      from = fill(t('booking.msg.fromCruise'), {
        port: t('booking.port.' + (isOneOf(PORTS, values.port) ? values.port : 'unsure')),
        ship: clean(values.ship),
        time: clean(values.allAboard)
      });
    } else if (values.origin === 'hotel') {
      from = isOneOf(PRICED_ZONES, values.zone)
        ? fill(t('booking.msg.fromZone'), { zone: t('booking.zone.' + values.zone), hotel: clean(values.hotel) })
        : fill(t('booking.msg.fromHotel'), { hotel: clean(values.hotel) });
    }

    var boat = result.boat;
    var parts = [fill(t('booking.msg.priceBoat'), { amount: format(boat.flat), capacity: boat.capacity })];
    if (boat.extraTotal > 0) {
      var extraKey = boat.extraPeople === 1 ? 'booking.msg.priceExtraOne' : 'booking.msg.priceExtra';
      parts.push(fill(t(extraKey), { count: boat.extraPeople, each: format(boat.extraEach) }));
    }
    if (result.transfer.state === 'priced') {
      parts.push(fill(t('booking.msg.priceTransfer'), { amount: format(result.transfer.amount) }));
    }
    var price = parts.length > 1 ? parts.join(' + ') + ' = ' + format(result.total) : format(result.total);
    if (result.transfer.state === 'quote') price += ' ' + t('booking.msg.priceTransferQuote');

    var lines = [
      t('booking.msg.greeting'),
      '',
      line('booking.msg.boat', text.boatName(values.boat)),
      line('booking.msg.date', text.date(values.date)),
      line('booking.msg.people', values.people),
      line('booking.msg.from', from)
    ];
    if (result.transfer.state === 'priced') {
      var pricedKey = values.origin === 'cruise' ? 'booking.msg.transferPriced' : 'booking.msg.transferPricedHotel';
      lines.push(line('booking.msg.transfer', fill(t(pricedKey), { amount: format(result.transfer.amount) })));
    } else if (result.transfer.state === 'quote') {
      lines.push(line('booking.msg.transfer', t('booking.msg.transferQuote')));
    }
    lines.push(line('booking.msg.price', price));
    lines.push(line('booking.msg.deposit', format(result.deposit)));
    if (clean(values.occasion)) lines.push(line('booking.msg.occasion', clean(values.occasion)));
    lines.push(line('booking.msg.name', clean(values.name)));
    return lines;
  }

  /**
   * The boat named in the page address (?boat=<id>), when the form offers it.
   * @param {string} search - location.search, e.g. "?boat=viking".
   * @param {string[]} boatIds - The boats the form offers.
   * @returns {string|null} The boat id, or null.
   */
  function boatFromQuery(search, boatIds) {
    var pairs = String(search || '').replace(/^\?/, '').split('&');
    for (var i = 0; i < pairs.length; i += 1) {
      var pair = pairs[i].split('=');
      if (pair[0] !== 'boat' || pair.length < 2) continue;
      var value;
      try {
        value = decodeURIComponent(pair[1].replace(/\+/g, ' '));
      } catch (error) {
        return null;
      }
      return isOneOf(boatIds, value) ? value : null;
    }
    return null;
  }

  window.SiteBookingCore = {
    todayIn: todayIn,
    quoteBoat: quoteBoat,
    quoteTransfer: quoteTransfer,
    estimate: estimate,
    validate: validate,
    messageLines: messageLines,
    boatFromQuery: boatFromQuery
  };
})();
