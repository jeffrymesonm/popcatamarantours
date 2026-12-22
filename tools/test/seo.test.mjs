/**
 * seo.test.mjs — Tests for the SEO outputs of the build (tools/lib/seo.mjs): head tags with hreflang,
 * sitemap.xml, the JSON-LD script tag and llms.txt. Run with: node --test "tools/test/*.test.mjs"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seoHeadTags, sitemapXml, jsonLdScript, llmsTxt } from '../lib/seo.mjs';

const ORIGIN = 'https://popcatamarantours.com';
const LOCALES = { en: 'en_US', es: 'es_ES', fr: 'fr_FR', it: 'it_IT' };
const HOME = { id: 'home', template: 'src/index.html', versions: { en: '/', es: '/es/', fr: '/fr/', it: '/it/' } };
const PORT = {
  id: 'amber-cove',
  template: 'src/amber-cove.html',
  port: 'amber-cove',
  versions: { en: '/amber-cove-excursions/', es: '/es/excursiones-amber-cove/' }
};
const SITE = {
  name: 'Puerto Plata Cruise Excursions',
  origin: ORIGIN,
  phone: '+1-829-627-7733',
  phoneDisplay: '+1 (829) 627-7733',
  email: 'popcatamarantours@gmail.com',
  whatsappUrl: 'https://wa.me/18296277733',
  logo: 'assets/img/logo.webp',
  image: 'assets/img/og-image.jpg',
  priceRange: 'US$12–US$1,300',
  sameAs: [],
  knowsLanguage: ['es', 'en'],
  areaServed: [{ name: 'Puerto Plata' }, { name: 'Amber Cove Cruise Port' }, { name: 'Taíno Bay Cruise Port' }]
};

test('seoHeadTags lists every version plus x-default', () => {
  const tags = seoHeadTags({ origin: ORIGIN, page: HOME, lang: 'es', locales: LOCALES, defaultLang: 'en' });
  assert.ok(tags.includes('<link rel="canonical" href="https://popcatamarantours.com/es/">'), tags);
  assert.ok(tags.includes('hreflang="en" href="https://popcatamarantours.com/"'), tags);
  assert.ok(tags.includes('hreflang="fr" href="https://popcatamarantours.com/fr/"'), tags);
  assert.ok(tags.includes('hreflang="x-default" href="https://popcatamarantours.com/"'), tags);
  assert.ok(tags.includes('property="og:url" content="https://popcatamarantours.com/es/"'), tags);
  assert.ok(tags.includes('property="og:locale" content="es_ES"'), tags);
  assert.ok(tags.includes('property="og:locale:alternate" content="it_IT"'), tags);
  assert.ok(!tags.includes('property="og:locale:alternate" content="es_ES"'), tags);
});

test('sitemapXml has one url per version with alternates', () => {
  const xml = sitemapXml({ origin: ORIGIN, pages: [HOME, PORT], defaultLang: 'en' });
  assert.equal((xml.match(/<loc>/g) || []).length, 6);
  const block = (xml.match(/<url>[\s\S]*?<\/url>/g) || [])
    .find((url) => url.includes('<loc>https://popcatamarantours.com/es/excursiones-amber-cove/</loc>'));
  assert.ok(block, xml);
  assert.ok(block.includes('hreflang="en" href="https://popcatamarantours.com/amber-cove-excursions/"'), block);
  assert.ok(block.includes('hreflang="es" href="https://popcatamarantours.com/es/excursiones-amber-cove/"'), block);
  assert.ok(block.includes('hreflang="x-default" href="https://popcatamarantours.com/amber-cove-excursions/"'), block);
});

test('sitemapXml dates the pages that say when they were last updated, and only those', () => {
  const guide = { id: 'guide-price', template: 'src/guide.html', updated: '2026-12-19', versions: { en: '/blog/price/', es: '/es/blog/precio/' } };
  const blocks = sitemapXml({ origin: ORIGIN, pages: [HOME, guide], defaultLang: 'en' }).match(/<url>[\s\S]*?<\/url>/g);
  for (const block of blocks) {
    assert.equal(block.includes('<lastmod>2026-12-19</lastmod>'), block.includes('/blog/'), block);
  }
  assert.match(blocks.find((block) => block.includes('/blog/')), /<\/loc>\n    <lastmod>/, 'right after <loc>, as the format asks');
});

test('jsonLdScript escapes "<"', () => {
  const script = jsonLdScript({ text: '</script><b>' });
  assert.ok(script.startsWith('<script type="application/ld+json">'), script);
  assert.equal(script.split('</script>').length - 1, 1, script);
  assert.deepEqual(JSON.parse(script.replace(/^<script[^>]*>/, '').replace(/<\/script>$/, '')), { text: '</script><b>' });
});

test('llmsTxt lists the business, the boats with their prices, the transport and the pages', () => {
  const text = llmsTxt({
    site: { ...SITE, name: 'Pop Catamaran Tours' },
    summary: 'Private catamaran and yacht charters from Sosúa beach.',
    boats: [{
      name: 'Libreterre · Privilege 52\'',
      url: 'https://popcatamarantours.com/#boat-libreterre-card',
      description: 'A 52-foot sailing catamaran with a jacuzzi.',
      priceLines: ['US$1,250 for the whole boat (up to 20 people), +US$25 per extra person; US$550 deposit to book']
    }],
    transport: [{ place: 'From the port', lines: ['1 to 8 people: US$160 for the group'] }],
    languages: [{ title: 'Español', url: 'https://popcatamarantours.com/es/' }],
    faq: [{ q: 'Is the price per person or for the boat?', a: 'For the whole boat.' }]
  });
  assert.ok(text.startsWith('# Pop Catamaran Tours'), text);
  assert.ok(text.includes('+1 (829) 627-7733'), text);
  assert.ok(text.includes('## Private boats'), text);
  assert.ok(text.includes('[Libreterre · Privilege 52\'](https://popcatamarantours.com/#boat-libreterre-card)'), text);
  assert.ok(text.includes('  - US$1,250 for the whole boat (up to 20 people), +US$25 per extra person; US$550 deposit to book'), text);
  assert.ok(text.includes('## Round-trip transport to Sosúa beach'), text);
  assert.ok(text.includes('- From the port:\n  - 1 to 8 people: US$160 for the group'), text);
  assert.ok(!text.includes('## Cruise ports'), text);
  assert.ok(!text.includes('## Tours'), text);
  assert.ok(text.includes('https://popcatamarantours.com/es/'), text);
  assert.ok(text.includes('### Is the price per person or for the boat?'), text);
});

test('llmsTxt lists the plans and the guides, each with its description, between the transport and the questions', () => {
  const text = llmsTxt({
    site: SITE, summary: 'S', boats: [], transport: [{ place: 'From the port', lines: ['1 to 8 people: US$160 for the group'] }],
    topics: [{ name: 'Sosúa', url: `${ORIGIN}/catamaran-sosua/`, description: 'From Sosúa.' }],
    guides: [{ name: 'Prices', url: `${ORIGIN}/blog/price/`, description: 'What it costs.' }], languages: [], faq: []
  });
  assert.ok(text.includes(`## Plan your day\n\n- [Sosúa](${ORIGIN}/catamaran-sosua/): From Sosúa.\n`), text);
  assert.ok(text.includes(`## Guides\n\n- [Prices](${ORIGIN}/blog/price/): What it costs.\n`), text);
  assert.ok(text.indexOf('US$160') < text.indexOf('## Plan your day') && text.indexOf('## Guides') < text.indexOf('## Booking and policies'), text);
});

test('llmsTxt lists the legal pages before the booking questions', () => {
  const text = llmsTxt({
    site: SITE,
    summary: 'Private boats.',
    boats: [],
    transport: [],
    policies: [{ title: 'Booking terms', url: 'https://popcatamarantours.com/booking-terms/' }],
    languages: [],
    faq: [{ q: 'How do I pay?', a: 'A deposit, then the rest in person.' }]
  });
  const link = text.indexOf('- [Booking terms](https://popcatamarantours.com/booking-terms/)');
  assert.ok(link > text.indexOf('## Booking and policies'), text);
  assert.ok(link < text.indexOf('### How do I pay?'), text);
});
