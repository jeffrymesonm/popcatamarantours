/**
 * fragments.mjs — Pieces of src/partials/fleet.html that other pages reuse, so each boat's photos, texts and prices
 * live in one place: a boat's sheet shown inline, the boat cards as links to each boat's page, and hidden copies of
 * the price tables for the pages that hold the booking form.
 * Everything here works on the untranslated partial: the pieces keep their data-i18n keys and {{markers}}, and the
 * build (tools/build.mjs) translates and fills them with the rest of the page.
 */

/**
 * The <dialog> of a boat.
 * @param {string} fleetHtml - Contents of src/partials/fleet.html.
 * @param {string} id - Boat id, e.g. "fp43".
 * @returns {string} Markup between <dialog …> and </dialog>.
 * @throws {Error} When there is no such boat.
 */
function dialogOf(fleetHtml, id) {
  const match = fleetHtml.match(new RegExp(`<dialog\\b[^>]*\\sid="boat-${id}"[^>]*>([\\s\\S]*?)</dialog>`));
  if (!match) throw new Error(`fleet.html has no sheet for boat "${id}"`);
  return match[1];
}

/**
 * A boat's sheet to show inside a page: gallery, description, specs, price table, what it includes and deposit.
 * @param {string} fleetHtml - Contents of src/partials/fleet.html.
 * @param {string} id - Boat id.
 * @returns {string} The sheet without its close button, its heading (the page has its own H1) and its link to the page.
 */
export function boatSheet(fleetHtml, id) {
  return dialogOf(fleetHtml, id)
    .replace(/\s*<button\b[^>]*\sdata-boat-close[^>]*>[\s\S]*?<\/button>/, '')
    .replace(/\s*<h3\b[\s\S]*?<\/h3>/, '')
    .replace(/\s*<a\b[^>]*\sclass="boat-sheet__more"[\s\S]*?<\/a>/, '')
    .trim();
}

/**
 * Cards of some boats, each one a link to the boat's page ({{page-url:boat-<id>}}).
 * @param {string} fleetHtml - Contents of src/partials/fleet.html.
 * @param {string[]} ids - Boat ids, in the order to show them.
 * @returns {string} A <ul class="fleet__grid">.
 */
export function boatCards(fleetHtml, ids) {
  const cards = ids.map((id, index) => {
    const match = fleetHtml.match(new RegExp(`<li\\b[^>]*\\sid="boat-${id}-card"[\\s\\S]*?</li>`));
    if (!match) throw new Error(`fleet.html has no card for boat "${id}"`);
    return match[0]
      .replace(/^<li\b[^>]*>/, `<li class="boat-card" data-reveal style="--delay: ${(index % 3) * 80}ms">`)
      .replace(/<button\b[^>]*\sdata-boat-open[^>]*>/, `<a class="boat-card__open" href="{{page-url:boat-${id}}}">`)
      .replace('</button>', '</a>');
  });
  return `<ul class="fleet__grid">\n  ${cards.join('\n  ')}\n</ul>`;
}

/**
 * Hidden copies of the price tables a page does not show, for its booking form (assets/js/prices.js reads them).
 * @param {string} fleetHtml - Contents of src/partials/fleet.html.
 * @param {string[]} shownIds - Boats whose table the page already shows.
 * @returns {string} A hidden <div> with the other boats' tables and the transfer table.
 */
export function hiddenPriceTables(fleetHtml, shownIds) {
  const shown = shownIds.map((id) => `data-prices="boat-${id}"`);
  const tables = [...fleetHtml.matchAll(/<table\b[^>]*\bclass="prices"[^>]*>[\s\S]*?<\/table>/g)]
    .map(([table]) => table)
    .filter((table) => !shown.some((mark) => table.includes(mark)));
  return `<div hidden data-price-tables>\n${tables.join('\n')}\n</div>`;
}
