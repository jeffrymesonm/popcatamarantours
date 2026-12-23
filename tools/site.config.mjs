/**
 * site.config.mjs — What the static build (tools/build.mjs) generates.
 *
 * - SITE: business data used by the structured data (JSON-LD) and llms.txt.
 * - PAGES: every page, its Spanish template in src/ and the URL path of each language version.
 *   The default language (English) is the x-default version; "/" is English.
 *   kind says what the page is: "home", "legal" (privacy policy, booking terms; H1 <textKey>.h1), "boat" (the boat it
 *   shows is `boat`) "topic" (a cruise port, Puerto Plata, Sosúa, Cabarete, celebrations, yachts; it shows the cards of `boats`, in that
 *   order) or "blog" (the index of the guides). Every kind but the first two is written as text files, src/pages/<id>.en.md and .es.md.
 *   form = the page holds the booking form, starting on these values; related = the pages it links at the end.
 *   Templates link any page with {{page-url:<id>}}. The guides (src/blog/) are not listed: each pair of files is a page.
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
  email: 'popcatamarantours@gmail.com',
  whatsappUrl: 'https://wa.me/18296277733',
  logo: 'assets/img/logo.jpg',
  image: 'assets/img/og-image.jpg',
  /** Google Analytics measurement ID (public). assets/js/analytics.js loads it only for visitors who accept the notice. */
  analyticsId: 'G-33B3RTBXQF',
  /** Social and listing profiles once they exist. */
  sameAs: [],
  /** Payment methods shown in the footer (schema.org paymentAccepted). Keep both in sync. */
  paymentAccepted: ['PayPal', 'Zelle', 'Cash App'],
  knowsLanguage: ['es', 'en'],
  /** Places guests come from. sameAs = the page that tells a search engine or an assistant which place it is. */
  areaServed: [
    { name: 'Sosúa', sameAs: 'https://en.wikipedia.org/wiki/Sos%C3%BAa' },
    { name: 'Puerto Plata', sameAs: 'https://en.wikipedia.org/wiki/Puerto_Plata' },
    { name: 'Cabarete', sameAs: 'https://en.wikipedia.org/wiki/Cabarete' },
    { name: 'Playa Dorada' },
    { name: 'Costambar' },
    { name: 'Cofresí' },
    { name: 'Amber Cove Cruise Port', sameAs: 'https://en.wikipedia.org/wiki/Amber_Cove' },
    { name: 'Taíno Bay Cruise Port' }
  ],
  /** The business that manages the site and its bookings (schema.org parentOrganization). */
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

/**
 * Where every trip starts, per language (TouristTrip.itinerary): the public beach, with the coordinates OpenStreetMap
 * gives for it. It is not the address of the business, which the owner does not publish.
 */
export const DEPARTURE = {
  en: { name: 'Sosúa beach', latitude: 19.7583, longitude: -70.517 },
  es: { name: 'Playa de Sosúa', latitude: 19.7583, longitude: -70.517 }
};

/** Dictionary scripts, in load order (translations.js first: it creates window.SITE_TRANSLATIONS). */
export const DICTIONARY_FILES = ['assets/js/translations.js', 'src/i18n/legal.js'];

/** Address of each boat's page: id, English name in the URL, Spanish name in the URL. */
const BOAT_SLUGS = [
  ['fp43', 'fountaine-pajot-43', 'fountaine-pajot-43'],
  ['ocean-king', 'ocean-king-iv', 'ocean-king-iv'],
  ['libreterre', 'libreterre-52', 'libreterre-52'],
  ['cat-jacuzzi', 'catamaran-with-jacuzzi', 'catamaran-con-jacuzzi'],
  ['viking', 'viking-48', 'viking-48'],
  ['yacht-jacuzzi', 'yacht-with-jacuzzi', 'yate-con-jacuzzi']
];

const ALL_BOATS = BOAT_SLUGS.map(([boat]) => boat);

/** Pages and their language versions (URL paths end in "/"; the file is <path>index.html). */
export const PAGES = [
  { id: 'home', kind: 'home', template: 'src/index.html', form: {}, versions: { en: '/', es: '/es/' } },
  ...BOAT_SLUGS.map(([boat, en, es]) => ({
    id: `boat-${boat}`,
    kind: 'boat',
    template: 'src/boat.html',
    boat,
    form: { boat },
    related: [...BOAT_SLUGS.filter(([other]) => other !== boat).map(([other]) => `boat-${other}`), 'guide-catamaran-or-yacht'],
    versions: { en: `/boats/${en}/`, es: `/es/barcos/${es}/` }
  })),
  {
    id: 'amber-cove',
    kind: 'topic',
    template: 'src/topic.html',
    boats: ALL_BOATS,
    form: { origin: 'cruise', port: 'amber-cove' },
    related: ['taino-bay', 'celebrations', 'yachts', 'guide-from-your-cruise'],
    versions: { en: '/catamaran-amber-cove/', es: '/es/catamaran-amber-cove/' }
  },
  {
    id: 'taino-bay',
    kind: 'topic',
    template: 'src/topic.html',
    boats: ALL_BOATS,
    form: { origin: 'cruise', port: 'taino-bay' },
    related: ['amber-cove', 'celebrations', 'yachts', 'guide-from-your-cruise'],
    versions: { en: '/catamaran-taino-bay/', es: '/es/catamaran-taino-bay/' }
  },
  {
    id: 'puerto-plata',
    kind: 'topic',
    template: 'src/topic.html',
    boats: ALL_BOATS,
    form: {},
    related: ['sosua', 'yachts', 'guide-price', 'guide-private-or-shared'],
    versions: { en: '/catamaran-puerto-plata/', es: '/es/catamaran-puerto-plata/' }
  },
  {
    id: 'sosua',
    kind: 'topic',
    template: 'src/topic.html',
    boats: ALL_BOATS,
    form: {},
    related: ['cabarete', 'puerto-plata', 'celebrations', 'guide-what-to-bring'],
    versions: { en: '/catamaran-sosua/', es: '/es/catamaran-sosua/' }
  },
  {
    id: 'cabarete',
    kind: 'topic',
    template: 'src/topic.html',
    boats: ALL_BOATS,
    form: {},
    related: ['sosua', 'celebrations', 'boat-viking', 'guide-catamaran-or-yacht'],
    versions: { en: '/catamaran-cabarete/', es: '/es/catamaran-cabarete/' }
  },
  {
    id: 'celebrations',
    kind: 'topic',
    template: 'src/topic.html',
    boats: ['libreterre', 'cat-jacuzzi', 'fp43', 'ocean-king'],
    form: {},
    related: ['boat-libreterre', 'boat-cat-jacuzzi', 'sosua', 'guide-price'],
    versions: { en: '/boat-party-sosua/', es: '/es/fiesta-en-barco-sosua/' }
  },
  {
    id: 'yachts',
    kind: 'topic',
    template: 'src/topic.html',
    boats: ['viking', 'yacht-jacuzzi'],
    form: {},
    related: ['boat-viking', 'boat-yacht-jacuzzi', 'sosua', 'guide-price'],
    versions: { en: '/private-yacht-puerto-plata/', es: '/es/yate-privado-puerto-plata/' }
  },
  { id: 'blog', kind: 'blog', template: 'src/blog.html', versions: { en: '/blog/', es: '/es/blog/' } },
  {
    id: 'privacy',
    template: 'src/privacy.html',
    kind: 'legal',
    textKey: 'privacy',
    versions: { en: '/privacy/', es: '/es/privacidad/' }
  },
  {
    id: 'booking-terms',
    template: 'src/booking-terms.html',
    kind: 'legal',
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
