/**
 * prices.js — Reads the boat prices from the price tables on the page (source: src/partials/fleet.html; the build
 * applies the same rules in tools/lib/prices.mjs).
 *
 * The tables are the single source of prices:
 * - table[data-prices="boat-<id>"] (data-pricing="charter", one per boat): the row with data-charge="flat" is the
 *   price of the whole boat for up to its data-max people, the row with data-charge="extra" what each person above
 *   that adds (no extra row: no extras); data-deposit is the fixed deposit (USD) that books the boat;
 * - table[data-prices="boats-transfer"] (data-pricing="transfer"): the round trip to Sosúa beach, one price for the
 *   whole group per size range (rows data-min / data-max) and place (columns th[data-option]: port, sosua, cabarete).
 * A cell on offer puts its regular price first, crossed out (<td><s>US$1,200</s> US$1,100</td>): only the amount
 * outside the <s> is charged. The build already writes the "from" labels; this script only reads.
 * Exposes window.SitePrices = { boat, transfers, format } for booking.js, which hands the numbers to the pure
 * functions of booking-core.js.
 */
(function () {
  'use strict';

  var TRANSFER_TABLE = 'boats-transfer';
  var TRANSFER_PLACES = ['port', 'sosua', 'cabarete'];

  /**
   * Text of a node and its descendants, leaving out <s> elements (the crossed-out regular price).
   * @param {Node} node - A table cell or one of its children.
   * @returns {string} The text that is charged.
   */
  function chargedText(node) {
    if (node.nodeName === '#text') return node.textContent;
    if (node.nodeName === 'S') return '';
    var text = '';
    for (var i = 0; i < node.childNodes.length; i += 1) text += chargedText(node.childNodes[i]);
    return text;
  }

  /**
   * Amount charged by a cell such as "US$1,100", "+US$25" or "<s>US$1,200</s> US$1,100".
   * @param {Element|null} cell - A <td>.
   * @returns {number|null} USD, or null when the cell has no number.
   */
  function cellAmount(cell) {
    if (!cell) return null;
    var amount = parseFloat(chargedText(cell).replace(/[^0-9.]/g, ''));
    return isFinite(amount) ? amount : null;
  }

  /**
   * Whole number of an attribute.
   * @param {Element} element - Element carrying the attribute.
   * @param {string} name - Attribute name.
   * @returns {number|null} The number, or null when absent or not a number.
   */
  function wholeNumber(element, name) {
    var value = parseInt(element.getAttribute(name), 10);
    return isFinite(value) ? value : null;
  }

  /**
   * Prices of one boat.
   * @param {string} id - Boat id, e.g. "libreterre" (its table is data-prices="boat-<id>").
   * @returns {{flat: number, capacity: number, extra: number|null, deposit: number}|null} The whole-boat price for
   *   up to `capacity` people, the price of each person above that (null: none), the deposit; null when the boat
   *   has no complete table.
   */
  function boat(id) {
    var table = document.querySelector('table[data-prices="boat-' + id + '"]');
    if (!table) return null;
    var flatRow = table.querySelector('tbody tr[data-charge="flat"]');
    var extraRow = table.querySelector('tbody tr[data-charge="extra"]');
    var flat = flatRow ? cellAmount(flatRow.querySelector('td')) : null;
    var capacity = flatRow ? wholeNumber(flatRow, 'data-max') : null;
    var deposit = parseFloat(table.getAttribute('data-deposit'));
    if (flat === null || capacity === null || !(deposit > 0)) return null;
    return {
      flat: flat,
      capacity: capacity,
      extra: extraRow ? cellAmount(extraRow.querySelector('td')) : null,
      deposit: deposit
    };
  }

  /**
   * The transfer prices, place by place.
   * @returns {Object<string, Array<{min: number, max: number, amount: number}>>} For each place (port, sosua,
   *   cabarete), one entry per group-size range with a price, in table order; empty when it has no column.
   */
  function transfers() {
    var result = {};
    TRANSFER_PLACES.forEach(function (place) { result[place] = []; });
    var table = document.querySelector('table[data-prices="' + TRANSFER_TABLE + '"]');
    if (!table) return result;
    var columns = table.querySelectorAll('thead th[data-option]');
    var rows = table.querySelectorAll('tbody tr[data-min]');
    for (var i = 0; i < rows.length; i += 1) {
      var min = wholeNumber(rows[i], 'data-min');
      var max = wholeNumber(rows[i], 'data-max');
      var cells = rows[i].querySelectorAll('td');
      for (var j = 0; j < columns.length; j += 1) {
        var list = result[columns[j].getAttribute('data-option')];
        var amount = cellAmount(cells[j]);
        if (list && min !== null && max !== null && amount !== null) list.push({ min: min, max: max, amount: amount });
      }
    }
    return result;
  }

  /**
   * Formats a USD amount the way the tables do (same rule as formatUsd() in tools/lib/prices.mjs).
   * @param {number} amount - Amount in USD.
   * @returns {string} E.g. "US$1,250", or "US$17.50" when there are cents.
   */
  function format(amount) {
    var decimals = amount % 1 === 0 ? 0 : 2;
    return 'US$' + amount.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  window.SitePrices = { boat: boat, transfers: transfers, format: format };
})();
