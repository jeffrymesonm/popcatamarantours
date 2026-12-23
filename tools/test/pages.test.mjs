/**
 * pages.test.mjs — The pages written as text files (src/pages/, src/blog/) as the real build generates them: their
 * addresses, what each kind of page shows, its JSON-LD, its booking form and its texts.
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { build } from '../build.mjs';
import { SITE } from '../site.config.mjs';
import { loadContent } from '../lib/content.mjs';
import { plainText, renderMarkdown } from '../lib/markdown.mjs';
import { ROOT, ORIGIN, BOAT_IDS, makeTempDir, copySources, editSource, removeTempDirs, graphOf, decodeHtml } from './helpers.mjs';

/** Addresses fixed by the design: page id → [English, Spanish]. */
const BOAT_URLS = {
  'boat-fp43': ['/boats/fountaine-pajot-43/', '/es/barcos/fountaine-pajot-43/'],
  'boat-ocean-king': ['/boats/ocean-king-iv/', '/es/barcos/ocean-king-iv/'],
  'boat-libreterre': ['/boats/libreterre-52/', '/es/barcos/libreterre-52/'],
  'boat-cat-jacuzzi': ['/boats/catamaran-with-jacuzzi/', '/es/barcos/catamaran-con-jacuzzi/'],
  'boat-viking': ['/boats/viking-48/', '/es/barcos/viking-48/'],
  'boat-yacht-jacuzzi': ['/boats/yacht-with-jacuzzi/', '/es/barcos/yate-con-jacuzzi/']
};
const TOPIC_URLS = {
  'amber-cove': ['/catamaran-amber-cove/', '/es/catamaran-amber-cove/'],
  'taino-bay': ['/catamaran-taino-bay/', '/es/catamaran-taino-bay/'],
  'puerto-plata': ['/catamaran-puerto-plata/', '/es/catamaran-puerto-plata/'],
  sosua: ['/catamaran-sosua/', '/es/catamaran-sosua/'],
  cabarete: ['/catamaran-cabarete/', '/es/catamaran-cabarete/'],
  celebrations: ['/boat-party-sosua/', '/es/fiesta-en-barco-sosua/'],
  yachts: ['/private-yacht-puerto-plata/', '/es/yate-privado-puerto-plata/']
};
const BLOG_URLS = { blog: ['/blog/', '/es/blog/'] };
const GUIDE_URLS = {
  'guide-private-or-shared': ['/blog/private-or-shared-catamaran-puerto-plata/', '/es/blog/catamaran-privado-o-compartido-puerto-plata/'],
  'guide-price': ['/blog/private-catamaran-price-puerto-plata/', '/es/blog/precio-catamaran-privado-puerto-plata/'],
  'guide-catamaran-or-yacht': ['/blog/catamaran-or-yacht/', '/es/blog/catamaran-o-yate/'],
  'guide-from-your-cruise': ['/blog/book-a-boat-from-your-cruise/', '/es/blog/reservar-barco-desde-tu-crucero/'],
  'guide-what-to-bring': ['/blog/what-to-bring-boat-day/', '/es/blog/que-llevar-dia-en-barco/']
};
/** The days the guides were last updated, as each language writes them. */
const READABLE_DATES = {
  '2026-12-19': { en: 'December 19, 2026', es: '19 de diciembre de 2026' },
  '2026-12-21': { en: 'December 21, 2026', es: '21 de diciembre de 2026' },
  '2026-12-22': { en: 'December 22, 2026', es: '22 de diciembre de 2026' }
};
/** Boats each topic shows, in order. */
const TOPIC_BOATS = {
  'amber-cove': BOAT_IDS,
  'taino-bay': BOAT_IDS,
  'puerto-plata': BOAT_IDS,
  sosua: BOAT_IDS,
  cabarete: BOAT_IDS,
  celebrations: ['libreterre', 'cat-jacuzzi', 'fp43', 'ocean-king'],
  yachts: ['viking', 'yacht-jacuzzi']
};
const LANGS = ['en', 'es'];
/** @type of the trip on one boat: a trip, and a rental with its price, which search results can show (Product). */
const TRIP_ON_A_BOAT = ['TouristTrip', 'Product'];
const BOAT_PRICE = { fp43: 1100, 'ocean-king': 1000, libreterre: 1250, 'cat-jacuzzi': 1300, viking: 900, 'yacht-jacuzzi': 950 };
let result;
let outDir;
let content;

/**
 * Reads the generated page of a URL path.
 * @param {string} urlPath - E.g. "/es/blog/".
 * @param {string} [dir=outDir] - Output folder.
 * @returns {string} Its markup.
 */
function page(urlPath, dir = outDir) {
  return fs.readFileSync(path.join(dir, urlPath.slice(1), 'index.html'), 'utf8');
}

/**
 * Every [page id, language, URL path] of a group of pages.
 * @param {Record<string, string[]>} urls - Page id → [English, Spanish].
 * @returns {Array<[string, string, string]>} One entry per language version.
 */
function versions(urls) {
  return Object.entries(urls).flatMap(([id, paths]) => paths.map((urlPath, index) => [id, LANGS[index], urlPath]));
}

/**
 * Checks what every page written as a text file has: its file, canonical, alternates, language and only one <h1>.
 * @param {Record<string, string[]>} urls - Page id → [English, Spanish].
 * @returns {void}
 */
