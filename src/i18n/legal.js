/**
 * legal.js — English copy of the legal pages (src/privacy.html, src/booking-terms.html): privacy.*, terms.* and the
 * shared legal.* keys.
 *
 * Build-only dictionary: tools/build.mjs loads it after assets/js/translations.js and merges it into the `en`
 * dictionary; browsers never download it (the pages are generated already translated). Spanish lives in the
 * templates. No amounts here: prices and deposits live in the price tables of src/partials/fleet.html.
 */
window.SITE_TRANSLATIONS = window.SITE_TRANSLATIONS || {};
window.SITE_TRANSLATIONS.en = Object.assign(window.SITE_TRANSLATIONS.en || {}, {
  'legal.home': 'Home',
  'legal.orEmail': 'or by email at',
  'legal.crumbs': 'Breadcrumbs',
  'privacy.meta.title': 'Privacy policy | Pop Catamaran Tours',
  'privacy.meta.description': 'What the Pop Catamaran Tours booking form asks for, where it goes and how to ask us to delete it.',
  'privacy.h1': 'Privacy policy',
  'privacy.intro': 'Pop Catamaran Tours charters private catamarans and yachts from Sosúa beach in Puerto Plata (Dominican Republic) and is operated by Puerto Plata Cruise Excursions. This page explains which of your details we use when you book, what for and who sees them. If you have questions, message us on WhatsApp at',
  'privacy.updated': 'Last updated: December 18, 2026.',
  'privacy.data.title': 'What we ask for',
  'privacy.data.text': 'The booking form asks for the boat, the date, how many you are, where you are coming from (with your cruise ship, port and all-aboard time, or your hotel or area, when it applies), whether you need transport, your name and, if you like, the occasion. We only ask for what we need to organize your trip.',
  'privacy.channels.title': 'How your booking reaches us',
  'privacy.channels.text': 'The form sends nothing by itself. “Book on WhatsApp” opens WhatsApp with your booking already written, and you decide whether to send it; “Book by email” opens your email app with a message to popcruiseexcursions@gmail.com. Your booking then stays in our WhatsApp chat (a Meta service) or in our email (Gmail, a Google service), which handle messages under their own privacy policies.',
  'privacy.use.title': 'What we use them for',
  'privacy.use.text': 'We use your details only to confirm the boat’s availability, agree the time and meeting point with you, arrange transport if you ask for it and handle your deposit, the rest of the payment and any cancellation or refund. We do not sell them or use them for advertising.',
  'privacy.payments.title': 'Payments',
  'privacy.payments.text': 'Deposits are paid by PayPal, Zelle or Cash App, and the rest in person on the day of the trip. Nothing is paid on this website. Each payment service handles your details under its own privacy policy; we never see or keep your card details.',
  'privacy.browser.title': 'What your browser keeps',
  'privacy.browser.text': 'The site uses no cookies, analytics or advertising, and loads nothing from other servers: fonts and images are served from the site itself. If you choose a language, your browser remembers it (local storage) to show you the site in that language next time; you can clear it in your browser settings.',
  'privacy.hosting.title': 'Hosting',
  'privacy.hosting.text': 'The site is hosted on GitHub Pages (GitHub, Inc., United States). Like any web server, GitHub logs technical data of each visit, such as the IP address, to keep the service secure.',
  'privacy.retention.title': 'How long',
  'privacy.retention.text': 'We keep your booking messages for as long as we need to look after your trip and meet our accounting and legal obligations.',
  'privacy.rights.title': 'Your rights',
  'privacy.rights.text': 'You can ask us to see, correct or delete your details by writing to us on WhatsApp or by email. We will answer as soon as we can, under the applicable law (in the Dominican Republic, Law 172-13 on personal data protection; if you visit from the European Union, the General Data Protection Regulation).',
  'terms.meta.title': 'Booking terms | Pop Catamaran Tours',
  'terms.meta.description': 'How to book a Pop Catamaran Tours boat: availability, prices per boat, transport, deposit and cancellation.',
  'terms.h1': 'Booking terms',
  'terms.intro': 'These are the terms of bookings with Pop Catamaran Tours, operated by Puerto Plata Cruise Excursions. If anything is unclear, message us on WhatsApp at',
  'terms.introEnd': 'before you pay',
  'terms.updated': 'Last updated: December 18, 2026.',
  'terms.book.title': 'How to book',
  'terms.book.text': 'Choose the boat and send us the booking on WhatsApp or by email from the form. Every boat depends on its availability: first we confirm it is free on your date and agree the departure time with you; only then do you pay the deposit.',
  'terms.prices.title': 'Prices',
  'terms.prices.text': 'Prices are in US dollars (US$) and are for the whole boat, not per person, for a 4-hour trip from Sosúa beach. Each boat has a fixed price for up to 15 people (20 on the Libreterre) and each extra person pays a little more; both are on each boat’s sheet. The price the form shows is an estimate until we confirm your booking.',
  'terms.transport.title': 'Transport',
  'terms.transport.text': 'Transport is not included in the boat price. If you arrive on a cruise ship, you can add the round trip between the port (Amber Cove or Taíno Bay) and Sosúa beach, priced by group size; for groups of more than 45 we quote it. From hotels and airports, transport is quoted on WhatsApp.',
  'terms.payment.title': 'Deposit and payment',
  'terms.payment.text': 'Your booking is secured with a fixed deposit, shown on each boat’s sheet. It is paid by PayPal, Zelle or Cash App after we confirm availability, and the rest in person on the day of the trip. Nothing is paid on the website.',
  'terms.cancel.title': 'Cancellation and refunds',
  'terms.cancel.text': 'If you cancel 10 or more days before your trip, we refund 100% of what you paid; with less than 10 days’ notice, 50%. If your cruise ship does not reach Puerto Plata, we refund 90%. To cancel, message us on WhatsApp or by email.',
  'terms.timing.title': 'Timing',
  'terms.timing.text': 'The departure time is agreed with you when we confirm availability. If you come on a cruise ship, tell us your ship’s name and all-aboard time: we plan the trip so you are back at the port on time.'
});
