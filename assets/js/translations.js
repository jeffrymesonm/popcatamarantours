/**
 * translations.js — Copy dictionary for Pop Catamaran Tours (Spanish base, English).
 *
 * How it works:
 * - Spanish is the base language: static Spanish copy lives in the templates of src/.
 * - `en` holds the English version of every key the templates use (data-i18n, data-i18n-*); the build writes it
 *   into the static English pages. Legal-page keys live in src/i18n/legal.js (build-only).
 * - `es` only holds strings that JavaScript writes at runtime (menu labels, booking form messages, the WhatsApp
 *   and email message), because those do not exist in the markup. `en` repeats those keys in English.
 * To edit copy: Spanish → src/ (and `es` below for runtime strings), English → `en` below; keep the keys identical,
 * then run `node tools/build.mjs` (pages are generated). Prices are not here: they live in the price tables of
 * src/partials/fleet.html. Runtime strings may contain {placeholders} that booking.js fills.
 */
window.SITE_TRANSLATIONS = {
  es: {
  },
  en: {
    'boats.book': 'Book this boat',
    'boats.caption': 'Boat charter price by group size',
    'boats.cat-jacuzzi.alt': 'The catamaran anchored in turquoise water, seen from above between thatched roofs',
    'boats.cat-jacuzzi.alt2': 'The catamaran with a group dressed in white on board, off a green shore',
    'boats.cat-jacuzzi.alt3': 'The jacuzzi on the catamaran’s bow, in front of the saloon',
    'boats.cat-jacuzzi.alt4': 'A group on the upper deck, with the bow jacuzzi in front',
    'boats.cat-jacuzzi.alt5': 'Going down the slide into the sea',
    'boats.cat-jacuzzi.alt6': 'A small wedding on the catamaran’s bow',
    'boats.cat-jacuzzi.alt7': 'A group eating on board during a party',
    'boats.cat-jacuzzi.desc': 'A roomy catamaran with a bow jacuzzi, a water slide and an upper deck. There is room to spare for a celebration with your whole group.',
    'boats.cat-jacuzzi.name': 'Catamaran with jacuzzi',
    'boats.close': 'Close',
    'boats.deposit.400': 'Booked with a US$400 deposit.',
    'boats.deposit.550': 'Booked with a US$550 deposit.',
    'boats.deposit.700': 'Booked with a US$700 deposit.',
    'boats.fp43.alt': 'White catamaran sailing off the Puerto Plata coast, seen from the air',
    'boats.fp43.alt2': 'The catamaran seen from above, at an angle',
    'boats.fp43.alt3': 'The catamaran with a group on board, seen from a speedboat',
    'boats.fp43.desc': 'A 43-foot sailing catamaran with a trampoline net at the bow for lying in the sun. It glides calmly along the coast: perfect for a family day, a birthday or a small wedding.',
    'boats.fp43.note': 'You are welcome to bring extra food or drinks.',
    'boats.ft': 'ft',
    'boats.hours': 'hours',
    'boats.inc.bar': 'Rum, beer, soft drinks, juice and water',
    'boats.inc.bbq': 'Barbecue',
    'boats.inc.crew': 'Crew on board',
    'boats.inc.food': 'Food and drinks',
    'boats.inc.music': 'Music on board',
    'boats.inc.snacks': 'Fruit, nachos and salsa',
    'boats.inc.snorkel': 'Snorkel gear',
    'boats.inc.viking.drinks': 'Snacks, beer, soft drinks and water',
    'boats.inc.viking.grill': 'Grill and Bluetooth music',
    'boats.includes': 'Included',
    'boats.libreterre.alt': 'The Libreterre with its slide, seen from the air in crystal-clear water',
    'boats.libreterre.alt2': 'The Libreterre from the side, with its name on the hull',
    'boats.libreterre.alt3': 'The Libreterre’s stern with the water slide',
    'boats.libreterre.alt4': 'Grilled chicken and skewers on board',
    'boats.libreterre.desc': 'A 52-foot sailing catamaran with a jacuzzi, a water slide, a trampoline and an upper deck, plus 4 cabins and 4 bathrooms. It is the favorite for bachelorette parties and birthdays: we can arrange decorations, cake, catering, photos and video (on request).',
    'boats.ocean-king.alt': 'The Ocean King IV power catamaran anchored in turquoise water',
    'boats.ocean-king.alt2': 'People swimming next to the Ocean King IV',
    'boats.ocean-king.desc': 'A two-deck power catamaran with an upper terrace and deck space to spare. Made for big groups who want a barbecue and swim stops in turquoise water.',
    'boats.people': 'people',
    'boats.photos': 'Boat photos',
    'boats.snorkel.alt': 'Snorkeler among sergeant major fish in turquoise water',
    'boats.snorkel.alt2': 'Girl in a snorkel mask underwater among fish, above white sand',
    'boats.type.catamaran': 'Catamaran',
    'boats.type.yacht': 'Yacht',
    'boats.upto': 'up to',
    'boats.viking.alt': 'The white Viking yacht anchored in turquoise water',
    'boats.viking.alt2': 'The Viking yacht seen from a drone, with a group on the stern',
    'boats.viking.alt3': 'A couple holding two big fish on board the yacht',
    'boats.viking.desc': 'A sport-fishing yacht with a flybridge: the top deck looks out over the whole coast. Below there is a lounge, 2 cabins and 2 bathrooms, and the stern is for the party.',
    'boats.yacht-jacuzzi.alt': 'Blue-hulled yacht anchored off the coast',
    'boats.yacht-jacuzzi.alt2': 'The jacuzzi on the yacht’s bow, with paddle boards',
    'boats.yacht-jacuzzi.alt3': 'A couple in the yacht’s jacuzzi',
    'boats.yacht-jacuzzi.desc': 'A yacht with a jacuzzi on the bow, so you can unwind while you cruise. Barbecue, fruit and an open bar are included.',
    'boats.yacht-jacuzzi.name': 'Yacht with jacuzzi',
    'fleet.from': 'The whole boat from',
    'fleet.fromNote': 'for 4 hours',
    'price.boat': 'Boat price',
    'price.extra': 'Each extra person',
    'price.from': 'from',
    'price.group': 'Group',
    'price.offer': 'Year-end offer',
    'price.to': 'to',
    'transfer.caption': 'Round-trip transport price by group size',
    'transfer.lead': 'Coming on a cruise? We take your whole group from the port to Sosúa beach and back. Add it in the booking form. From a hotel or the airport, we send you the price on WhatsApp.',
    'transfer.price': 'Round trip',
    'transfer.title': 'Transport from the cruise port'
  }
};