function assertPages(urls) {
  for (const [id, lang, urlPath] of versions(urls)) {
    assert.ok(result.files.includes(`${urlPath.slice(1)}index.html`), `${urlPath} built`);
    const html = page(urlPath);
    const { meta } = content.entries.get(`${id}:${lang}`);
    assert.ok(html.includes(`<html lang="${lang}">`), `${urlPath}: lang`);
    assert.ok(html.includes(`<link rel="canonical" href="${ORIGIN}${urlPath}">`), `${urlPath}: canonical`);
    LANGS.forEach((other, index) => assert.ok(html.includes(`hreflang="${other}" href="${ORIGIN}${urls[id][index]}"`), `${urlPath}: hreflang ${other}`));
    assert.ok(html.includes(`hreflang="x-default" href="${ORIGIN}${urls[id][0]}"`), `${urlPath}: x-default`);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${urlPath}: one h1`);
    assert.equal(decodeHtml(html.match(/<h1[^>]*>([^<]*)<\/h1>/)[1]), meta.h1, `${urlPath}: h1`);
  }
}

/**
 * The questions a page shows in its accordion.
 * @param {string} html - Page markup.
 * @returns {string[]} Questions.
 */
function shownQuestions(html) {
  return [...html.matchAll(/<button class="faq__trigger"[\s\S]*?<span>([^<]*)<\/span>/g)].map((match) => decodeHtml(match[1]));
}

/**
 * The price tables of a page, in page order.
 * @param {string} html - Page markup.
 * @returns {string[]} data-prices ids.
 */
function priceTables(html) {
  return [...html.matchAll(/<table\b[^>]*\bdata-prices="([\w-]+)"/g)].map((match) => match[1]);
}

/**
 * Own words of a text page, without its markers: lead, text, questions and answers.
 * @param {{body: string, faq: Array<{q: string, a: string}>}} entry - Content entry.
 * @returns {string[]} Lower-case words.
 */
function wordsOf(entry) {
  const text = [renderMarkdown(entry.body), ...entry.faq.flatMap((item) => [`<p>${item.q}</p>`, renderMarkdown(item.a)])].join('\n');
  return plainText(text).replace(/\{\{[^}]*\}\}/g, ' ').toLowerCase().match(/[\p{L}\p{N}']+/gu) || [];
}

/**
 * Text files of a guide that does not exist, as the owner would add them.
 * @param {string} lang - Language.
 * @param {string} [body] - Markdown after the front matter.
 * @returns {string} File contents.
 */
function newGuide(lang, body = 'A first paragraph about tides.\n\n## More\n\nText.') {
  return `---\ntitle: Tides ${lang}\ndescription: About tides.\nh1: Tides in ${lang}\nimage: assets/img/boat-viking-3.webp\nslug: tides-${lang}\ndate: 2027-01-05\nupdated: 2027-01-06\n---\n\n${body}\n`;
}

/**
 * Every page of the site in both languages, as [page id, language, URL path].
 * @returns {Array<[string, string, string]>} One entry per version: home, legal pages and text pages.
 */
function allVersions() {
  return versions({
    home: ['/', '/es/'], privacy: ['/privacy/', '/es/privacidad/'], 'booking-terms': ['/booking-terms/', '/es/terminos-de-reserva/'],
    ...BOAT_URLS, ...TOPIC_URLS, ...BLOG_URLS, ...GUIDE_URLS
  });
}

/**
 * URL paths of the links in some markup.
 * @param {string} html - Markup.
 * @param {string} urlPath - Path of the page that holds it.
 * @returns {string[]} "/es/blog/" or "/#how", in order; addresses of other sites in full.
 */
function linksIn(html, urlPath) {
  return [...html.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)].map((match) => {
    const url = new URL(match[1], `${ORIGIN}${urlPath}`);
    return url.origin === ORIGIN ? `${url.pathname}${url.hash}` : url.href;
  });
}

before(async () => {
  outDir = makeTempDir();
  result = await build({ root: ROOT, outDir });
  content = loadContent(ROOT);
});

after(removeTempDirs);

test('the build has no errors and no warnings', () => {
  assert.deepEqual(result.errors, []);
  assert.deepEqual(result.warnings, []);
});

test('six boat pages per language at the URLs of the design', () => {
  assertPages(BOAT_URLS);
});

test('a boat page: its photos, its price table, its own questions and a form that starts on it', () => {
  for (const [pageId, lang, urlPath] of versions(BOAT_URLS)) {
    const id = pageId.replace('boat-', '');
    const html = page(urlPath);
    const main = html.split('<section class="contact booking"')[0];
    assert.ok(main.includes(`data-gallery="${id}"`), `${urlPath}: gallery`);
    assert.deepEqual(priceTables(main), [`boat-${id}`], `${urlPath}: its price table is on show`);
    assert.deepEqual([...priceTables(html)].sort(), [...BOAT_IDS.map((boat) => `boat-${boat}`), 'boats-transfer'].sort(), `${urlPath}: seven tables, none twice`);
    assert.match(html, /<div hidden data-price-tables>/, `${urlPath}: the other tables are hidden`);
    assert.ok(html.includes(`data-booking-form data-default-boat="${id}"`), `${urlPath}: the form starts on the boat`);
    const faq = content.entries.get(`${pageId}:${lang}`).faq.map((item) => item.q);
    assert.ok(faq.length >= 3, `${urlPath}: at least three questions`);
    assert.deepEqual(shownQuestions(html), faq, `${urlPath}: questions on the page`);
    assert.deepEqual(graphOf(html).find((node) => node['@type'] === 'FAQPage').mainEntity.map((item) => item.name), faq, `${urlPath}: FAQPage`);
    assert.doesNotMatch(html, /<dialog\b/, `${urlPath}: the sheet is part of the page`);
  }
});

test('boat pages link the other five boats by their name', () => {
  for (const [pageId, lang, urlPath] of versions(BOAT_URLS)) {
    const related = page(urlPath).split('class="related"')[1].split('</section>')[0];
    for (const other of Object.keys(BOAT_URLS).filter((id) => id !== pageId)) {
      const { h1 } = content.entries.get(`${other}:${lang}`).meta;
      const folder = BOAT_URLS[other][LANGS.indexOf(lang)].split('/').at(-2);
      assert.ok(related.includes(`href="../${folder}/"`), `${urlPath}: links ${other}`);
      assert.ok(decodeHtml(related).includes(h1), `${urlPath}: names ${other}`);
    }
  }
});

test('Book links go to the form on the page; pages without one go to the form of the home page', () => {
  for (const [, , urlPath] of versions({ ...BOAT_URLS, ...TOPIC_URLS })) {
    const html = page(urlPath);
    assert.match(html, /<a class="btn btn--primary site-nav__cta" href="#booking"/, `${urlPath}: top bar`);
    assert.doesNotMatch(html, /href="[^"#]+#booking"/, `${urlPath}: no link leaves for another form`);
  }
  assert.match(page('/privacy/'), /<a class="btn btn--primary site-nav__cta" href="\.\.\/#booking"/);
  assert.match(page('/es/privacidad/'), /<a class="btn btn--primary site-nav__cta" href="\.\.\/#booking"/);
  assert.match(page('/'), /<a class="btn btn--primary site-nav__cta" href="#booking"/);
});

test('JSON-LD of a boat page: agency, site, page, its trip with one offer, breadcrumbs of three levels, FAQ', () => {
  for (const [pageId, lang, urlPath] of versions(BOAT_URLS)) {
    const id = pageId.replace('boat-', '');
    const url = `${ORIGIN}${urlPath}`;
    const home = lang === 'en' ? `${ORIGIN}/` : `${ORIGIN}/es/`;
    const html = page(urlPath);
    const graph = graphOf(html);
    assert.deepEqual(graph.map((node) => node['@type']), ['TravelAgency', 'WebSite', 'WebPage', TRIP_ON_A_BOAT, 'BreadcrumbList', 'FAQPage'], urlPath);
    const trip = graph.find((node) => node['@id'] === `${url}#trip`);
    assert.equal(trip.itinerary.name, lang === 'en' ? 'Sosúa beach' : 'Playa de Sosúa', `${urlPath}: where it leaves from`);
    assert.equal(trip.offers.price, BOAT_PRICE[id], urlPath);
    assert.equal(trip.offers.availability, 'https://schema.org/InStock', `${urlPath}: open for booking`);
    assert.equal(trip.offers.eligibleQuantity.maxValue, id === 'libreterre' ? 20 : 15, urlPath);
    const crumbs = graph.find((node) => node['@type'] === 'BreadcrumbList').itemListElement;
    assert.deepEqual(crumbs.map((item) => item.item), [home, `${home}#fleet`, url], urlPath);
    assert.deepEqual(crumbs.slice(0, 2).map((item) => item.name), lang === 'en' ? ['Home', 'Boats'] : ['Inicio', 'Barcos'], urlPath);
    const shown = [...html.split('class="crumbs__list"')[1].split('</ol>')[0].matchAll(/<li[^>]*>(?:<a[^>]*>)?([^<]*)/g)].map((match) => decodeHtml(match[1]));
    assert.deepEqual(shown, crumbs.map((item) => item.name), `${urlPath}: the breadcrumbs on the page are the same`);
  }
});

