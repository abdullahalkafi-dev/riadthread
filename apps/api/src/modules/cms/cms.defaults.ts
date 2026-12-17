import { HOME_SECTIONS, PAGE_KEYS } from '@riad/shared';

/**
 * Starting content, so the website is complete before anything is edited.
 * Every claim here is a placeholder for the client to confirm in the dashboard.
 */
export const BLOCK_DEFAULTS: Record<string, Record<string, unknown>> = {
  announcement: {
    enabled: true,
    message: 'Ramadan 2027 orders are open. Order early for UK delivery before Ramadan.',
    href: '/collections/ramadan-eid',
  },
  hero: {
    slides: [
      {
        title: 'Traditional Moroccan menswear, wholesale.',
        subtitle: 'Djellabas, gandoras and jabadors made in Morocco, held in UK stock and dispatched within 48 hours.',
        mediaId: null,
        cta: { text: 'Browse the collection', href: '/collections' },
      },
    ],
  },
  ramadan: {
    enabled: false,
    heading: 'Stock up for Ramadan',
    text: 'Retailers order weeks before the month begins. Send your enquiry early.',
    orderByDate: null,
    startDate: null,
  },
  trust: {
    items: [
      { title: 'UK stock', text: 'Dispatched within 48 hours' },
      { title: '20 kg minimum', text: 'Mix and match any styles' },
      { title: 'Made in Morocco', text: 'Traditional cuts and trims' },
      { title: 'Trade prices on request', text: 'Reply within 24 hours' },
    ],
  },
  steps: {
    heading: 'How wholesale works',
    items: [
      { title: 'Browse the range', text: 'Look through our collections and choose your colours and sizes.' },
      { title: 'Build your enquiry list', text: 'Add products with rough quantities. You can pay online and/or with cash in hand.' },
      { title: 'We send your quote', text: 'We contact you with trade prices and delivery details.' },
      { title: 'Confirm and we ship', text: 'Agree the order with us directly and we arrange delivery.' },
    ],
  },
  faq: {
    items: [
      { q: 'What is the minimum order?', a: '20 kg. You can mix and match any styles.' },
      { q: 'How fast do you send orders?', a: 'From UK stock within 48 hours.' },
      { q: 'Where can I see prices?', a: 'Trade prices are sent on request, within 24 hours.' },
      { q: 'Who can buy from you?', a: 'Anyone buying in bulk, from shops to online sellers. The minimum order is 20 kg, and you can mix and match styles.' },
    ],
  },
  supply: {
    heading: 'Who we supply',
    items: [
      { title: 'Boutiques', text: '' },
      { title: 'Online stores', text: '' },
      { title: 'Mosque and centre shops', text: '' },
      { title: 'Distributors', text: '' },
    ],
  },
  heritage: { heading: 'Made by hand, finished with care', body: '', mediaId: null },
  craft: { heading: 'The craft', items: [] },
  lookbook: { heading: 'Shop the look', mediaIds: [] },
  brandFilm: { heading: '', mediaId: null, posterMediaId: null },
  // A photo left empty shows the picture that ships with the website.
  story: {
    heading: 'Traditional cuts and trims, ready in the UK.',
    body: 'Every piece is made in Morocco in the styles your customers know, then held in UK stock so your order leaves within 48 hours. Trade prices on request, with a reply within 24 hours.',
    items: [
      { title: 'The striped hooded djellaba', mediaId: null },
      { title: 'A craftsman at work', mediaId: null },
      { title: 'A white djellaba in the blue streets', mediaId: null },
    ],
  },
  enquiry: { mediaId: null },
};

export const PAGE_DEFAULTS: Record<string, { title: string; bodyHtml: string }> = {
  about: {
    title: 'About Riad Threads',
    bodyHtml:
      '<p>We are a bulk supplier of traditional Moroccan menswear for shops and online sellers across the UK.</p>' +
      '<p>Our djellabas, gandoras and jabadors are made in Morocco and held in UK stock, so you can restock without waiting weeks for a shipment.</p>',
  },
  contact: { title: 'Contact us', bodyHtml: '<p>We are open Monday to Friday, 9am to 6pm UK time.</p>' },
  'faq-page': { title: 'Frequently asked questions', bodyHtml: '' },
  privacy: { title: 'Privacy policy', bodyHtml: '<p>To be completed before launch.</p>' },
  cookies: { title: 'Cookie policy', bodyHtml: '<p>To be completed before launch.</p>' },
  terms: {
    title: 'Terms',
    bodyHtml:
      '<p>Our written trade terms are being finalised. Before you order, please ask us about payment, delivery and returns on WhatsApp or by email, and we will confirm them in writing.</p>',
  },
};

const SHOWN_BY_DEFAULT: ReadonlySet<string> = new Set(['hero', 'shopByCategory', 'brandFilm', 'story', 'trust', 'steps', 'enquiry']);
export const DEFAULT_LAYOUT = HOME_SECTIONS.map((key) => ({ key, visible: SHOWN_BY_DEFAULT.has(key) }));
export const PAGE_KEY_LIST = PAGE_KEYS;
