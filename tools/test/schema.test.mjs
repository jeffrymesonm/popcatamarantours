/**
 * schema.test.mjs — Tests for the JSON-LD graph of each page (tools/lib/schema.mjs).
 * Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildGraph } from '../lib/schema.mjs';

const ORIGIN = 'https://popcatamarantours.com';
const SITE = {
  name: 'Pop Catamaran Tours',
  origin: ORIGIN,
  phone: '+1-829-627-7733',
  phoneDisplay: '+1 (829) 627-7733',
  email: 'popcatamarantours@gmail.com',
  whatsappUrl: 'https://wa.me/18296277733',
  logo: 'assets/img/favicon-192.png',
  image: 'assets/img/og-image.jpg',
  priceRange: 'US$900–US$1,300',
  sameAs: [],
  paymentAccepted: ['PayPal', 'Zelle', 'Cash App'],
  knowsLanguage: ['es', 'en'],
  areaServed: [{ name: 'Sosúa', sameAs: 'https://en.wikipedia.org/wiki/Sos%C3%BAa' }, { name: 'Playa Dorada' }],
  parent: { name: 'Puerto Plata Cruise Excursions', url: 'https://popcruiseexcursions.com/' },
  languages: ['en', 'es']
};
const BOATS = [
  { id: 'fp43', name: "Fountaine Pajot 43'", image: 'assets/img/boat-fp43.webp', url: `${ORIGIN}/boats/fountaine-pajot-43/`, price: 1100, capacity: 15 },
  { id: 'libreterre', name: "Libreterre · Privilege 52'", image: 'assets/img/boat-libreterre.webp', url: `${ORIGIN}/boats/libreterre-52/`, price: 1250, capacity: 20 }
];
const FLEET = { name: 'Private catamarans and yachts', description: 'The whole boat for your group, 4 hours.' };
const DEPARTURE = { name: 'Sosúa beach', latitude: 19.7583, longitude: -70.517 };
const FAQ = [{ q: 'Is the price per person?', a: 'For the whole boat.' }];

/**
 * Finds the graph nodes of one @type.
 * @param {object} graph - Result of buildGraph.
 * @param {string} type - Schema.org type.
 * @returns {object[]} Matching nodes.
 */
function nodes(graph, type) {
  return graph['@graph'].filter((node) => node['@type'] === type);
}

/**
 * Graph of a home page version.
 * @param {string} lang - "en" or "es".
 * @returns {object} The graph.
 */
function homeGraph(lang = 'en') {
  const url = lang === 'en' ? `${ORIGIN}/` : `${ORIGIN}/es/`;
  return buildGraph({
    origin: ORIGIN, site: SITE, lang, url, homeUrl: url, kind: 'home', title: 'Title', description: 'Description',
    audience: 'Tourists', departure: DEPARTURE, fleet: FLEET, boats: BOATS, faq: FAQ
  });
}

test('home graph: TravelAgency with its parent, one trip with an offer per boat', () => {
  const graph = homeGraph();
  const [agency] = nodes(graph, 'TravelAgency');
  assert.equal(agency.name, 'Pop Catamaran Tours');
  assert.equal(agency['@id'], `${ORIGIN}/#org`);
  assert.deepEqual(agency.parentOrganization, {
    '@type': 'Organization', name: 'Puerto Plata Cruise Excursions', url: 'https://popcruiseexcursions.com/'
  });
  assert.equal(agency.paymentAccepted, 'PayPal, Zelle, Cash App');
  assert.deepEqual(agency.areaServed, [
    { '@type': 'Place', name: 'Sosúa', sameAs: 'https://en.wikipedia.org/wiki/Sos%C3%BAa' }, { '@type': 'Place', name: 'Playa Dorada' }
  ]);
  assert.equal(agency.address, undefined, 'the owner does not publish the address of the business');
  const [trip] = nodes(graph, 'TouristTrip');
  assert.deepEqual(trip.itinerary, {
    '@type': 'Place', name: 'Sosúa beach', geo: { '@type': 'GeoCoordinates', latitude: 19.7583, longitude: -70.517 }
  });
  assert.equal(trip['@id'], `${ORIGIN}/#fleet`);
  assert.equal(trip.name, FLEET.name);
  assert.equal(trip.touristType, 'Tourists');
  assert.deepEqual(trip.provider, { '@id': `${ORIGIN}/#org` });
  assert.deepEqual(trip.offers.map((offer) => offer.price), [1100, 1250]);
  assert.deepEqual(trip.offers.map((offer) => offer.eligibleQuantity.maxValue), [15, 20]);
  assert.equal(trip.offers[1].url, `${ORIGIN}/boats/libreterre-52/`, 'each offer links its boat page');
  assert.equal(trip.offers[1].priceCurrency, 'USD');
  assert.equal(trip.offers[1].name, "Libreterre · Privilege 52'");
});

