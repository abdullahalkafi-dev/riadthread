import { z } from 'zod';
import { MEDIA_STATUSES, MEDIA_TYPES } from '../constants';
import { objectId, paginationQuery } from './common';

/* ------------------------------------------------------------------ */
/* Media library: list filters, assigning photos to products          */
/* ------------------------------------------------------------------ */

/** "used" means placed anywhere on the website: products, swatches, category images, content blocks, the line sheet. */
export const MEDIA_USE_FILTERS = ['all', 'unused', 'used'] as const;
export type MediaUseFilter = (typeof MEDIA_USE_FILTERS)[number];

export const mediaListQuery = paginationQuery.extend({
  type: z.enum(MEDIA_TYPES).optional(),
  status: z.enum(MEDIA_STATUSES).optional(),
  q: z.string().trim().max(80).optional(),
  use: z.enum(MEDIA_USE_FILTERS).default('all'),
  /** Photos placed on this product. */
  productId: objectId.optional(),
  /** Photos placed on any product of this category. */
  categoryId: objectId.optional(),
  /** "true" keeps only images whose shorter side is below LOW_RESOLUTION_SHORT_SIDE. */
  lowRes: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
});
export type MediaListQuery = z.infer<typeof mediaListQuery>;

export const mediaProductParams = z.object({ id: objectId, productId: objectId });

/** Places photos on one product, optionally tagged with one of its colours. */
export const assignMediaInput = z.object({
  mediaIds: z.array(objectId).min(1).max(100),
  productId: objectId,
  colourId: objectId.nullable(),
  /** Makes the first chosen photo the product's cover. */
  cover: z.boolean().optional(),
});
export type AssignMediaInput = z.infer<typeof assignMediaInput>;

/** Edits the link between a photo and a product in place. Only the fields that are sent change. */
export const updateProductLinkInput = z.object({
  colourId: objectId.nullable().optional(),
  alt: z.string().trim().max(200).optional(),
  cover: z.boolean().optional(),
});
export type UpdateProductLinkInput = z.infer<typeof updateProductLinkInput>;

/** Moves a photo from one product to another in one step. */
export const moveMediaInput = z.object({
  fromProductId: objectId,
  toProductId: objectId,
  colourId: objectId.nullable(),
});
export type MoveMediaInput = z.infer<typeof moveMediaInput>;

/* ------------------------------------------------------------------ */
/* Response shapes                                                    */
/* ------------------------------------------------------------------ */

/** One product a photo is placed on. */
export interface MediaUsageProduct {
  productId: string;
  productName: string;
  categoryName: string | null;
  colourId: string | null;
  colourName: string | null;
  alt: string;
}

/** Shown on every row of the library. */
export interface MediaUsageSummary {
  products: MediaUsageProduct[];
  /** Other places the file is used: colour swatches, category and collection images, content blocks, the line sheet. */
  otherCount: number;
}

/** Everything that uses one file, for the detail panel. */
export interface MediaUsageDetail {
  products: MediaUsageProduct[];
  /** Products that use the file as a colour swatch. */
  swatches: Array<{ productId: string; productName: string; colourName: string }>;
  categories: Array<{ id: string; name: string }>;
  collections: Array<{ id: string; name: string }>;
  /** Keys of the homepage content blocks that use the file. */
  blocks: string[];
  /** True when it is the trade line sheet. */
  settings: boolean;
}

/** Tab counters, computed over images only and independent of the other filters. */
export interface MediaCounts {
  all: number;
  unused: number;
  used: number;
  lowRes: number;
}

export interface AssignMediaResult {
  assigned: number;
  updated: number;
  product: { id: string; name: string };
}

/* ------------------------------------------------------------------ */
/* Real photos and enhanced images                                    */
/* ------------------------------------------------------------------ */

/** Files named like "name__ai-studio.png" are marked as enhanced when uploaded. */
export const isEnhancedFileName = (name: string): boolean => name.toLowerCase().includes('__ai-');

export const updateMediaInput = z.object({ isEnhanced: z.boolean() });
export type UpdateMediaInput = z.infer<typeof updateMediaInput>;

export interface PlacedFile {
  type: string;
  isEnhanced: boolean;
  name: string;
}

const placeRank = (f: PlacedFile | null) => (!f?.isEnhanced ? 2 : f.name.toLowerCase().includes('__ai-studio') ? 0 : 1);

/**
 * Default order when photos are added to a product: enhanced images go before
 * the real photos, studio first. Real photos stay at the end. Anything the owner
 * has reordered by hand is not touched.
 */
export function placeNewMedia<T>(current: T[], added: T[], describe: (item: T) => PlacedFile | null): T[] {
  const sorted = [...added].sort((a, b) => placeRank(describe(a)) - placeRank(describe(b)));
  const enhanced = sorted.filter((item) => describe(item)?.isEnhanced);
  const rest = sorted.filter((item) => !describe(item)?.isEnhanced);
  let at = current.length;
  while (at > 0) {
    const file = describe(current[at - 1]!);
    if (!file || file.isEnhanced || file.type !== 'image') break;
    at--;
  }
  return [...current.slice(0, at), ...enhanced, ...current.slice(at), ...rest];
}
