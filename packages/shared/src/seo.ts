/** Words for search results and product pages, built from what is known about a product. */

interface SeoProduct {
  name: string;
  /** Category name as stored, e.g. "Djellabas" or "Gandoras (Thobes)". */
  categoryName?: string | undefined;
  /** Trade price of one piece in pounds. 0 means none entered. */
  price?: number;
  colours?: string[];
  /** Minimum order for the whole enquiry, in kg. 0 means none. */
  minimumKg?: number;
}

/** The word a buyer types for one piece: "Djellabas" gives "Djellaba", "Gandoras (Thobes)" gives "Thobe". */
export function buyerWord(categoryName: string | undefined): string {
  if (!categoryName) return '';
  const inBrackets = /\(([^)]+)\)/.exec(categoryName)?.[1];
  return (inBrackets ?? categoryName).trim().replace(/s$/i, '');
}

export function productSeoTitle(name: string, categoryName: string | undefined, business: string): string {
  const word = buyerWord(categoryName);
  return `${name} | Wholesale ${word ? `${word} ` : ''}UK | ${business}`;
}

const pounds = (value: number) => `£${value.toFixed(2)}`;

export function productSeoDescription({ name, categoryName, price = 0, colours = [], minimumKg = 0 }: SeoProduct): string {
  const word = buyerWord(categoryName).toLowerCase();
  const facts = [price > 0 ? `${pounds(price)} a piece` : '', colours.length > 1 ? `${colours.length} colours` : '', 'in UK stock'].filter(Boolean);
  return [
    `Wholesale ${word ? `${word} ` : ''}for UK shops: ${name}, made in Morocco.`,
    `${facts.join(', ')}.`,
    minimumKg > 0 ? `Mix and match, ${minimumKg} kg minimum.` : 'Mix and match any styles.',
  ]
    .join(' ')
    .replace(/(\. )([a-z])/g, (_, stop: string, letter: string) => stop + letter.toUpperCase());
}

/** A short introduction for a product that has no description written in the dashboard. */
export function productIntro({ name, categoryName, price = 0, colours = [], minimumKg = 0 }: SeoProduct): string {
  const word = buyerWord(categoryName).toLowerCase();
  const listed = colours.map((c) => c.toLowerCase());
  return [
    `${name} is a wholesale ${word || 'style'} for shops and online sellers in the UK, made in Morocco and held in UK stock.`,
    listed.length > 1
      ? `Colours: ${listed.slice(0, -1).join(', ')} and ${listed.at(-1)}.`
      : listed.length === 1
        ? `Colour: ${listed[0]}.`
        : '',
    price > 0 ? `The trade price is ${pounds(price)} a piece.` : '',
    minimumKg > 0 ? `Mix it with any other style: the minimum order is ${minimumKg} kg in total.` : 'Mix it with any other style.',
  ]
    .filter(Boolean)
    .join(' ');
}