test('home graph: the page, the site and the FAQ', () => {
  const graph = homeGraph('es');
  const [page] = nodes(graph, 'WebPage');
  assert.equal(page.inLanguage, 'es');
  assert.equal(page['@id'], `${ORIGIN}/es/#webpage`);
  assert.deepEqual(nodes(graph, 'WebSite')[0].inLanguage, ['en', 'es']);
  assert.equal(nodes(graph, 'FAQPage')[0].mainEntity[0].name, 'Is the price per person?');
  assert.equal(nodes(graph, 'TouristTrip')[0]['@id'], `${ORIGIN}/es/#fleet`);
});

test('no FAQPage when the page has no questions', () => {
  const graph = buildGraph({
    origin: ORIGIN, site: SITE, lang: 'en', url: `${ORIGIN}/`, homeUrl: `${ORIGIN}/`, kind: 'home', title: 'T',
    description: 'D', audience: 'Tourists', departure: DEPARTURE, fleet: FLEET, boats: BOATS, faq: []
  });
  assert.equal(nodes(graph, 'FAQPage').length, 0);
});

test('legal graph: the business, the site, the page and its breadcrumbs only', () => {
  const url = `${ORIGIN}/privacy/`;
  const graph = buildGraph({
    origin: ORIGIN, site: SITE, lang: 'en', url, homeUrl: `${ORIGIN}/`, kind: 'legal', title: 'Privacy',
    description: 'D', audience: 'Tourists', faq: [], trail: [{ name: 'Home', url: `${ORIGIN}/` }, { name: 'Privacy policy', url }]
  });
  assert.deepEqual(graph['@graph'].map((node) => node['@type']), ['TravelAgency', 'WebSite', 'WebPage', 'BreadcrumbList']);
  const [crumbs] = nodes(graph, 'BreadcrumbList');
  assert.deepEqual(crumbs.itemListElement.map((item) => item.name), ['Home', 'Privacy policy']);
});

test('boat graph: one trip on the page itself, with the offer of that boat and three levels of breadcrumbs', () => {
  const url = `${ORIGIN}/boats/libreterre-52/`;
  const graph = buildGraph({
    origin: ORIGIN, site: SITE, lang: 'en', url, homeUrl: `${ORIGIN}/`, kind: 'boat', title: 'Libreterre', description: 'D',
    audience: 'Tourists', departure: DEPARTURE, boat: BOATS[1], faq: FAQ,
    trail: [{ name: 'Home', url: `${ORIGIN}/` }, { name: 'Boats', url: `${ORIGIN}/#fleet` }, { name: BOATS[1].name, url }]
  });
  assert.deepEqual(graph['@graph'].map((node) => node['@type']), ['TravelAgency', 'WebSite', 'WebPage', ['TouristTrip', 'Product'], 'BreadcrumbList', 'FAQPage']);
  const trip = graph['@graph'].find((node) => node['@id'] === `${url}#trip`);
  assert.equal(trip.itinerary.name, 'Sosúa beach');
  assert.equal(trip['@id'], `${url}#trip`);
  assert.equal(trip.name, "Libreterre · Privilege 52'");
  assert.equal(trip.description, 'D');
  assert.deepEqual(trip.image, [`${ORIGIN}/assets/img/boat-libreterre.webp`]);
  assert.deepEqual(trip.offers, {
    '@type': 'Offer', name: "Libreterre · Privilege 52'", price: 1250, priceCurrency: 'USD', availability: 'https://schema.org/InStock', url,
    eligibleQuantity: { '@type': 'QuantitativeValue', maxValue: 20, unitText: 'people' }
  });
  const [page] = nodes(graph, 'WebPage');
  assert.deepEqual(page.about, { '@id': `${url}#trip` });
  assert.deepEqual(page.mainEntity, { '@id': `${url}#trip` });
  assert.deepEqual(page.breadcrumb, { '@id': `${url}#breadcrumb` });
  const [crumbs] = nodes(graph, 'BreadcrumbList');
  assert.deepEqual(crumbs.itemListElement.map((item) => [item.position, item.name, item.item]),
    [[1, 'Home', `${ORIGIN}/`], [2, 'Boats', `${ORIGIN}/#fleet`], [3, "Libreterre · Privilege 52'", url]]);
});

