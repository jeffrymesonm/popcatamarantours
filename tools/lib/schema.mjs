/**
 * schema.mjs — JSON-LD (schema.org) graph for each page version, built from the same data the page shows: the
 * business (with the operator that runs the boats as its parent), the site, the page, the fleet as one private
 * charter trip with one offer per boat, and the FAQ. Every other page carries its breadcrumbs, and besides: a boat's
 * page, the trip on that boat with its offer; a topic (a cruise port, Sosúa, celebrations, yachts), the list of the
 * boats it shows; a legal page (privacy policy, booking terms), nothing more.
 * Never emits ratings or reviews: the business has no published reviews yet.
 *
 * @id rule: an id that repeats on several pages always carries the same content. The business and the site read
 * the same in every language, so they share one id; the trip is described in the page language, so its id is the
 * fleet section of the home page of that language ("https://…/#fleet" in English, "https://…/es/#fleet" in Spanish);
 * the trip on one boat is "#trip" on that boat's page.
 */

/**
 * @typedef {{name: string, origin: string, phone: string, email: string, whatsappUrl: string, logo: string,
 *   image: string, priceRange: string, sameAs: string[], knowsLanguage: string[], areaServed: string[],
 *   paymentAccepted?: string[], parent?: {name: string, url: string}, languages: string[]}} SiteInfo
 *   knowsLanguage = languages the team speaks; languages = languages the website is published in.
 * @typedef {{id: string, name: string, image: string, url: string, price: number, capacity: number}} BoatData
 *   One boat in the page language: url = its page (absolute); price = the whole boat for up to `capacity` people (USD).
 * @typedef {{name: string, description: string}} FleetData - The fleet section's title and the page summary.
 * @typedef {{name: string, url: string}} Crumb - One step of the breadcrumbs: its name and absolute URL.
 */

/**
 * Turns a site-relative asset path into an absolute URL (absolute URLs pass through).
 * @param {string} origin - Site origin.
 * @param {string} path - "assets/img/x.webp" or an absolute URL.
 * @returns {string} Absolute URL.
 */
function toAbsolute(origin, path) {
  return /^https?:\/\//.test(path) ? path : `${origin.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
}

/**
 * The business node, the same on every page.
 * @param {string} origin - Site origin.
 * @param {SiteInfo} site - Business data.
 * @returns {object} TravelAgency node.
 */
function businessNode(origin, site) {
  const node = {
    '@type': 'TravelAgency',
    '@id': `${origin}/#org`,
    name: site.name,
    url: `${origin}/`,
    logo: toAbsolute(origin, site.logo),
    image: toAbsolute(origin, site.image),
    telephone: site.phone,
    email: site.email,
    priceRange: site.priceRange,
    address: {
      '@type': 'PostalAddress',
      // The boats leave from Sosúa beach, in the province of Puerto Plata.
      addressLocality: 'Sosúa',
      addressRegion: 'Puerto Plata',
      addressCountry: 'DO'
    },
    areaServed: site.areaServed.map((name) => ({ '@type': 'Place', name })),
    knowsLanguage: site.knowsLanguage,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'reservations',
      telephone: site.phone,
      url: site.whatsappUrl,
      availableLanguage: site.knowsLanguage
    }
  };
  if (site.sameAs.length) node.sameAs = site.sameAs;
  if (site.paymentAccepted && site.paymentAccepted.length) node.paymentAccepted = site.paymentAccepted.join(', ');
  if (site.parent) node.parentOrganization = { '@type': 'Organization', name: site.parent.name, url: site.parent.url };
  return node;
}

/**
 * The offer of one boat.
 * @param {BoatData} boat - The boat.
 * @returns {object} Offer node.
 */
function offerNode(boat) {
  return {
    '@type': 'Offer',
    name: boat.name,
    price: boat.price,
    priceCurrency: 'USD',
    url: boat.url,
    eligibleQuantity: { '@type': 'QuantitativeValue', maxValue: boat.capacity, unitText: 'people' }
  };
}

/**
 * The fleet as one private charter trip, with one offer per boat.
 * @param {string} origin - Site origin.
 * @param {string} homeUrl - Home page URL in the page language (base of the trip's @id).
 * @param {FleetData} fleet - The fleet section's title and lead in the page language.
 * @param {BoatData[]} boats - The boats in page order, in the page language.
 * @param {string} audience - Who the trip is for, in the page language.
 * @returns {object} TouristTrip node.
 */
