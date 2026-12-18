/**
 * site.config.mjs — What the static build (tools/build.mjs) generates.
 *
 * - SITE: business data used by the structured data (JSON-LD) and llms.txt.
 * - PAGES: every page, its Spanish template in src/ and the URL path of each language version.
 *   The default language (English) is the x-default version; "/" is English.
 *   legal + textKey = a legal page (privacy policy, booking terms; H1 <textKey>.h1): its JSON-LD is the business,
 *   the page and its breadcrumbs only, and llms.txt links its English version under "Booking and policies".
 *   Templates link any page with {{page-url:<id>}}.
 * - BOATS: the six boats in page order, as the JSON-LD and llms.txt list them (names come from the rendered page,
 *   prices from the price tables of src/partials/fleet.html, capacities from their flat rows).
 * Texts never live here: Spanish is in src/, English in the dictionaries.
 */

/** Business data (priceRange is computed by the build from the price tables). */
export const SITE = {
  name: 'Pop Catamaran Tours',
  origin: 'https://popcatamarantours.com',
  phone: '+1-829-627-7733',
  phoneDisplay: '+1 (829) 627-7733',
  email: 'popcruiseexcursions@gmail.com',
  whatsappUrl: 'https://wa.me/18296277733',
  logo: 'assets/img/favicon-192.png',
  image: 'assets/img/og-image.jpg',
  /** Social and listing profiles once they exist. */
  sameAs: [],
  /** Payment methods shown in the footer (schema.org paymentAccepted). Keep both in sync. */
  paymentAccepted: ['PayPal', 'Zelle', 'Cash App'],
  knowsLanguage: ['es', 'en'],
  areaServed: ['Sosúa', 'Puerto Plata', 'Cabarete', 'Amber Cove Cruise Port', 'Taíno Bay Cruise Port'],
  /** The business that operates the boats (schema.org parentOrganization). */
  parent: { name: 'Puerto Plata Cruise Excursions', url: 'https://popcruiseexcursions.com/' }
};

/** Open Graph locale of each language. */
export const LOCALES = { en: 'en_US', es: 'es_ES' };

/** Language names as each language writes itself (llms.txt links). */
export const LANGUAGE_NAMES = { en: 'English', es: 'Español' };

/** Language of "/" and of every x-default alternate. */
export const DEFAULT_LANG = 'en';

/** Who the boats are for, per language (TouristTrip.touristType). */
export const AUDIENCE = { en: 'Tourists, cruise passengers and residents', es: 'Turistas, cruceristas y residentes' };

/** Dictionary scripts, in load order (translations.js first: it creates window.SITE_TRANSLATIONS). */
export const DICTIONARY_FILES = ['assets/js/translations.js', 'src/i18n/legal.js'];

/** Pages and their language versions (URL paths end in "/"; the file is <path>index.html). */
export const PAGES = [
  { id: 'home', template: 'src/index.html', versions: { en: '/', es: '/es/' } },
  {
    id: 'privacy',
    template: 'src/privacy.html',
    legal: true,
    textKey: 'privacy',
    versions: { en: '/privacy/', es: '/es/privacidad/' }
  },
  {
    id: 'booking-terms',
    template: 'src/booking-terms.html',
    legal: true,
    textKey: 'terms',
    versions: { en: '/booking-terms/', es: '/es/terminos-de-reserva/' }
  }
];

/** The boats in page order: id (price table "boat-<id>", card "boat-<id>-card") and the photo the JSON-LD names. */
export const BOATS = [
  { id: 'fp43', image: 'assets/img/boat-fp43.webp' },
  { id: 'ocean-king', image: 'assets/img/boat-ocean-king.webp' },
  { id: 'libreterre', image: 'assets/img/boat-libreterre.webp' },
  { id: 'cat-jacuzzi', image: 'assets/img/boat-cat-jacuzzi-6.webp' },
  { id: 'viking', image: 'assets/img/boat-viking.webp' },
  { id: 'yacht-jacuzzi', image: 'assets/img/boat-yacht-jacuzzi.webp' }
];
