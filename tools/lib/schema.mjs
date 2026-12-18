/**
 * schema.mjs — JSON-LD (schema.org) graph for each page version, built from the same data the page shows: the
 * business (with the operator that runs the boats as its parent), the site, the page, the fleet as one private
 * charter trip with one offer per boat, and the FAQ; on a legal page (privacy policy, booking terms), only the
 * business, the site, the page and its breadcrumbs.
 * Never emits ratings or reviews: the business has no published reviews yet.
 *
 * @id rule: an id that repeats on several pages always carries the same content. The business and the site read
 * the same in every language, so they share one id; the trip is described in the page language, so its id is the
 * fleet section of the home page of that language ("https://…/#fleet" in English, "https://…/es/#fleet" in Spanish).
 */

/**
 * @typedef {{name: string, origin: string, phone: string, email: string, whatsappUrl: string, logo: string,
 *   image: string, priceRange: string, sameAs: string[], knowsLanguage: string[], areaServed: string[],
 *   paymentAccepted?: string[], parent?: {name: string, url: string}, languages: string[]}} SiteInfo
 *   knowsLanguage = languages the team speaks; languages = languages the website is published in.
 * @typedef {{id: string, name: string, image: string, price: number, capacity: number}} BoatData
 *   One boat in the page language: price = the whole boat for up to `capacity` people (USD).
 * @typedef {{name: string, description: string}} FleetData - The fleet section's title and the page summary.
 * @typedef {{homeName: string, pageName: string}} LegalPageData - The names a legal page's breadcrumbs show.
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
 * The fleet as one private charter trip, with one offer per boat.
 * @param {string} origin - Site origin.
 * @param {string} homeUrl - Home page URL in the page language (base of the trip's @id and of each boat's URL).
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
    offers: boats.map((boat) => ({
      '@type': 'Offer',
      name: boat.name,
      price: boat.price,
      priceCurrency: 'USD',
      url: `${homeUrl}#boat-${boat.id}-card`,
      eligibleQuantity: { '@type': 'QuantitativeValue', maxValue: boat.capacity, unitText: 'people' }
    }))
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
 * Two-step breadcrumbs: the home page, then this page.
 * @param {string} url - Page URL.
 * @param {string} homeName - Name of the home page in the page language.
 * @param {string} homeUrl - Home page URL in the page language.
 * @param {string} pageName - Name of this page (its H1).
 * @returns {object} BreadcrumbList node.
 */
function breadcrumbNode(url, homeName, homeUrl, pageName) {
  return {
    '@type': 'BreadcrumbList',
    '@id': `${url}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: homeName, item: homeUrl },
      { '@type': 'ListItem', position: 2, name: pageName, item: url }
    ]
  };
}

/**
 * JSON-LD graph for one page version.
 * Home: the fleet trip and the FAQ. Legal: only breadcrumbs (the page is about the business).
 * @param {{origin: string, site: SiteInfo, lang: string, url: string, homeUrl: string,
 *   pageType: 'home'|'legal', title: string, description: string, audience: string, fleet: FleetData,
 *   boats: BoatData[], faq: Array<{q: string, a: string}>, legalPage?: LegalPageData}} input
 *   homeUrl = home page URL in the page language (breadcrumbs and the trip's id).
 * @returns {{'@context': string, '@graph': object[]}} The graph.
 */
export function buildGraph({
  origin, site, lang, url, homeUrl, pageType, title, description, audience, fleet, boats, faq, legalPage
}) {
  const isLegal = pageType === 'legal' && legalPage;
  const page = {
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: title,
    description,
    inLanguage: lang,
    isPartOf: { '@id': `${origin}/#website` },
    about: { '@id': isLegal ? `${origin}/#org` : `${homeUrl}#fleet` }
  };
  let pageNodes;
  if (isLegal) {
    page.breadcrumb = { '@id': `${url}#breadcrumb` };
    pageNodes = [breadcrumbNode(url, legalPage.homeName, homeUrl, legalPage.pageName)];
  } else {
    page.mainEntity = { '@id': `${homeUrl}#fleet` };
    pageNodes = [fleetNode(origin, homeUrl, fleet, boats, audience)];
  }
  const graph = [
    businessNode(origin, site),
    { '@type': 'WebSite', '@id': `${origin}/#website`, url: `${origin}/`, name: site.name, inLanguage: site.languages, publisher: { '@id': `${origin}/#org` } },
    page,
    ...pageNodes
  ];
  if (faq.length) graph.push(faqNode(url, faq));
  return { '@context': 'https://schema.org', '@graph': graph };
}