function fleetNode(origin, homeUrl, fleet, boats, audience) {
  return {
    '@type': 'TouristTrip',
    '@id': `${homeUrl}#fleet`,
    name: fleet.name,
    description: fleet.description,
    url: `${homeUrl}#fleet`,
    image: boats.map((boat) => toAbsolute(origin, boat.image)),
    touristType: audience,
    provider: { '@id': `${origin}/#org` },
    offers: boats.map(offerNode)
  };
}

/**
 * The private trip on one boat, on that boat's page.
 * @param {string} origin - Site origin.
 * @param {string} url - Page URL.
 * @param {BoatData} boat - The boat, in the page language.
 * @param {string} description - The page's description.
 * @param {string} audience - Who the trip is for, in the page language.
 * @returns {object} TouristTrip node.
 */
function boatNode(origin, url, boat, description, audience) {
  return {
    '@type': 'TouristTrip',
    '@id': `${url}#trip`,
    name: boat.name,
    description,
    url,
    image: [toAbsolute(origin, boat.image)],
    touristType: audience,
    provider: { '@id': `${origin}/#org` },
    offers: offerNode(boat)
  };
}

/**
 * The boats a page shows, as a list of links to their pages.
 * @param {string} url - Page URL.
 * @param {BoatData[]} boats - The boats, in page order.
 * @returns {object} ItemList node.
 */
function boatListNode(url, boats) {
  return {
    '@type': 'ItemList',
    '@id': `${url}#boats`,
    numberOfItems: boats.length,
    itemListElement: boats.map((boat, index) => ({ '@type': 'ListItem', position: index + 1, name: boat.name, url: boat.url }))
  };
}

/**
 * The page's questions and answers.
 * @param {string} url - Page URL.
 * @param {Array<{q: string, a: string}>} faq - Questions in the page language.
 * @returns {object} FAQPage node.
 */
function faqNode(url, faq) {
  return {
    '@type': 'FAQPage',
    '@id': `${url}#faq`,
    mainEntity: faq.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a }
    }))
  };
}

/**
 * Breadcrumbs, from the home page to this page (the same steps the page shows).
 * @param {string} url - Page URL.
 * @param {Crumb[]} trail - The steps.
 * @returns {object} BreadcrumbList node.
 */
function breadcrumbNode(url, trail) {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: trail.map((crumb, index) => ({ '@type': 'ListItem', position: index + 1, name: crumb.name, item: crumb.url }))
  };
}

/**
 * JSON-LD graph for one page version.
 * @param {{origin: string, site: SiteInfo, lang: string, url: string, homeUrl: string, kind: 'home'|'legal'|'boat'|'topic',
 *   title: string, description: string, audience: string, faq: Array<{q: string, a: string}>, trail?: Crumb[],
 *   fleet?: FleetData, boats?: BoatData[], boat?: BoatData}} input
 *   homeUrl = home page URL in the page language; trail = breadcrumbs of every page but the home page;
 *   fleet = home page; boats = the boats the home page or a topic shows; boat = a boat's page.
 * @returns {{'@context': string, '@graph': object[]}} The graph.
 */
export function buildGraph({
  origin, site, lang, url, homeUrl, kind, title, description, audience, faq, trail = [], fleet, boats, boat
}) {
  const page = {
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: title,
    description,
    inLanguage: lang,
    isPartOf: { '@id': `${origin}/#website` }
  };
  // What the page is about: the fleet, one boat, or (every other page) the business.
  const trip = { home: `${homeUrl}#fleet`, boat: `${url}#trip` }[kind];
  const subject = kind === 'topic' ? `${url}#boats` : trip;
  page.about = { '@id': trip || `${origin}/#org` };
  if (trail.length) page.breadcrumb = { '@id': `${url}#breadcrumb` };
  if (subject) page.mainEntity = { '@id': subject };
  const graph = [
    businessNode(origin, site),
    { '@type': 'WebSite', '@id': `${origin}/#website`, url: `${origin}/`, name: site.name, inLanguage: site.languages, publisher: { '@id': `${origin}/#org` } },
    page
  ];
  if (kind === 'home') graph.push(fleetNode(origin, homeUrl, fleet, boats, audience));
  if (kind === 'boat') graph.push(boatNode(origin, url, boat, description, audience));
  if (kind === 'topic') graph.push(boatListNode(url, boats));
  if (trail.length) graph.push(breadcrumbNode(url, trail));
  if (faq.length) graph.push(faqNode(url, faq));
  return { '@context': 'https://schema.org', '@graph': graph };
}