test('topic graph: the page, the list of the boats it shows with their addresses, breadcrumbs and questions', () => {
  const url = `${ORIGIN}/catamaran-sosua/`;
  const graph = buildGraph({
    origin: ORIGIN, site: SITE, lang: 'en', url, homeUrl: `${ORIGIN}/`, kind: 'topic', title: 'Sosúa', description: 'D',
    audience: 'Tourists', boats: BOATS, faq: FAQ, trail: [{ name: 'Home', url: `${ORIGIN}/` }, { name: 'Sosúa', url }]
  });
  assert.deepEqual(graph['@graph'].map((node) => node['@type']), ['TravelAgency', 'WebSite', 'WebPage', 'ItemList', 'BreadcrumbList', 'FAQPage']);
  const [list] = nodes(graph, 'ItemList');
  assert.equal(list['@id'], `${url}#boats`);
  assert.equal(list.numberOfItems, 2);
  assert.deepEqual(list.itemListElement[1], { '@type': 'ListItem', position: 2, name: "Libreterre · Privilege 52'", url: `${ORIGIN}/boats/libreterre-52/` });
  const [page] = nodes(graph, 'WebPage');
  assert.deepEqual(page.mainEntity, { '@id': `${url}#boats` });
  assert.deepEqual(page.about, { '@id': `${ORIGIN}/#org` });
});

test('guide graph: the article, dated and signed by the business; blog graph: the list of guides', () => {
  const blogUrl = `${ORIGIN}/blog/`;
  const url = `${blogUrl}price/`;
  const article = { headline: 'What a boat costs', image: 'assets/img/boat-fp43.webp', date: '2026-12-19', updated: '2027-01-02', blogUrl };
  const common = { origin: ORIGIN, site: SITE, lang: 'en', homeUrl: `${ORIGIN}/`, title: 'T', description: 'D', audience: 'Tourists', faq: [] };
  const guide = buildGraph({ ...common, kind: 'guide', url, article, trail: [{ name: 'Home', url: `${ORIGIN}/` }, { name: 'Blog', url: blogUrl }, { name: 'What a boat costs', url }] });
  assert.deepEqual(nodes(guide, 'BlogPosting')[0], {
    '@type': 'BlogPosting', '@id': `${url}#article`, headline: 'What a boat costs', description: 'D', url,
    image: `${ORIGIN}/assets/img/boat-fp43.webp`, datePublished: '2026-12-19', dateModified: '2027-01-02', inLanguage: 'en',
    author: { '@id': `${ORIGIN}/#org` }, publisher: { '@id': `${ORIGIN}/#org` }, isPartOf: { '@id': `${blogUrl}#blog` }
  });
  assert.deepEqual(nodes(guide, 'WebPage')[0].mainEntity, { '@id': `${url}#article` });
  const guides = [{ headline: 'What a boat costs', url, date: '2026-12-19', updated: '2027-01-02' }];
  const blog = buildGraph({ ...common, kind: 'blog', url: blogUrl, guides, trail: [{ name: 'Home', url: `${ORIGIN}/` }, { name: 'Blog', url: blogUrl }] });
  const [list] = nodes(blog, 'Blog');
  assert.equal(list['@id'], `${blogUrl}#blog`);
  assert.deepEqual(list.blogPost, [{ '@type': 'BlogPosting', headline: 'What a boat costs', url, datePublished: '2026-12-19', dateModified: '2027-01-02' }]);
});

test('never ratings or reviews', () => {
  const text = JSON.stringify(homeGraph());
  assert.ok(!/aggregateRating|review/i.test(text), text);
});
