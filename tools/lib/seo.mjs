/**
 * seo.mjs — SEO outputs of the build: <head> tags with hreflang alternates, sitemap.xml, the JSON-LD
 * <script> tag and llms.txt (a Markdown summary of the business for AI assistants).
 *
 * Page definitions (PageDef) come from tools/site.config.mjs:
 *   { id, kind, template, versions: { <lang>: '<url path>' }, textKey?, boat?, boats?, form?, related?, updated? }
 * Every version of a page lists all the others (and x-default → the default-language version), so the
 * hreflang annotations are always reciprocal.
 */
import { escapeAttr } from './translate.mjs';

/**
 * @typedef {{id: string, kind: 'home'|'legal'|'boat'|'topic'|'blog'|'guide', template: string, versions: Record<string, string>,
 *   textKey?: string, boat?: string, boats?: string[], form?: {boat?: string, origin?: string, port?: string}, related?: string[],
 *   date?: string, updated?: string}} PageDef
 */

/**
 * Absolute URL of a site path.
 * @param {string} origin - Site origin, e.g. "https://popcruiseexcursions.com".
 * @param {string} urlPath - Path that starts with "/", e.g. "/es/".
 * @returns {string} Absolute URL.
 */
export function absoluteUrl(origin, urlPath) {
  return origin.replace(/\/+$/, '') + urlPath;
}

/**
 * Path of the version used for x-default: the default language, or the first version listed.
 * @param {PageDef} page - Page definition.
 * @param {string} defaultLang - Default language code.
 * @returns {string} URL path.
 */
function defaultPath(page, defaultLang) {
  return page.versions[defaultLang] || Object.values(page.versions)[0];
}

/**
 * hreflang alternates of a page (every version plus x-default).
 * @param {string} origin - Site origin.
 * @param {PageDef} page - Page definition.
 * @param {string} defaultLang - Default language code.
 * @returns {Array<{hreflang: string, href: string}>} Alternates in version order, x-default last.
 */
function alternates(origin, page, defaultLang) {
  return Object.entries(page.versions)
    .map(([lang, urlPath]) => ({ hreflang: lang, href: absoluteUrl(origin, urlPath) }))
    .concat({ hreflang: 'x-default', href: absoluteUrl(origin, defaultPath(page, defaultLang)) });
}

/**
 * <head> tags for one language version of a page: canonical, hreflang alternates, og:url and
 * og:locale (+ og:locale:alternate for the other versions).
 * @param {{origin: string, page: PageDef, lang: string, locales: Record<string, string>, defaultLang: string}} input
 * @returns {string} Tags, one per line (indented for the template's <head>).
 */
export function seoHeadTags({ origin, page, lang, locales, defaultLang }) {
  const url = absoluteUrl(origin, page.versions[lang]);
  const lines = [`<link rel="canonical" href="${escapeAttr(url)}">`];
  for (const { hreflang, href } of alternates(origin, page, defaultLang)) {
    lines.push(`<link rel="alternate" hreflang="${hreflang}" href="${escapeAttr(href)}">`);
  }
  lines.push(`<meta property="og:url" content="${escapeAttr(url)}">`);
  lines.push(`<meta property="og:locale" content="${locales[lang]}">`);
  for (const other of Object.keys(page.versions)) {
    if (other !== lang) lines.push(`<meta property="og:locale:alternate" content="${locales[other]}">`);
  }
  return lines.join('\n  ');
}

/**
 * sitemap.xml with one <url> per page version, each listing all versions of its page and x-default.
 * <lastmod> only on the pages that say when they were last updated (the guides): of the others the build cannot know
 * when their content really changed.
 * @param {{origin: string, pages: PageDef[], defaultLang: string}} input
 * @returns {string} XML document.
 */
