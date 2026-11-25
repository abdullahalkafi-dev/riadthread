import { NO_COLOUR } from './libraryTypes';

/** What the three dropdowns hold. `colourId` is '' until chosen, NO_COLOUR for a general photo, else a colour id. */
export interface AssignValue {
  categoryId: string;
  productId: string;
  colourId: string;
}

export const EMPTY_ASSIGN: AssignValue = { categoryId: '', productId: '', colourId: '' };

export const isComplete = (v: AssignValue) => v.productId !== '' && v.colourId !== '';

/** The API takes `null` for "no colour". */
export const colourParam = (colourId: string): string | null => (colourId === NO_COLOUR || colourId === '' ? null : colourId);

const stem = (fileName: string) => fileName.replace(/\.[a-z0-9]+$/i, '').trim().toLowerCase();

/**
 * Guesses the colour from the file name when it matches one of the product's
 * colours exactly: "Burgundy.jpg" for a product with a Burgundy colour.
 */
export function guessColourId(colours: ReadonlyArray<{ id: string; name: string }>, fileName: string | null): string | null {
  if (!fileName) return null;
  const wanted = stem(fileName);
  return colours.find((c) => c.name.trim().toLowerCase() === wanted)?.id ?? null;
}
