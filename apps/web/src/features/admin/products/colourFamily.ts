/**
 * The website filters colours by a few families (Black, Blue, ...). The owner types a normal colour
 * name; this picks the family from the words in it, so nobody has to choose it by hand.
 * Returns undefined when no word is recognised, and the family stays as it was.
 */
const WORDS: Array<[string, string[]]> = [
  ['Black', ['black', 'charcoal', 'onyx']],
  ['Blue', ['blue', 'navy', 'teal', 'turquoise', 'denim', 'indigo', 'majorelle']],
  ['Brown', ['brown', 'taupe', 'chocolate', 'coffee', 'camel', 'tan', 'mocha', 'khaki']],
  ['Gold', ['gold', 'golden', 'mustard']],
  ['Green', ['green', 'olive', 'emerald', 'mint', 'sage', 'forest', 'bottle']],
  ['Pink', ['pink', 'rose', 'blush', 'peach', 'salmon']],
  ['Purple', ['purple', 'violet', 'plum', 'lilac', 'mauve', 'lavender']],
  ['Red', ['red', 'maroon', 'burgundy', 'wine', 'crimson', 'brick', 'terracotta']],
  ['Neutral', ['white', 'cream', 'beige', 'champagne', 'ivory', 'grey', 'gray', 'silver', 'sand', 'stone', 'neutral', 'off-white', 'ecru']],
];

export function guessFamily(name: string): string | undefined {
  const words = name.toLowerCase().split(/[^a-z-]+/).filter(Boolean);
  // The first recognised word wins, so "White and gold" is Neutral and "Green and gold" is Green.
  for (const word of words) {
    const hit = WORDS.find(([, list]) => list.includes(word));
    if (hit) return hit[0];
  }
  return undefined;
}