export function sitemapXml({ origin, pages, defaultLang }) {
  const urls = pages.flatMap((page) => {
    const links = alternates(origin, page, defaultLang)
      .map(({ hreflang, href }) => `    <xhtml:link rel="alternate" hreflang="${hreflang}" href="${escapeAttr(href)}"/>`)
      .join('\n');
    const lastmod = page.updated ? `    <lastmod>${page.updated}</lastmod>\n` : '';
    return Object.values(page.versions).map((urlPath) =>
      `  <url>\n    <loc>${escapeAttr(absoluteUrl(origin, urlPath))}</loc>\n${lastmod}${links}\n  </url>`);
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    ''
  ].join('\n');
}

/**
 * JSON-LD <script> tag. "<" is written as \u003c so no string inside can close the tag early.
 * @param {object} graph - JSON-LD object.
 * @returns {string} The script tag.
 */
export function jsonLdScript(graph) {
  return `<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>`;
}

/**
 * Markdown list of links.
 * @param {Array<{title: string, url: string, description?: string}>} links - Links to list.
 * @returns {string} One "- [title](url)" line per link, followed by ": description" when it has one.
 */
function linkList(links) {
  return links.map(({ title, url, description }) => `- [${title}](${url})${description ? `: ${description}` : ''}`).join('\n');
}

/**
 * A section of links, or nothing when there are none.
 * @param {string} heading - Section title.
 * @param {Array<{name: string, url: string, description: string}>} pages - Pages to list.
 * @returns {string[]} Lines.
 */
function pageSection(heading, pages) {
  return pages.length ? [`## ${heading}`, '', linkList(pages.map((page) => ({ ...page, title: page.name }))), ''] : [];
}

/**
 * llms.txt: a plain-English summary of the business for AI assistants (llmstxt.org format).
 * @param {{
 *   site: {name: string, origin: string, phoneDisplay: string, whatsappUrl: string, email: string,
 *     areaServed: Array<{name: string}>, paymentAccepted?: string[]},
 *   summary: string,
 *   boats: Array<{name: string, url: string, description: string, priceLines: string[]}>,
 *   transport: Array<{place: string, lines: string[]}>,
 *   topics?: Array<{name: string, url: string, description: string}>,
 *   guides?: Array<{name: string, url: string, description: string}>,
 *   policies?: Array<{title: string, url: string}>,
 *   languages: Array<{title: string, url: string}>,
 *   faq: Array<{q: string, a: string}>
 * }} input
 *   transport = the round trip to Sosúa beach, one line per group size of each place; topics = the pages about a cruise
 *   port, Sosúa, celebrations and yachts; guides = the blog index and its guides; policies = the legal pages (privacy
 *   policy, booking terms), listed before the booking questions.
 * @returns {string} Markdown document.
 */
export function llmsTxt({ site, summary, boats, transport, topics = [], guides = [], policies = [], languages, faq }) {
  const boatBlocks = boats.map((boat) => {
    const details = boat.priceLines.map((line) => `  - ${line}`).join('\n');
    return `- [${boat.name}](${boat.url}): ${boat.description}${details ? `\n${details}` : ''}`;
  });
  const questions = faq.map(({ q, a }) => `### ${q}\n\n${a}`);
  return [
    `# ${site.name}`,
    '',
    `> ${summary}`,
    '',
    `- Website: ${site.origin}/`,
    `- WhatsApp: ${site.phoneDisplay} (${site.whatsappUrl})`,
    `- Email: ${site.email}`,
    '- Departure: Sosúa beach, Puerto Plata, Dominican Republic',
    `- Guests come from: ${site.areaServed.map((area) => area.name).join(', ')}`,
    ...(site.paymentAccepted && site.paymentAccepted.length ? [`- Payment: ${site.paymentAccepted.join(', ')}`] : []),
    '',
    '## Private boats',
    '',
    'Prices in US dollars, for the whole boat (not per person), for 4 hours. Each person above a boat\'s capacity pays extra.',
    '',
    ...boatBlocks,
    '',
    '## Round-trip transport to Sosúa beach',
    '',
    'Optional, priced for the whole group. From the airport or any other area it is separate from the total and quoted on WhatsApp or by email.',
    '',
    ...transport.map(({ place, lines }) => `- ${place}:\n${lines.map((line) => `  - ${line}`).join('\n')}`),
    '',
    ...pageSection('Plan your day', topics),
    ...pageSection('Guides', guides),
    '## Booking and policies',
    '',
    ...(policies.length ? [linkList(policies), ''] : []),
    ...questions.flatMap((block) => [block, '']),
    '## Other languages',
    '',
    linkList(languages),
    ''
  ].join('\n');
}
