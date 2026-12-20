/**
 * prices.mjs — Reads the boat prices from the price tables of src/partials/fleet.html at build time.
 *
 * Same rules as assets/js/prices.js (which does the same in the browser):
 * - <table class="prices" data-prices="id"> is one boat ("boat-<id>") or the transport table; data-tour="boats"
 *   groups them;
 * - data-pricing="charter" tables (one per boat) have a data-charge="flat" row (the whole boat for up to its
 *   data-max people) and a data-charge="extra" row (each extra person); extra rows are add-ons, never a "from"
 *   price; data-deposit is the fixed deposit that books the boat;
 * - the data-pricing="transfer" table (the optional round trip to Sosúa beach, one price for the whole group per size
 *   range and place: a column each for port, sosua and cabarete) is an add-on too: it never counts for "from" prices, price ranges or offers;
 * - a cell on offer puts its regular price first, crossed out: <td><s>US$1,200</s> US$1,100</td>. The price
 *   charged is the one outside the <s> (that is what "from" prices, the JSON-LD and the booking form use); the
 *   <s> amount only goes on screen, before the "from" label of a scope whose lowest price is on offer.
 * Used by tools/build.mjs: "from" labels ([data-price-from]), JSON-LD offers and llms.txt.
 */

/**
 * @typedef {{min: number|null, max: number|null, charge: 'flat'|'extra'|null, nameKey: string|null,
 *   cells: Array<number|null>, was: Array<number|null>}} PriceRow
 *   cells are the prices charged; was is, cell by cell, the crossed-out regular price of a cell on offer
 *   (null when the cell is not on offer). nameKey is the first data-i18n key inside the row's first <th>.
 * @typedef {{id: string, tour: string|null, pricing: 'charter'|'transfer'|null, deposit: number|null,
 *   options: string[], optionKeys: Array<string|null>, rows: PriceRow[]}} PriceTable
 *   options / optionKeys are the price columns (th data-option) and their labels.
 */

/** data-pricing values this site uses. */
const PRICING_MODELS = ['charter', 'transfer'];

/** <table … class="prices" …>…</table> — 1 = opening tag attributes, 2 = contents. */
const TABLE = /<table\b([^>]*\bclass="prices"[^>]*)>([\s\S]*?)<\/table>/g;

/** <s>…</s> in a price cell: the regular price, crossed out, of a cell on offer — 1 = its contents. */
const WAS = /<s\b[^>]*>([\s\S]*?)<\/s>/;

/** <tag … data-price-from="scope" …>text</tag> — 1 = tag, 2 = attributes, 3 = scope, 5 = closing tag. */
const PRICE_FROM = /<([a-zA-Z][a-zA-Z0-9]*)\b([^>]*\sdata-price-from="([^"]+)"[^>]*)>([^<]*)(<\/\1\s*>)/g;

/**
 * Reads one attribute from a tag's attribute string.
 * @param {string} attrs - Attribute string of an opening tag.
 * @param {string} name - Attribute name.
 * @returns {string|null} The value, or null when absent.
 */
function attribute(attrs, name) {
  const match = attrs.match(new RegExp(`\\s${name}="([^"]*)"`));
  return match ? match[1] : null;
}

/**
 * Parses a whole-number attribute (data-min / data-max).
 * @param {string} attrs - Attribute string of a row.
 * @param {string} name - Attribute name.
 * @returns {number|null} The number, or null when absent or not a number.
 */
function wholeNumber(attrs, name) {
  const value = parseInt(attribute(attrs, name), 10);
  return Number.isFinite(value) ? value : null;
}

/**
 * Reads an amount such as "US$100", "US$1,000" or "+US$25" (tags and symbols are ignored).
 * @param {string} markup - HTML holding one amount.
 * @returns {number|null} The amount in USD, or null when there is no number.
 */