test('seven topic pages per language at the URLs of the design', () => {
  assertPages(TOPIC_URLS);
});

test('each topic shows its boats in order, linked to their pages, on the page and in the JSON-LD', () => {
  for (const [id, lang, urlPath] of versions(TOPIC_URLS)) {
    const html = page(urlPath);
    const grid = html.split('<ul class="fleet__grid">')[1].split('</ul>')[0];
    const links = [...grid.matchAll(/<a class="boat-card__open" href="([^"]+)"/g)].map((match) => match[1]);
    const expected = TOPIC_BOATS[id].map((boat) => `${ORIGIN}${BOAT_URLS[`boat-${boat}`][LANGS.indexOf(lang)]}`);
    assert.deepEqual(links.map((href) => new URL(href, `${ORIGIN}${urlPath}`).href), expected, `${urlPath}: cards`);
    const graph = graphOf(html);
    assert.deepEqual(graph.map((node) => node['@type']), ['TravelAgency', 'WebSite', 'WebPage', 'ItemList', 'BreadcrumbList', 'FAQPage'], urlPath);
    assert.deepEqual(graph.find((node) => node['@type'] === 'ItemList').itemListElement.map((item) => item.url), expected, `${urlPath}: ItemList`);
    const crumbs = graph.find((node) => node['@type'] === 'BreadcrumbList').itemListElement;
    assert.deepEqual(crumbs.map((item) => item.name), [lang === 'en' ? 'Home' : 'Inicio', content.entries.get(`${id}:${lang}`).meta.h1], urlPath);
    const faq = content.entries.get(`${id}:${lang}`).faq.map((item) => item.q);
    assert.ok(faq.length >= 4, `${urlPath}: at least four questions`);
    assert.deepEqual(shownQuestions(html), faq, urlPath);
    assert.deepEqual([...priceTables(html)].sort(), [...BOAT_IDS.map((boat) => `boat-${boat}`), 'boats-transfer'].sort(), `${urlPath}: the form has its seven tables`);
  }
});

test('every page written as a text file recommends at least three pages', () => {
  for (const [, , urlPath] of versions({ ...BOAT_URLS, ...TOPIC_URLS, ...GUIDE_URLS })) {
    const related = page(urlPath).split('class="related"')[1].split('</section>')[0];
    assert.ok((related.match(/class="related__link"/g) || []).length >= 3, urlPath);
  }
});

test('port pages start the form on their port and show the transfer table; the others start on no origin', () => {
  for (const [id, , urlPath] of versions(TOPIC_URLS)) {
    const html = page(urlPath);
    const form = html.match(/<form class="booking-form"[^>]*>/)[0];
    if (id === 'amber-cove' || id === 'taino-bay') {
      assert.ok(form.includes(`data-default-origin="cruise" data-default-port="${id}"`), `${urlPath}: ${form}`);
      const table = html.split('class="prose"')[1].split('</section>')[0].match(/<table>[\s\S]*?<\/table>/)[0];
      for (const amount of ['US$160', 'US$195', 'US$300', 'US$375', 'US$595']) assert.ok(table.includes(amount), `${urlPath}: ${amount}`);
    } else {
      assert.ok(!form.includes('data-default-'), `${urlPath}: ${form}`);
    }
  }
});

test('the Sosúa and Cabarete pages and the price guide show the transfer from the hotels of Sosúa and Cabarete', () => {
  for (const urlPath of [...TOPIC_URLS.sosua, ...TOPIC_URLS.cabarete, ...GUIDE_URLS['guide-price']]) {
    const prose = page(urlPath).split('class="prose"')[1].split('</section>')[0];
    const table = [...prose.matchAll(/<table>[\s\S]*?<\/table>/g)].map((match) => match[0]).find((item) => /(?:From|Desde) Cabarete/.test(item));
    assert.ok(table, `${urlPath}: table`);
    const amounts = [...table.matchAll(/<td>US\$(\d+)<\/td><td>US\$(\d+)<\/td>/g)].map((match) => [Number(match[1]), Number(match[2])]);
    assert.deepEqual(amounts, [[50, 65], [75, 85], [100, 120], [150, 150], [195, 225]], urlPath);
  }
});

test('port pages state the time to Sosúa and the cruise lines of that port', () => {
  const facts = {
    'amber-cove': [/45 min/, /Carnival/, /Princess/, /Holland America/],
    'taino-bay': [/30 min/, /Royal Caribbean/, /Celebrity/, /Norwegian/, /MSC/]
  };
  for (const [id, patterns] of Object.entries(facts)) {
    for (const urlPath of TOPIC_URLS[id]) for (const fact of patterns) assert.match(page(urlPath).split('<div class="prose">')[1], fact, `${urlPath}: ${fact}`);
  }
});

