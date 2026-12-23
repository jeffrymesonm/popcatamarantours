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
  'privacy.meta.description': 'What the Pop Catamaran Tours booking form collects, who sees it and how to have it deleted.',
  'privacy.h1': 'Privacy policy',
  'privacy.intro': 'Pop Catamaran Tours charters private catamarans and yachts leaving from Sosúa beach (Puerto Plata, Dominican Republic), run by Puerto Plata Cruise Excursions. Here we explain which of your information we use when you book, why, and who else can see it. For any question, write to us on WhatsApp at',
  'privacy.updated': 'Last updated: December 23, 2026.',
  'privacy.data.title': 'Information we ask for',
  'privacy.data.text': 'The form asks for the boat, the date, the number of people, where you are coming from (your ship, port and all-aboard time, or your hotel or area, as the case may be), whether you want transport, your name and, optionally, the reason for the trip. If you book by email, it also asks for your email address, so we can reply. We ask for nothing that is not needed to organize it.',
  'privacy.channels.title': 'How we receive your booking',
  'privacy.channels.text': 'The form transmits nothing on its own. “Book on WhatsApp” opens WhatsApp with the message prepared, and you are the one who sends it; “Book by email” asks for your email address and, when you press “Send request”, passes your request and your address on to us through Formspree (United States), the service that delivers the form’s messages to our inbox. Once sent, the message sits in our WhatsApp chat (a Meta service) or our Gmail inbox (a Google service), which handle it under their own policies.',
  'privacy.use.title': 'What we use it for',
  'privacy.use.text': 'Only to check the boat is free, agree the time and meeting place with you, arrange the transfer if you ask for it, and handle the deposit, the balance and any cancellation or refund. We do not sell your data or use it for advertising.',
  'privacy.payments.title': 'Payments',
  'privacy.payments.text': 'The deposit is paid with PayPal, Zelle or Cash App and the balance in person on the day of the trip; this site charges nothing. Each payment platform handles your data under its own policy, and we never see or keep your card details.',
  'privacy.browser.title': 'What stays in your browser',
  'privacy.browser.text': 'This site shows no ads and, unless you accept the statistics, requests nothing from other servers as you browse: fonts and images come from the site itself. It only connects to Formspree if you send your request by email from the form. When you pick a language or answer the notice about statistics, your browser stores that choice (local storage) to remember it next time; you can delete it in your browser settings.',
  'privacy.statistics.title': 'Visit statistics',
  'privacy.statistics.text': 'To know how many people visit the site and which boats and pages interest them, we use Google Analytics, a service from Google, only if you accept it in the notice. Until then, your browser requests nothing from Google Analytics. If you say no, the site works just the same.',
  'privacy.statistics.data': 'If you accept, your browser keeps two cookies, _ga and _ga_33B3RTBXQF, for up to two years; they hold a random number that tells one browser from another, not your name. Google receives the pages you open, how far you read, the links you follow to other websites, the website you came from, your approximate location (such as the city) and the kind of device and browser. We also count that someone has asked for a booking, and whether it was on WhatsApp or by email, but we do not send Google what you write in the form: not your name, your email or the details of the trip. We have turned off the use of these statistics for ads.',
  'privacy.statistics.change': 'You can change your answer at any time with “Cookie settings”, at the foot of every page. If you change it to no, the statistics stop and we delete those two cookies.',
  'privacy.hosting.title': 'Where it is hosted',
  'privacy.hosting.text': 'The site lives on GitHub Pages (GitHub, Inc., United States). Like every web server, GitHub notes technical data of each visit, such as the IP address, to protect the service.',
  'privacy.retention.title': 'For how long',
  'privacy.retention.text': 'We keep booking messages while we need them to look after your trip and to meet our accounting and legal duties.',
  'privacy.rights.title': 'Your rights',
  'privacy.rights.text': 'You can ask us for access to your data, to correct it or to delete it, on WhatsApp or by email. We will reply promptly under the law that applies (in the Dominican Republic, Law 172-13 on the protection of personal data; for visits from the European Union, the General Data Protection Regulation).',
  'terms.meta.title': 'Booking terms | Pop Catamaran Tours',
  'terms.meta.description': 'Terms for booking a Pop Catamaran Tours boat: availability, price per boat, transfers, deposit and cancellations.',
  'terms.h1': 'Booking terms',
  'terms.intro': 'These terms govern bookings with Pop Catamaran Tours, run by Puerto Plata Cruise Excursions. If anything raises a question, ask us on WhatsApp at',
  'terms.introEnd': 'before making any payment',
  'terms.updated': 'Last updated: December 21, 2026.',
  'terms.book.title': 'How booking works',
  'terms.book.text': 'Pick a boat and send us the request from the form, on WhatsApp or by email. Since every boat depends on being free, we first confirm availability for your date and set the departure time with you; only then do you pay the deposit.',
  'terms.prices.title': 'Prices',
  'terms.prices.text': 'Amounts are in US dollars (US$) and cover the whole boat, not each person, for a 4-hour trip from Sosúa beach. Each boat has a fixed price for up to 15 people (20 on the Libreterre), plus an extra for every additional person; both appear on the boat’s sheet. The figure in the form is a guide until we confirm the booking.',
  'terms.transport.title': 'Transfers',
  'terms.transport.text': 'The boat price does not include transfers. You can add the round trip to Sosúa beach from the cruise port (Amber Cove or Taíno Bay) or from a hotel in Sosúa or Cabarete; its price depends on the place and the group size, and for more than 45 people we quote it separately. From airports or other areas, the transfer is separate from the total and is quoted on WhatsApp or by email.',
  'terms.payment.title': 'Deposit and balance',
  'terms.payment.text': 'A fixed deposit, shown on each boat’s sheet, secures your booking. You pay it with PayPal, Zelle or Cash App once we confirm availability, and the balance in person on the day of the trip. Nothing is paid on the website.',
  'terms.cancel.title': 'Cancellation and refund policy',
  'terms.cancel.week': '7 days or more before the tour: 100% refund.',
  'terms.cancel.days': '3 to 6 days before the tour: 50% refund.',
  'terms.cancel.hours': 'Less than 72 hours before the tour: no refunds.',
  'terms.cancel.port': 'Cruise port call cancelled: 100% refund if the cruise line cancels the scheduled call at Puerto Plata.',
  'terms.cancel.written': 'Important: All cancellation requests must be made in writing (by WhatsApp or email). Refunds are calculated on the total amount paid for the booking.',
  'terms.cancel.changes': 'Date changes are subject to availability and to approval by Pop Catamaran Tours.',
  'terms.timing.title': 'Timing',
  'terms.timing.text': 'We set the departure time with you when we confirm availability. If you come on a cruise ship, tell us which ship and when you must be back on board: we plan the trip around it.'
});
