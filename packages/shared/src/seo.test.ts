import { describe, expect, it } from 'vitest';
import { buyerWord, productIntro, productSeoDescription, productSeoTitle } from './seo';

const product = { name: 'Kandora – Gabardine (Debana)', categoryName: 'Gandoras (Thobes)', price: 13.7, colours: ['Black', 'Ivory'], minimumKg: 20 };

describe('product search text', () => {
  it('uses the word a buyer types', () => {
    expect(buyerWord('Gandoras (Thobes)')).toBe('Thobe');
    expect(buyerWord('Djellabas')).toBe('Djellaba');
    expect(buyerWord(undefined)).toBe('');
  });

  it('builds a title', () => {
    expect(productSeoTitle(product.name, product.categoryName, 'Riad Threads')).toBe('Kandora – Gabardine (Debana) | Wholesale Thobe UK | Riad Threads');
    expect(productSeoTitle('Scarf', undefined, 'Riad Threads')).toBe('Scarf | Wholesale UK | Riad Threads');
  });

  it('keeps the description short enough for search results', () => {
    const text = productSeoDescription(product);
    expect(text).toBe('Wholesale thobe for UK shops: Kandora – Gabardine (Debana), made in Morocco. £13.70 a piece, 2 colours, in UK stock. Mix and match, 20 kg minimum.');
    expect(text.length).toBeLessThanOrEqual(160);
  });

  it('leaves out what is not known', () => {
    expect(productSeoDescription({ name: 'Scarf' })).toBe('Wholesale for UK shops: Scarf, made in Morocco. In UK stock. Mix and match any styles.');
    expect(productIntro({ name: 'Scarf' })).not.toContain('£');
  });

  it('lists the colours in the introduction', () => {
    expect(productIntro(product)).toContain('Colours: black and ivory. The trade price is £13.70 a piece.');
  });
});