test('each page says in its title and H1 what people search for: the place, and the boat', () => {
  // Words of the searches each page answers (what the operators that rank today put in their titles).
  const searches = {
    'puerto-plata': [/Puerto Plata/, { en: /catamaran rental/i, es: /alquiler de catamar/i }],
    sosua: [/Sosúa/, { en: /catamaran rental/i, es: /alquiler de catamar/i }],
    cabarete: [/Cabarete/, { en: /boat rental|catamaran rental/i, es: /alquiler/i }],
    celebrations: [/Sosúa/, { en: /party boat/i, es: /fiesta en barco/i }],
    yachts: [/Puerto Plata/, { en: /yacht (?:rental|charter)/i, es: /alquiler de yate/i }]
  };
  for (const [id, [place, words]] of Object.entries(searches)) {
    for (const lang of LANGS) {
      const { title, h1 } = content.entries.get(`${id}:${lang}`).meta;
      for (const text of [title, h1]) for (const search of [place, words[lang]]) assert.match(text, search, `${id} (${lang})`);
    }
  }
  const titles = [...content.entries.values()].map(({ meta }) => meta.title);
  assert.equal(new Set(titles).size, titles.length, 'no two pages compete with the same title');
});

test('"a catamaran from…" is the price of the lowest-priced catamaran, not of a yacht', () => {
  const catamarans = ['fp43', 'ocean-king', 'libreterre', 'cat-jacuzzi'];
  assert.equal(Math.min(...catamarans.map((id) => BOAT_PRICE[id])), BOAT_PRICE['ocean-king'], 'the pages quote {{price:ocean-king}}');
  for (const urlPath of TOPIC_URLS['puerto-plata']) {
    const lead = page(urlPath).split('</h1>')[1].split('</section>')[0];
    assert.match(lead, /catamar[aá]n[^.]*?US\$1,000[^.]*?(?:yacht|yate)[^.]*?US\$900/, urlPath);
  }
});

test('Cabarete is 15 to 20 minutes and some 14 km from Sosúa beach, on every page (the owner corrected it on 2026-12-22)', () => {
  for (const id of ['sosua', 'cabarete']) {
    for (const lang of LANGS) {
      const { body, faq } = content.entries.get(`${id}:${lang}`);
      const text = [body, ...faq.map((item) => item.a)].join('\n');
      assert.match(text, /15 (?:to|a) 20 minut/, `${id} (${lang}): time`);
      assert.match(text, /14 k(?:m|il)/, `${id} (${lang}): distance`);
    }
  }
  for (const [, , urlPath] of allVersions()) assert.doesNotMatch(page(urlPath), /\b8 km|(?:about|unos) 10 (?:minut|from|de Cabarete)/i, `${urlPath}: the old figure`);
});

test('the catamaran with jacuzzi carries its name, Blue Sky, wherever it is listed', () => {
  for (const [index, urlPath] of BOAT_URLS['boat-cat-jacuzzi'].entries()) {
    const { meta } = content.entries.get(`boat-cat-jacuzzi:${LANGS[index]}`);
    for (const text of [meta.title, meta.h1]) assert.match(text, /Blue Sky.*jacuzzi/i, urlPath);
    assert.match(graphOf(page(urlPath)).find((node) => node['@id'].endsWith('#trip')).name, /^Blue Sky/, urlPath);
  }
  for (const [, lang, urlPath] of allVersions()) {
    const footer = decodeHtml(page(urlPath).split('<footer')[1]);
    assert.ok(footer.includes(lang === 'en' ? 'Blue Sky · Catamaran with jacuzzi' : 'Blue Sky · Catamarán con jacuzzi'), urlPath);
  }
  assert.match(fs.readFileSync(path.join(outDir, 'llms.txt'), 'utf8'), /\[Blue Sky · Catamaran with jacuzzi\]/);
});

test('the Cabarete and Puerto Plata pages say in their first paragraph that the boats leave from Sosúa beach', () => {
  for (const id of ['cabarete', 'puerto-plata']) {
    for (const [lang, beach] of [['en', /Sosúa beach/], ['es', /playa de Sosúa/]]) {
      assert.match(content.entries.get(`${id}:${lang}`).body.trim().split('\n')[0], beach, `${id} (${lang})`);
    }
  }
});

test('the blog index and the guides live at the URLs of the design', () => {
  assertPages({ ...BLOG_URLS, ...GUIDE_URLS });
});

test('the blog index shows every guide with its photo, title, summary and date, newest first', () => {
  for (const [, lang, urlPath] of versions(BLOG_URLS)) {
    const html = page(urlPath);
    const cards = html.split('class="guide-card"').slice(1);
    assert.equal(cards.length, content.guides.length, urlPath);
    content.guides.forEach((guide, index) => {
      const { meta } = content.entries.get(`${guide.id}:${lang}`);
      const card = decodeHtml(cards[index]);
      const href = card.match(/href="([^"]+)"/)[1];
      assert.equal(new URL(href, `${ORIGIN}${urlPath}`).pathname, guide.versions[lang], `${urlPath}: card ${index + 1}`);
      assert.ok(card.includes(`object-position: ${meta.focus || '50% 50%'}`), `${urlPath}: the photo keeps its subject in view`);
      for (const text of [meta.h1, meta.description, meta.image, `datetime="${meta.updated}"`]) assert.ok(card.includes(text), `${urlPath}: ${text}`);
    });
    const graph = graphOf(html);
    assert.deepEqual(graph.map((node) => node['@type']), ['TravelAgency', 'WebSite', 'WebPage', 'Blog', 'BreadcrumbList'], urlPath);
    const posts = graph.find((node) => node['@type'] === 'Blog').blogPost;
    assert.deepEqual(posts.map((post) => post.url), content.guides.map((guide) => `${ORIGIN}${guide.versions[lang]}`), urlPath);
  }
});

