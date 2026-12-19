import { describe, expect, it } from 'vitest';
import { createEnquirySchema, formatPieceWeight, formatWeight, isEnhancedFileName, piecesFor, placeNewMedia, productInput, productUpdate, publishChecks, taxonomyUpdate } from './index';

const id = 'a'.repeat(24);

const baseEnquiry = {
  submissionKey: 'key-1234567890-abcdef',
  entryPoint: 'product_page' as const,
  contact: {
    name: 'Aisha Rahman',
    business: 'Al-Noor Boutique',
    email: 'Aisha@Example.com',
    phone: '+44 7700 900142',
  },
  items: [{ productId: id, colour: 'Emerald', sizes: [{ label: 'M', qty: 12 }] }],
};

describe('createEnquirySchema', () => {
  it('accepts a product enquiry without a message and lowercases the email', () => {
    const parsed = createEnquirySchema.parse(baseEnquiry);
    expect(parsed.contact.email).toBe('aisha@example.com');
    expect(parsed.message).toBe('');
  });

  it('requires a message when no products are attached', () => {
    const result = createEnquirySchema.safeParse({ ...baseEnquiry, items: [] });
    expect(result.success).toBe(false);
  });

  it('accepts a phone number copied from WhatsApp, with hidden direction marks or brackets', () => {
    for (const phone of ['\u202a+44 7584 513521\u202c', '(07584) 513521', '07584 513521']) {
      expect(createEnquirySchema.safeParse({ ...baseEnquiry, contact: { ...baseEnquiry.contact, phone } }).success).toBe(true);
    }
    expect(createEnquirySchema.safeParse({ ...baseEnquiry, contact: { ...baseEnquiry.contact, phone: 'call me' } }).success).toBe(false);
  });

  it('rejects a filled honeypot field', () => {
    const result = createEnquirySchema.safeParse({ ...baseEnquiry, website_url: 'http://spam.test' });
    expect(result.success).toBe(false);
  });
});

describe('productInput', () => {
  it('fills sensible defaults for optional sections', () => {
    const parsed = productInput.parse({ name: 'Fez Djellaba', code: 'RT-DJ-104', categoryId: id, collectionId: id });
    expect(parsed.status).toBe('draft');
    expect(parsed.wholesale.priceMode).toBe('hidden');
    expect(parsed.colours).toEqual([]);
  });
});

describe('publishChecks', () => {
  const ready = {
    name: 'Fez Djellaba',
    code: 'RT-DJ-104',
    categoryId: id,
    colours: [{ swatchMediaId: id }],
    sizes: [{ label: 'M' }],
    media: [{ mediaId: id, alt: 'Front view' }],
    wholesale: { price: 37.75, weightGrams: 815 },
  };

  it('passes for a complete product', () => {
    const checks = publishChecks(ready, () => 'image');
    expect(checks.every((c) => c.ok)).toBe(true);
  });

  it('flags a non-image cover, but not a photo without a description', () => {
    const checks = publishChecks({ ...ready, media: [{ mediaId: id, alt: '' }] }, () => 'video');
    expect(checks.find((c) => c.key === 'cover')?.ok).toBe(false);
    expect(publishChecks({ ...ready, media: [{ mediaId: id, alt: '' }] }, () => 'image').every((c) => c.ok)).toBe(true);
  });

  it('needs a price and a weight for one piece', () => {
    expect(publishChecks({ ...ready, wholesale: { price: 0, weightGrams: 815 } }, () => 'image').find((c) => c.key === 'price')?.ok).toBe(false);
    expect(publishChecks({ ...ready, wholesale: { price: 37.75, weightGrams: 0 } }, () => 'image').find((c) => c.key === 'price')?.ok).toBe(false);
  });
});

describe('update schemas', () => {
  it('only contain the keys that were sent, so a PATCH never resets other fields', () => {
    expect(productUpdate.parse({ name: 'Renamed' })).toEqual({ name: 'Renamed' });
    expect(taxonomyUpdate.parse({ isActive: false })).toEqual({ isActive: false });
  });

  it('still validates the keys that are sent', () => {
    expect(productUpdate.safeParse({ code: 'x' }).success).toBe(false);
    expect(productUpdate.safeParse({ status: 'live' }).success).toBe(false);
  });
});

describe('placeNewMedia', () => {
  const file = (name: string) => ({ type: 'image', isEnhanced: isEnhancedFileName(name), name });
  const place = (current: string[], added: string[]) => placeNewMedia(current, added, file);

  it('puts enhanced images first, studio before courtyard, and the real photo last', () => {
    expect(place([], ['a.jpg', 'a__ai-courtyard.png', 'a__ai-studio.png'])).toEqual(['a__ai-studio.png', 'a__ai-courtyard.png', 'a.jpg']);
  });

  it('keeps real photos at the end when more photos are added', () => {
    expect(place(['a__ai-studio.png', 'a.jpg'], ['b.jpg', 'b__ai-studio.png'])).toEqual(['a__ai-studio.png', 'b__ai-studio.png', 'a.jpg', 'b.jpg']);
  });

  it('does not move anything the owner ordered by hand', () => {
    expect(place(['a.jpg', 'a__ai-studio.png'], ['a__ai-courtyard.png'])).toEqual(['a.jpg', 'a__ai-studio.png', 'a__ai-courtyard.png']);
  });
});

describe('weights', () => {
  it('shows grams under a kilo and kilos above', () => {
    expect(formatWeight(360)).toBe('360 g');
    expect(formatWeight(14_240)).toBe('14.2 kg');
    expect(formatWeight(20_000)).toBe('20 kg');
    expect(formatPieceWeight(1048)).toBe('1,048 g');
  });

  it('counts the pieces needed to reach a weight', () => {
    expect(piecesFor(20_000, 822)).toBe(25);
    expect(piecesFor(20_000, 0)).toBe(0);
    expect(piecesFor(0, 822)).toBe(0);
  });
});