function parseAmount(markup) {
  const amount = parseFloat(markup.replace(/<[^>]*>/g, '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(amount) ? amount : null;
}

/**
 * Price charged by a cell: its amount outside the crossed-out regular price, if it has one.
 * @param {string} cell - Inner HTML of a <td>, e.g. "US$900" or "<s>US$1,000</s> US$900".
 * @returns {number|null} The amount in USD, or null when the cell has no number.
 */
function parseCell(cell) {
  return parseAmount(cell.replace(new RegExp(WAS.source, 'g'), ''));
}

/**
 * Regular price of a cell on offer (the amount in its <s>).
 * @param {string} cell - Inner HTML of a <td>.
 * @returns {number|null} The amount in USD, or null when the cell is not on offer.
 */
function parseWas(cell) {
  const match = cell.match(WAS);
  return match ? parseAmount(match[1]) : null;
}

/**
 * Reads every price table of a page.
 * @param {string} html - Page or template markup.
 * @returns {PriceTable[]} The tables, in document order.
 */
export function parsePriceTables(html) {
  return [...html.matchAll(TABLE)].map(([, attrs, body]) => {
    const head = (body.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/) || [, ''])[1];
    const rowsHtml = (body.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/) || [, ''])[1];
    const pricing = attribute(attrs, 'data-pricing');
    const deposit = parseFloat(attribute(attrs, 'data-deposit'));
    const rows = [...rowsHtml.matchAll(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g)].map(([, rowAttrs, rowHtml]) => {
      const cells = [...rowHtml.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((match) => match[1]);
      return {
        min: wholeNumber(rowAttrs, 'data-min'),
        max: wholeNumber(rowAttrs, 'data-max'),
        charge: attribute(rowAttrs, 'data-charge'),
        nameKey: attribute((rowHtml.match(/<th\b[\s\S]*?<\/th>/) || [''])[0], 'data-i18n'),
        cells: cells.map(parseCell),
        was: cells.map(parseWas)
      };
    });
    const optionCells = [...head.matchAll(/<th\b([^>]*\sdata-option="[^"]+"[^>]*)>/g)].map((match) => match[1]);
    return {
      id: attribute(attrs, 'data-prices'),
      tour: attribute(attrs, 'data-tour'),
      pricing: PRICING_MODELS.includes(pricing) ? pricing : null,
      deposit: Number.isFinite(deposit) && deposit > 0 ? deposit : null,
      options: optionCells.map((cellAttrs) => attribute(cellAttrs, 'data-option')),
      optionKeys: optionCells.map((cellAttrs) => attribute(cellAttrs, 'data-i18n')),
      rows
    };
  });
}

/**
 * Cells a scope can be booked at: every priced cell of the non-extra rows of its tables (transfer tables are
 * add-ons, never part of a scope).
 * @param {PriceTable[]} tables - Parsed tables.
 * @param {string} scope - Table id (data-prices) or group (data-tour).
 * @returns {Array<{price: number, was: number|null}>} Price charged and regular price (null when not on offer)
 *   of each cell, in table order.
 */
function scopeCells(tables, scope) {
  return tables
    .filter((table) => table.pricing !== 'transfer' && (table.id === scope || table.tour === scope))
    .flatMap((table) => table.rows
      .filter((row) => row.charge !== 'extra')
      .flatMap((row) => row.cells
        .map((price, index) => ({ price, was: row.was[index] }))
        .filter((cell) => cell.price !== null)));
}

/**
 * Lowest bookable price of a scope (the "from" price).
 * @param {PriceTable[]} tables - Parsed tables.
 * @param {string} scope - Table id or data-tour group.
 * @returns {number|null} USD, or null when the scope has no price.
 */
export function minPrice(tables, scope) {
  const prices = scopeCells(tables, scope).map((cell) => cell.price);
  return prices.length ? Math.min(...prices) : null;
}

/**
 * Regular price of the lowest bookable price of a scope, when that price is on offer: the crossed-out amount
 * shown before its "from" label.
 * @param {PriceTable[]} tables - Parsed tables.
 * @param {string} scope - Table id or data-tour group.
 * @returns {number|null} USD, or null when the "from" price is not on offer (or the scope has no price).
 */
export function minWasPrice(tables, scope) {
  const low = minPrice(tables, scope);
  const offers = scopeCells(tables, scope)
    .filter((cell) => cell.price === low && cell.was !== null && cell.was > cell.price)
    .map((cell) => cell.was);
  return offers.length ? Math.min(...offers) : null;
}

/**
 * Highest bookable price of a scope (the top of the JSON-LD price range).
 * @param {PriceTable[]} tables - Parsed tables.
 * @param {string} scope - Table id or data-tour group.
 * @returns {number|null} USD, or null when the scope has no price.
 */
export function maxPrice(tables, scope) {
  const prices = scopeCells(tables, scope).map((cell) => cell.price);
  return prices.length ? Math.max(...prices) : null;
}

/**
 * Number of bookable prices in a scope (one per boat for the "boats" group).
 * @param {PriceTable[]} tables - Parsed tables.
 * @param {string} scope - Table id or data-tour group.
 * @returns {number} Count of priced cells in non-extra rows.
 */
export function priceCount(tables, scope) {
  return scopeCells(tables, scope).length;
}

/**
 * Cells whose crossed-out regular price is not above the price charged (an editing mistake: the offer would
 * show a "discount" that is none).
 * @param {PriceTable[]} tables - Parsed tables.
 * @returns {string[]} One "table id: US$was → US$price" entry per wrong cell, in table order.
 */
export function wasPriceErrors(tables) {
  return tables.flatMap((table) => table.rows.flatMap((row) => row.cells
    .map((price, index) => ({ price, was: row.was[index] }))
    .filter((cell) => cell.was !== null && !(cell.price !== null && cell.was > cell.price))
    .map((cell) => `${table.id}: ${formatUsd(cell.was)} → ${cell.price === null ? 'no price' : formatUsd(cell.price)}`)));
}

/**
 * The transfer prices from one place.
 * @param {PriceTable[]} tables - Parsed tables.
 * @param {string} place - Column of the transfer table (th data-option): "port", "sosua" or "cabarete".
 * @returns {Array<{min: number, max: number, amount: number}>} One entry per group size with a price, in table
 *   order; empty when the table has no such column.
 */
export function transferPrices(tables, place) {
  const table = tables.find((candidate) => candidate.pricing === 'transfer');
  const column = table ? table.options.indexOf(place) : -1;
  if (column === -1) return [];
  return table.rows
    .filter((row) => row.min !== null && row.max !== null && typeof row.cells[column] === 'number')
    .map((row) => ({ min: row.min, max: row.max, amount: row.cells[column] }));
}

/**
 * Formats a USD amount the way the tables do (same rule as format() in assets/js/prices.js).
 * @param {number} amount - Amount in USD.
 * @returns {string} E.g. "US$1,250", or "US$17.50" when there are cents.
 */
export function formatUsd(amount) {
  const decimals = amount % 1 === 0 ? 0 : 2;
  return `US$${amount.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}

/**
 * Writes the "from" price of every [data-price-from] element into the markup, so the static HTML shows the right
 * price without JavaScript. When that price is on offer, its regular price goes right before the element, crossed
 * out: <s class="price-was">US$1,000</s> <strong data-price-from…>US$900</strong>.
 * @param {string} html - Page markup.
 * @param {PriceTable[]} tables - Parsed tables (from src/partials/fleet.html).
 * @returns {{html: string, unknown: string[]}} Filled markup, and the scopes without a price (sorted, unique).
 */
export function fillPriceFrom(html, tables) {
  const unknown = new Set();
  const output = html.replace(PRICE_FROM, (match, tag, attrs, scope, text, closing) => {
    const amount = minPrice(tables, scope);
    if (amount === null) {
      unknown.add(scope);
      return match;
    }
    const filled = `<${tag}${attrs}>${formatUsd(amount)}${closing}`;
    const was = minWasPrice(tables, scope);
    return was === null ? filled : `<s class="price-was">${formatUsd(was)}</s> ${filled}`;
  });
  return { html: output, unknown: [...unknown].sort() };
}