test('guide JSON-LD: BlogPosting with dates, author and publisher, breadcrumbs and FAQ', () => {
  for (const [id, lang, urlPath] of versions(GUIDE_URLS)) {
    const { meta, faq } = content.entries.get(`${id}:${lang}`);
    const html = page(urlPath);
    const graph = graphOf(html);
    const blog = `${ORIGIN}${BLOG_URLS.blog[LANGS.indexOf(lang)]}`;
    assert.deepEqual(graph.map((node) => node['@type']), ['TravelAgency', 'WebSite', 'WebPage', 'BlogPosting', 'BreadcrumbList', 'FAQPage'], urlPath);
    const post = graph.find((node) => node['@type'] === 'BlogPosting');
    assert.equal(post.headline, meta.h1, urlPath);
    assert.equal(post.image, `${ORIGIN}/${meta.image}`, urlPath);
    assert.deepEqual([post.datePublished, post.dateModified, post.inLanguage], [meta.date, meta.updated, lang], urlPath);
    assert.deepEqual([post.author, post.publisher], [{ '@id': `${ORIGIN}/#org` }, { '@id': `${ORIGIN}/#org` }], urlPath);
    const crumbs = graph.find((node) => node['@type'] === 'BreadcrumbList').itemListElement;
    assert.deepEqual(crumbs.map((item) => item.name), [lang === 'en' ? 'Home' : 'Inicio', 'Blog', meta.h1], urlPath);
    assert.equal(crumbs[1].item, blog, urlPath);
    assert.deepEqual(shownQuestions(html), faq.map((item) => item.q), urlPath);
    assert.ok(html.includes('<meta property="og:type" content="article">'), urlPath);
    assert.match(html, new RegExp(`<time datetime="${meta.updated}">${READABLE_DATES[meta.updated][lang]}</time>`), urlPath);
  }
});

test('guides load no booking scripts, form or preloader, and end with a link to the booking form', () => {
  for (const [, , urlPath] of versions({ ...BLOG_URLS, ...GUIDE_URLS })) {
    const html = page(urlPath);
    for (const script of ['booking', 'booking-core', 'prices', 'fleet', 'preloader', 'words', 'hero-video']) assert.ok(!html.includes(`assets/js/${script}.js`), `${urlPath}: ${script}.js`);
    assert.doesNotMatch(html, /<form\b/, urlPath);
    const end = html.split('class="cta"')[1].split('</section>')[0];
    const links = [...end.matchAll(/href="([^"]+)"/g)].map((match) => new URL(match[1], `${ORIGIN}${urlPath}`).href);
    const home = urlPath.startsWith('/es/') ? `${ORIGIN}/es/` : `${ORIGIN}/`;
    assert.deepEqual(links, [`${home}#booking`, `${home}#fleet`], urlPath);
  }
});

test('the price guide shows the six boats with the numbers of their tables', () => {
  for (const urlPath of GUIDE_URLS['guide-price']) {
    const html = page(urlPath);
    const rows = html.split('class="prose"')[1].match(/<tbody>[\s\S]*?<\/tbody>/)[0].match(/<tr>[\s\S]*?<\/tr>/g);
    assert.equal(rows.length, 6, urlPath);
    for (const [index, figures] of [['US$1,100', 'US$74', 'US$25', 'US$400'], ['US$1,000', 'US$67', 'US$45'], ['US$1,250', 'US$63', 'US$550'], ['US$1,300', 'US$87', 'US$700'], ['US$900', 'US$60'], ['US$950', 'US$64']].entries()) {
      for (const figure of figures) assert.ok(rows[index].includes(figure), `${urlPath}: row ${index + 1}, ${figure}`);
    }
    assert.ok(html.includes('US$595'), `${urlPath}: transfer table`);
  }
});

test('menu of every page: the fleet, how it works, questions, blog, book', () => {
  for (const [id, lang, urlPath] of allVersions()) {
    const menu = page(urlPath).split('<ul class="menu__list">')[1].split('</ul>')[0];
    const home = lang === 'en' ? '/' : '/es/';
    const hasForm = id === 'home' || id in BOAT_URLS || id in TOPIC_URLS;
    assert.deepEqual(linksIn(menu, urlPath), [`${home}#fleet`, `${home}#how`, `${home}#faq`, BLOG_URLS.blog[LANGS.indexOf(lang)], `${hasForm ? urlPath : home}#booking`], urlPath);
    assert.match(menu, />Blog<\/span>/, urlPath);
    assert.deepEqual([...menu.matchAll(/--i: (\d)/g)].map((match) => match[1]), ['0', '1', '2', '3', '4'], urlPath);
  }
});

test('footer of every page: six boats, seven plans, the latest guides and all guides', () => {
  for (const [, lang, urlPath] of allVersions()) {
    const columns = page(urlPath).split('<footer')[1].split(/<div class="footer-col[ "]/).slice(1).map((column) => linksIn(column.split('</div>')[0], urlPath));
    const inLang = (urls) => Object.values(urls).map((paths) => paths[LANGS.indexOf(lang)]);
    assert.equal(columns.length, 4, urlPath);
    assert.deepEqual(columns[0], inLang(BOAT_URLS), `${urlPath}: boats`);
    assert.deepEqual(columns[1], inLang(TOPIC_URLS), `${urlPath}: plan your day`);
    assert.deepEqual(columns[2], [...content.guides.slice(0, 4).map((guide) => guide.versions[lang]), ...inLang(BLOG_URLS)], `${urlPath}: guides`);
    assert.ok(columns[3].some((link) => link.startsWith('https://wa.me/')) && columns[3].some((link) => link.startsWith('mailto:')), `${urlPath}: contact`);
  }
});

test('footer of every page: the payment methods with their marks, the same ones the structured data lists', () => {
  for (const [, lang, urlPath] of allVersions()) {
    const html = page(urlPath);
    const footer = html.split('<footer')[1];
    const pay = footer.split('<div class="site-footer__pay"')[1].split('<div class="site-footer__bottom"')[0];
    assert.ok(pay.includes(lang === 'en' ? '>We accept</h2>' : '>Aceptamos pagos con</h2>'), urlPath);
    const badges = [...pay.matchAll(/<li class="pay-badge pay-badge--(\w+)"><svg [^>]*><use href="#icon-(\w+)"><\/use><\/svg>([^<]+)<\/li>/g)];
    assert.deepEqual(badges.map((badge) => badge[3]), SITE.paymentAccepted, urlPath);
    for (const [, brand, icon] of badges) {
      assert.equal(brand, icon, urlPath);
      assert.ok(html.includes(`<symbol id="icon-${icon}"`), `${urlPath}: ${icon} mark`);
    }
    assert.equal(footer.split('PayPal').length - 1, 1, `${urlPath}: named once`);
  }
});

test('home: every sheet links its boat page, and the departure block links the page of every place guests come from', () => {
  for (const [lang, urlPath] of [['en', '/'], ['es', '/es/']]) {
    const html = page(urlPath);
    for (const id of BOAT_IDS) {
      const sheet = html.match(new RegExp(`<dialog\\b[^>]*\\sid="boat-${id}"[\\s\\S]*?</dialog>`))[0];
      assert.deepEqual(linksIn(sheet, urlPath), [`${urlPath}#booking`, BOAT_URLS[`boat-${id}`][LANGS.indexOf(lang)]], `${urlPath}: ${id}`);
    }
    const departure = html.split('<div class="departure"')[1].split('</section>')[0];
    assert.deepEqual(linksIn(departure, urlPath).sort(), ['amber-cove', 'taino-bay', 'puerto-plata', 'sosua', 'cabarete'].map((id) => TOPIC_URLS[id][LANGS.indexOf(lang)]).sort(), urlPath);
  }
});

