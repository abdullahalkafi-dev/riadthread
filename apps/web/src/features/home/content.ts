/**
 * Copy from design 5 that no content block provides. These are placeholders the
 * client confirms before launch; anything the dashboard can edit (blocks and
 * settings) always wins over what is written here.
 */

/** The first notice-bar message, from the minimum order in Settings. */
export const minimumMessage = (kg: number) => (kg > 0 ? `Minimum order ${kg} kg · mix and match any styles` : 'Minimum 12 units · mix sizes & colours');

export const TOP_BAR_MESSAGES = [
  'Dispatched from UK stock within 48 hours',
  'Samples available for new stockists',
] as const;

/** Arabic calligraphy label shown on a category tile, keyed by category slug. */
export const CATEGORY_ARABIC: Record<string, string> = {
  djellabas: 'جلابة',
  djellaba: 'جلابة',
  gandoras: 'قندورة',
  gandora: 'قندورة',
  jabadors: 'جبادور',
  jabador: 'جبادور',
  'prayer-essentials': 'سجادة',
  'prayer-mats': 'سجادة',
  accessories: 'بلغة',
};

export const STORY = {
  eyebrow: 'Our story',
  heading: 'Moroccan tradition, made for your rail.',
  body: "We don't just sell garments. Every order carries a piece of Morocco's heritage, made by skilled artisans using traditional techniques, with comfort and quality in every stitch.",
} as const;

export const HERITAGE = {
  eyebrow: 'Our heritage',
  body: 'For twelve centuries, cities like Fez and Marrakech have been the heart of Moroccan craft: carved cedar, zellige tilework and silk-cord embroidery. That tradition is the inspiration behind every piece we supply.',
  stats: [
    { value: '2 cities', label: 'Fez and Marrakech, our inspiration' },
    { value: '1,200+', label: 'Years of craft tradition' },
    { value: '100%', label: 'Hand-finished trims' },
  ],
} as const;

export const CRAFT_DEFAULTS = {
  heading: 'Every detail, finished by hand.',
  items: [
    { title: 'Sfifa embroidery', text: 'Silk cord couched by hand along necklines and plackets, in patterns inspired by Fez and Marrakech tradition.' },
    { title: 'Aakad buttons', text: 'Knotted thread buttons, tied one by one. A single djellaba can carry more than forty.' },
    { title: 'Made with care', text: 'Small runs, finished with attention to detail, so every piece reaches your shelf ready to sell.' },
    { title: 'Colour from zellige', text: 'Seasonal palettes drawn from Moroccan tilework: emerald, majorelle, saffron and stone.' },
  ],
} as const;

export const STEPS_INTRO = 'No account and no checkout. Send one enquiry and we take it from there.';

export const SUPPLY_INTRO =
  'Whether you run a boutique, an online store or a centre shop, we help you stock authentic Moroccan wear without the risk of large orders.';

export const FAQ_HEADING = 'Before you order';

export const LINE_SHEET = {
  eyebrow: 'Trade line sheet',
  heading: 'Every style, colour and minimum, in one PDF.',
} as const;

export const ENQUIRY_INVITE = {
  arabic: 'أهلاً وسهلاً',
  heading: 'Our door is open.',
  text: 'Tell us about your shop. A real person replies within one working day.',
} as const;

export const FOOTER_TEXT = 'Trusted supplier of Moroccan craftsmanship for retailers and boutiques across the UK.';
export const OPENING_HOURS = 'Mon–Fri, 9am–6pm UK time';

export const ABOUT = {
  heading: 'Moroccan menswear for UK shops.',
  facts: [
    { title: 'Made in Morocco', text: 'Traditional cuts and trims, in the styles your customers already know.' },
    { title: 'Held in the UK', text: 'Orders are dispatched from UK stock within 48 hours.' },
  ],
  /** The third box; the minimum order from Settings goes in front of this text. */
  trade: { title: 'Made for trade', text: 'Trade prices on request.' },
  closing: { title: 'See what we stock', text: 'Add the styles you like to your enquiry list and we reply with trade prices within one working day.' },
} as const;

export const CONTACT = {
  heading: 'How would you like to reach us?',
  whatsappText: 'The quickest way to ask about stock.',
} as const;
