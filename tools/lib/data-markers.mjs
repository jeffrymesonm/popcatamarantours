/**
 * data-markers.mjs — The {{markers}} of the pages written as text files (src/pages/, src/blog/). Prices, capacities
 * and deposits are never typed there: they come from the price tables of src/partials/fleet.html, so a changed price
 * reaches every page.
 *
 * {{price:<boat>}}        the whole boat                 {{capacity:<boat>}}  people that price covers
 * {{extra:<boat>}}        each person above that         {{deposit:<boat>}}   what books the boat
 * {{per-person:<boat>}}   the price shared by a full boat, rounded up to the dollar
 * {{total:<boat>/<n>}}    the boat for n people          {{min-price}}        the cheapest boat
 * {{boats-table}}         every boat with its numbers    {{transfer-table}}   the cruise port transfer by group size
 * {{transfer:<n>}}        round trip port ↔ Sosúa for "up to n people": n ends a row of the transfer table
 * {{transfer-table:hotels}}  the transfer from the hotels of Sosúa and Cabarete, a column each
 * {{transfer:<zone>/<n>}} like {{transfer:<n>}}, from the hotels of a zone: sosua or cabarete
 * {{page:<page id>}}      address of another page, in the same language ("booking" = the booking form)
 * The tables stand alone in their paragraph. <boat> is a boat id: fp43, ocean-king, libreterre, cat-jacuzzi,
 * viking, yacht-jacuzzi.
 */
import { fillPlaceholders } from './template.mjs';
import { formatUsd, minPrice, transferPrices } from './prices.mjs';
import { escapeHtml } from './translate.mjs';

/** Largest group the booking form takes. */
const MAX_PEOPLE = 100;

/** Words of the tables. */
const WORDS = {
  en: {
    boats: ['Boat', 'Type', 'People included', 'Whole boat', 'Per person, boat full', 'Each extra person', 'Deposit'],
    transfer: ['Group', 'Round trip'],
    hotels: ['Group', 'From Sosúa', 'From Cabarete'],
    range: (min, max) => `${min} to ${max} people`
  },
  es: {
    boats: ['Barco', 'Tipo', 'Personas incluidas', 'Barco completo', 'Por persona, barco lleno', 'Persona adicional', 'Depósito'],
    transfer: ['Grupo', 'Ida y vuelta'],
    hotels: ['Grupo', 'Desde Sosúa', 'Desde Cabarete'],
    range: (min, max) => `${min} a ${max} personas`
  }
};

/**
 * A table that scrolls sideways inside its own box on phones.
 * @param {string[]} head - Column titles.
 * @param {string[][]} rows - Cells as HTML; the first one names the row.
 * @returns {string} HTML.
 */
function tableHtml(head, rows) {
  const titles = head.map((cell) => `<th scope="col">${cell}</th>`).join('');
  const body = rows.map(([first, ...cells]) => `<tr><th scope="row">${first}</th>${cells.map((cell) => `<td>${cell}</td>`).join('')}</tr>`);
  return `<div class="table-scroll"><table>\n<thead><tr>${titles}</tr></thead>\n<tbody>\n${body.join('\n')}\n</tbody>\n</table></div>`;
}

/**
 * Value of each marker for one language.
 * @param {{tables: object[], boats: Array<{id: string, name: string, type: string}>, pageUrl: (id: string) => string|undefined,
 *   lang: string}} input - tables: parsed price tables (tools/lib/prices.mjs); boats: in page order, named in the
 *   page's language; pageUrl: address of a page from the page being written.
 * @returns {(name: string, arg: string|null) => string|undefined} Resolver; undefined for anything unknown.
 */
export function markerResolver({ tables, boats, pageUrl, lang }) {
  const words = WORDS[lang];
  const numbers = (id) => {
    const table = tables.find((item) => item.id === `boat-${id}`);
    if (!table) return null;
    const flat = table.rows.find((row) => row.charge === 'flat');
    const extra = table.rows.find((row) => row.charge === 'extra');
    return { price: flat.cells[0], capacity: flat.max, extra: extra ? extra.cells[0] : null, deposit: table.deposit };
  };
  const perPerson = (boat) => formatUsd(Math.ceil(boat.price / boat.capacity));
  const perBoat = {
    price: (boat) => formatUsd(boat.price),
    capacity: (boat) => String(boat.capacity),
    extra: (boat) => formatUsd(boat.extra),
    deposit: (boat) => formatUsd(boat.deposit),
    'per-person': perPerson
  };
  return (name, arg) => {
    if (name === 'min-price' && arg === null) return formatUsd(minPrice(tables, 'boats'));
    if (name === 'page' && arg) return pageUrl(arg);
    if (name === 'boats-table' && arg === null) {
      return tableHtml(words.boats, boats.map(({ id, name: boatName, type }) => {
        const boat = numbers(id);
        const url = pageUrl(`boat-${id}`);
        const label = escapeHtml(boatName);
        return [url ? `<a href="${url}">${label}</a>` : label, type, perBoat.capacity(boat), perBoat.price(boat), perPerson(boat), perBoat.extra(boat), perBoat.deposit(boat)];
      }));
    }
    if (name === 'transfer-table' && arg === null) {
      return tableHtml(words.transfer, transferPrices(tables, 'port').map((row) => [words.range(row.min, row.max), formatUsd(row.amount)]));
    }
    if (name === 'transfer-table' && arg === 'hotels') {
      const cabarete = transferPrices(tables, 'cabarete');
      return tableHtml(words.hotels, transferPrices(tables, 'sosua')
        .map((row, index) => [words.range(row.min, row.max), formatUsd(row.amount), formatUsd(cabarete[index].amount)]));
    }
    if (name === 'transfer' && arg) {
      const [place, size] = arg.includes('/') ? arg.split('/') : ['port', arg];
      const row = transferPrices(tables, place).find((item) => String(item.max) === size);
      return row ? formatUsd(row.amount) : undefined;
    }
    if (name === 'total' && arg) {
      const [id, count] = arg.split('/');
      const people = /^\d+$/.test(count || '') ? Number(count) : 0;
      const boat = numbers(id);
      if (!boat || people < 1 || people > MAX_PEOPLE) return undefined;
      return formatUsd(boat.price + Math.max(0, people - boat.capacity) * (boat.extra || 0));
    }
    if (Object.prototype.hasOwnProperty.call(perBoat, name) && arg) {
      const boat = numbers(arg);
      return boat ? perBoat[name](boat) : undefined;
    }
    return undefined;
  };
}

/**
 * Fills the markers of some rendered Markdown. A table marker replaces the paragraph that holds it.
 * @param {string} html - HTML with {{markers}}.
 * @param {(name: string, arg: string|null) => string|undefined} resolve - From markerResolver.
 * @returns {{html: string, unknown: string[]}} Filled HTML, and the markers nobody knows.
 */
export function fillDataMarkers(html, resolve) {
  return fillPlaceholders(html.replace(/<p>(\{\{(?:boats|transfer)-table(?::\w+)?\}\})<\/p>/g, '$1'), resolve);
}