test('llms.txt: boats, plans and guides link every English page once, with the questions not repeated', () => {
  const text = fs.readFileSync(path.join(outDir, 'llms.txt'), 'utf8');
  for (const [id, lang, urlPath] of allVersions()) {
    if (id === 'home') continue;
    assert.equal(text.split(`(${ORIGIN}${urlPath})`).length - 1, 1, `${id} (${lang}) is linked once`);
  }
  const order = ['## Private boats', '## Round-trip transport to Sosúa beach', '## Plan your day', '## Guides', '## Booking and policies', '## Other languages'].map((title) => text.indexOf(`\n${title}\n`));
  assert.ok(order.every((at, index) => at > 0 && (index === 0 || at > order[index - 1])), `sections in order: ${order}`);
  const guides = text.split('## Guides')[1].split('\n## ')[0];
  for (const id of Object.keys(GUIDE_URLS)) {
    const { meta } = content.entries.get(`${id}:en`);
    assert.ok(guides.includes(`[${meta.h1}](${ORIGIN}${GUIDE_URLS[id][0]}): ${meta.description}`), id);
  }
  const questions = [...text.matchAll(/^### (.*)$/gm)].map((match) => match[1]);
  assert.equal(new Set(questions).size, questions.length, 'no question twice');
  // Away from its page, "How many people does the price cover?" would not say of which boat.
  for (const question of ["Fountaine Pajot 43' Catamaran: How many people does the price cover?", 'Private catamaran from Amber Cove: Which cruise lines dock at Amber Cove?', 'What if I cancel?']) {
    assert.ok(questions.includes(question), question);
  }
  assert.doesNotMatch(text, /\{\{|<[a-z]+[ >]/, 'no markers or HTML');
});

test('every internal link of every page reaches a page that exists, and every #fragment an element that exists', () => {
  for (const file of result.files.filter((name) => name.endsWith('.html'))) {
    const urlPath = file === '404.html' ? '/404.html' : `/${file.replace(/index\.html$/, '')}`;
    const html = fs.readFileSync(path.join(outDir, file), 'utf8');
    for (const [, raw] of html.matchAll(/\shref="([^"]*)"/g)) {
      const url = new URL(decodeHtml(raw), `${ORIGIN}${urlPath}`);
      if (url.origin !== ORIGIN) continue;
      const target = `${url.pathname.slice(1)}${url.pathname.endsWith('/') ? 'index.html' : ''}`;
      const inSite = result.files.includes(target);
      assert.ok(inSite || fs.existsSync(path.join(ROOT, target)), `${file}: ${raw} exists`);
      if (!url.hash || !inSite) continue;
      const page = target === file ? html : fs.readFileSync(path.join(outDir, target), 'utf8');
      assert.ok(page.includes(` id="${url.hash.slice(1)}"`), `${file}: ${raw} has its element`);
    }
  }
});

test('adding a pair of files is enough: the new guide reaches the index, the other guides, the footer, the sitemap and llms.txt', async () => {
  const root = copySources();
  for (const lang of LANGS) fs.writeFileSync(path.join(root, `src/blog/tides.${lang}.md`), newGuide(lang));
  const dir = makeTempDir();
  const built = await build({ root, outDir: dir });
  assert.deepEqual(built.errors, []);
  const html = page('/blog/tides-en/', dir);
  assert.ok(html.includes('A first paragraph about tides.'));
  assert.doesNotMatch(html, /id="faq"/, 'no questions, no empty section');
  assert.ok(!graphOf(html).some((node) => node['@type'] === 'FAQPage'));
  assert.equal((html.match(/class="related__link"/g) || []).length, 3, 'three other guides');
  assert.match(page('/es/blog/', dir).split('class="guide-card"')[1], /Tides in es/, 'the newest is first');
  assert.match(page('/', dir).split('<footer')[1], /href="blog\/tides-en\/">Tides in en</);
  assert.match(fs.readFileSync(path.join(dir, 'llms.txt'), 'utf8'), /\[Tides in en\]\(https:\/\/popcatamarantours\.com\/blog\/tides-en\/\): About tides\./);
  assert.match(page('/blog/catamaran-or-yacht/', dir).split('class="related"')[1], /Tides in en/);
  assert.match(fs.readFileSync(path.join(dir, 'sitemap.xml'), 'utf8'), /<loc>https:\/\/popcatamarantours\.com\/es\/blog\/tides-es\/<\/loc>\n    <lastmod>2027-01-06<\/lastmod>/);
});

test('a guide with a price typed by hand or a link to no page stops the build, which writes nothing', async () => {
  const root = copySources();
  fs.writeFileSync(path.join(root, 'src/blog/tides.en.md'), newGuide('en', 'Only US$50. See [this]({{page:guide-nope}}).'));
  fs.writeFileSync(path.join(root, 'src/blog/tides.es.md'), newGuide('es'));
  const dir = makeTempDir();
  const failed = await build({ root, outDir: dir });
  for (const word of ['US$50', 'page:guide-nope']) {
    assert.ok(failed.errors.some((error) => error.includes('src/blog/tides.en.md') && error.includes(word)), `${word}: ${failed.errors.join('\n')}`);
  }
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('a price changed in fleet.html reaches the boat page, its texts and its JSON-LD', async () => {
  const root = copySources();
  editSource(root, 'src/partials/fleet.html', (text) => text.replace('<s>US$1,200</s> US$1,100', '<s>US$1,200</s> US$1,140'));
  const dir = makeTempDir();
  assert.deepEqual((await build({ root, outDir: dir })).errors, []);
  for (const urlPath of BOAT_URLS['boat-fp43']) {
    const html = page(urlPath, dir);
    assert.ok(!html.split('<section class="contact booking"')[0].includes('US$1,100'), `${urlPath}: the old price is gone`);
    assert.match(html.split('</h1>')[1].split('</section>')[0], /US\$1,140/, `${urlPath}: first paragraph`);
    assert.ok(html.includes('US$76'), `${urlPath}: price per person`);
    assert.equal(graphOf(html).find((node) => node['@id'].endsWith('#trip')).offers.price, 1140, urlPath);
  }
});

test('og:image is the photo of the page, a 1200×630 JPG that exists', () => {
  for (const file of result.files.filter((name) => name.endsWith('.html') && name !== '404.html')) {
    const html = page(`/${file.replace(/index\.html$/, '')}`);
    const image = html.match(/<meta property="og:image" content="([^"]*)"/)[1];
    assert.ok(image.startsWith(`${ORIGIN}/assets/img/`), `${file}: ${image}`);
    const bytes = fs.readFileSync(path.join(ROOT, image.slice(ORIGIN.length + 1)));
    let at = 2;
    while (!(bytes[at] === 0xff && bytes[at + 1] >= 0xc0 && bytes[at + 1] <= 0xc2)) at += 2 + bytes.readUInt16BE(at + 2);
    assert.deepEqual([bytes.readUInt16BE(at + 7), bytes.readUInt16BE(at + 5)], [1200, 630], `${file}: ${image}`);
  }
  for (const [pageId, lang, urlPath] of versions(BOAT_URLS)) {
    const photo = path.basename(content.entries.get(`${pageId}:${lang}`).meta.image, '.webp');
    assert.ok(page(urlPath).includes(`content="${ORIGIN}/assets/img/og/${photo}.jpg"`), `${urlPath}: ${photo}`);
  }
});

test('without scripts a boat page shows its first photo, prices and answers', () => {
  for (const [, , urlPath] of versions(BOAT_URLS)) {
    const html = page(urlPath);
    const photos = [...html.matchAll(/<img data-photo="(\d+)"[^>]*>/g)];
    assert.ok(photos.length > 1 && photos.every(([tag, number]) => /\shidden/.test(tag) === (number !== '1')), `${urlPath}: only the first photo`);
    assert.ok(html.includes("'faq-ready': 'no-faq'"), `${urlPath}: safety net of the head`);
    assert.ok(html.includes('data-ready'), `${urlPath}: safety net of the form`);
    for (const script of ['translations', 'i18n', 'menu', 'reveal', 'fleet', 'faq', 'scroll-effects', 'prices', 'booking-core', 'whatsapp', 'formspree', 'booking', 'footer-year', 'analytics']) {
      assert.ok(html.includes(`assets/js/${script}.js?v=`), `${urlPath}: ${script}.js`);
    }
    for (const script of ['preloader', 'words', 'hero-video']) assert.ok(!html.includes(`assets/js/${script}.js`), `${urlPath}: no ${script}.js`);
  }
});

test('every photo of every page exists', () => {
  for (const file of result.files.filter((name) => name.endsWith('.html') && name !== '404.html')) {
    const html = fs.readFileSync(path.join(outDir, file), 'utf8');
    for (const [, src] of html.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)) {
      const target = path.posix.join(path.posix.dirname(file), src);
      assert.ok(target.startsWith('assets/img/'), `${file}: ${src} is local`);
      assert.ok(fs.existsSync(path.join(ROOT, target)), `${file}: ${src} exists`);
    }
  }
});

test('a page whose photo does not exist stops the build and names its file', async () => {
  const root = copySources();
  editSource(root, 'src/pages/boat-viking.es.md', (text) => text.replace(/^image: .*$/m, 'image: assets/img/no-existe.webp'));
  const failed = await build({ root, outDir: makeTempDir() });
  assert.ok(failed.errors.some((error) => error.includes('src/pages/boat-viking.es.md') && error.includes('no-existe.webp')), failed.errors.join('\n'));
  assert.deepEqual(failed.files, []);
});

test('a photo named with other capitals stops the build: it would work on Windows and break online', async () => {
  const root = copySources();
  editSource(root, 'src/pages/boat-viking.es.md', (text) => text.replace('image: assets/img/boat-viking.webp', 'image: assets/img/Boat-Viking.webp'));
  const failed = await build({ root, outDir: makeTempDir() });
  assert.ok(failed.errors.some((error) => error.includes('src/pages/boat-viking.es.md') && error.includes('Boat-Viking.webp')), failed.errors.join('\n') || 'no error');
});

test('a photo without its preview image falls back to the one of the site, with a warning', async () => {
  const root = copySources();
  fs.rmSync(path.join(root, 'assets/img/og/boat-viking.jpg'));
  const dir = makeTempDir();
  const built = await build({ root, outDir: dir });
  assert.deepEqual(built.errors, []);
  assert.ok(built.warnings.some((warning) => warning.includes('assets/img/og/boat-viking.jpg')), built.warnings.join('\n'));
  assert.ok(page('/boats/viking-48/', dir).includes(`<meta property="og:image" content="${ORIGIN}/assets/img/og-image.jpg">`));
});

test('a page of the config without its text files stops the build', async () => {
  const root = copySources();
  for (const lang of LANGS) fs.rmSync(path.join(root, `src/pages/boat-viking.${lang}.md`));
  const failed = await build({ root, outDir: makeTempDir() });
  assert.ok(failed.errors.some((error) => error.includes('src/pages/boat-viking.en.md')), failed.errors.join('\n'));
});

test('a marker nobody knows stops the build and names its file', async () => {
  const root = copySources();
  editSource(root, 'src/pages/boat-viking.en.md', (text) => `${text}\n\nMore: {{prize:viking}} and {{page:boat-titanic}}.\n`);
  const failed = await build({ root, outDir: makeTempDir() });
  assert.ok(failed.errors.some((error) => error.includes('src/pages/boat-viking.en.md') && error.includes('prize:viking') && error.includes('page:boat-titanic')), failed.errors.join('\n'));
});

test('every page but the blog index has at least 300 words of its own, and no two share 12 in a row', () => {
  for (const lang of LANGS) {
    const seen = new Map();
    for (const [key, entry] of content.entries) {
      if (!key.endsWith(`:${lang}`)) continue;
      const words = wordsOf(entry);
      if (key !== `blog:${lang}`) assert.ok(words.length >= 300, `${entry.file}: ${words.length} words`);
      for (let at = 0; at + 12 <= words.length; at += 1) {
        const run = words.slice(at, at + 12).join(' ');
        assert.ok(!seen.has(run) || seen.get(run) === entry.file, `${entry.file} and ${seen.get(run)} share: "${run}"`);
        seen.set(run, entry.file);
      }
    }
  }
});

test('the texts hold for every visitor and every boat (findings of the final review)', () => {
  const entry = (key) => content.entries.get(key);
  const answer = (key, question) => entry(key).faq.find((item) => question.test(item.q)).a;
  assert.match(answer('amber-cove:en', /Where do we meet/), /Sosúa beach/, 'without the transfer, the beach');
  assert.match(answer('amber-cove:es', /Dónde nos encontramos/), /playa de Sosúa/, 'sin traslado, la playa');
  const wrong = [
    [/paperwork are up to you|papeles corren por su cuenta/, 'who handles a wedding is not confirmed'],
    [/a partir de \{\{capacity|A partir de 45/, '"a partir de" includes the last person the price covers'],
    [/is wider and adds|es más ancho y suma|adds four cabins|suma cuatro camarotes/, 'says another boat lacks it'],
    [/(?:On the Viking|El Viking): (?:crew|tripulación)/, 'says the other yacht has no crew'],
    [/biggest catamaran|catamarán más grande/, 'two catamarans have no published length'],
    [/each one's page says which|la página de cada uno dice cuál|page of each boat has its full list|lista completa está en la página/, 'three boats only say "Food and drinks"'],
    [/hour by hour|order is up to you|orden lo pones tú/, 'promises more than there is'],
    [/La tarjeta del barco|en la hora del barco|Si tu barco se queda|programa del día del barco/, 'the cruise ship is "crucero", "barco" is ours']
  ];
  for (const { file, body, faq } of content.entries.values()) {
    const text = [body, ...faq.map((item) => item.a)].join('\n');
    for (const [pattern, why] of wrong) assert.doesNotMatch(text, pattern, `${file}: ${why}`);
  }
});

test('what the operator confirmed on 2026-12-19: snorkel at Sosúa beach, life jackets, fishing gear on the Viking, no menu', () => {
  const answerOf = (urlPath, question) => graphOf(page(urlPath)).find((node) => node['@type'] === 'FAQPage').mainEntity
    .find((item) => question.test(item.name))?.acceptedAnswer.text || '';
  const facts = [
    ['/', /Where do we snorkel/, /Sosúa beach/], ['/es/', /Dónde se hace snorkel/, /playa de Sosúa/],
    ['/catamaran-sosua/', /snorkel/, /Sosúa beach/], ['/es/catamaran-sosua/', /snorkel/, /playa de Sosúa/],
    ['/', /children/, /life jackets/], ['/es/', /niños/, /chalecos salvavidas/],
    ['/boats/viking-48/', /fish/, /gear is included/], ['/es/barcos/viking-48/', /pescar/, /equipo (?:de pesca )?está incluido/],
    ['/private-yacht-puerto-plata/', /fish/, /gear/], ['/es/yate-privado-puerto-plata/', /pescar/, /equipo/]
  ];
  for (const [urlPath, question, answer] of facts) assert.match(answerOf(urlPath, question), answer, `${urlPath}: ${question}`);
  for (const [, , urlPath] of allVersions()) {
    const text = page(urlPath).split(/<main[^>]*>/)[1].split('</main>')[0].replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(text, /\bmenus?\b|\bmen[úu]s?\b/i, `${urlPath}: there is no menu to ask for`);
  }
});

test('the price of a transfer that is quoted can be asked for on WhatsApp or by email, and is never part of the total', () => {
  const texts = [...allVersions().map(([, , urlPath]) => [urlPath, decodeHtml(page(urlPath).split(/<main[^>]*>/)[1].split('</main>')[0].replace(/<\/(?:p|li|h\d|td|th|div)>/g, '.\n').replace(/<[^>]+>/g, ''))]),
    ['llms.txt', fs.readFileSync(path.join(outDir, 'llms.txt'), 'utf8')]];
  for (const [where, text] of texts) {
    for (const sentence of text.split(/(?<=[.!?])\s+/)) {
      if (/WhatsApp/.test(sentence) && /\bquote|\bprice|precio|cotiz|work that one out|calculamos/i.test(sentence)) assert.match(sentence, /email|correo/i, `${where}: ${sentence.trim()}`);
    }
  }
  for (const [urlPath, question, separate] of [['/', 'Does the price include transport?', /separate/], ['/es/', '¿El transporte viene incluido?', /aparte/]]) {
    const { acceptedAnswer } = graphOf(page(urlPath)).find((node) => node['@type'] === 'FAQPage').mainEntity.find((item) => item.name === question);
    assert.match(acceptedAnswer.text, separate, urlPath);
    assert.match(acceptedAnswer.text, /email|correo/, urlPath);
  }
  const strings = fs.readFileSync(path.join(ROOT, 'assets/js/translations.js'), 'utf8').match(/'booking\.est\.transferQuote': '[^']*'/g);
  assert.match(strings[0], /Aparte.*WhatsApp o correo/);
  assert.match(strings[1], /Separate.*WhatsApp or email/);
});

test('the Ocean King IV shows only photos of that boat (the other one was the Ocean King III)', () => {
  for (const urlPath of [...BOAT_URLS['boat-ocean-king'], '/', '/es/']) {
    const gallery = page(urlPath).split('data-gallery="ocean-king"')[1].split('</figure>')[0];
    const photos = [...gallery.matchAll(/<img data-photo="(\d)" src="[./]*assets\/img\/([\w-]+)\.webp"/g)].map((match) => [match[1], match[2]]);
    assert.deepEqual(photos, [['1', 'boat-ocean-king'], ['2', 'boat-snorkel-1']], urlPath);
    assert.deepEqual([...gallery.matchAll(/data-photo-thumb="(\d)"/g)].map((match) => match[1]), ['1', '2'], urlPath);
  }
  assert.ok(!fs.existsSync(path.join(ROOT, 'assets/img/boat-ocean-king-2.webp')));
});

test('the texts claim nothing the operator has not confirmed', () => {
  const claims = [/(?:child|kid)(?:ren|s)? (?:do not |don't |also )?count|niños (?:no |también )?cuentan/i, /propina|\btipping\b|\btips? (?:are|is|to the|for your) /i, /gratuit/i, /dinghy|gomón|\blancha/i, /non-swimmer|can'?t swim|cannot swim|no (?:sabe|saben|nada|nadan)\b/i,
    /\b(?:the )?cheapest|más (?:barat|económic)/i, /guarantee|garantiza/i,
    /time to spare|in good time|con margen|con tiempo\b/i, /warm water|agua tibia/i, /dolphin|delfin|whale|ballena|turtle|tortuga/i];
  for (const entry of content.entries.values()) {
    const text = [entry.meta.title, entry.meta.description, entry.meta.h1, entry.body, ...entry.faq.flatMap((item) => [item.q, item.a])].join('\n');
    for (const claim of claims) assert.doesNotMatch(text, claim, `${entry.file}: ${claim}`);
  }
});
