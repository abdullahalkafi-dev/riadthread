import type { Media, PageMeta } from '@/types/api';

/** Photos whose shortest side is below this get a "Low resolution" tag. Nothing is ever blocked for size. */
export const LOW_RES_PX = 1000;

/** The "General photo (no colour)" choice in a colour dropdown. The API receives `null` for it. */
export const NO_COLOUR = 'none';

export const isLowRes = (m: Pick<Media, 'type' | 'width' | 'height'>) =>
  m.type === 'image' && m.width !== null && m.height !== null && Math.min(m.width, m.height) < LOW_RES_PX;

/** One product a photo is attached to, and how. */
export interface UsageProduct {
  productId: string;
  productName: string;
  categoryName: string;
  colourId: string | null;
  colourName: string | null;
  alt: string;
}

/** What the library list knows about each photo, without a request per row. */
export interface UsageSummary {
  products: UsageProduct[];
  /** Uses outside products: categories, collections, home page blocks, settings. */
  otherCount: number;
}

export type MediaWithUsage = Media & { usage: UsageSummary };

export interface MediaCounts {
  all: number;
  unused: number;
  used: number;
  lowRes: number;
}

export type MediaUse = 'all' | 'unused' | 'used';

export interface MediaList {
  items: MediaWithUsage[];
  meta: PageMeta & { counts: MediaCounts };
}

/** Everything that uses one photo, for the detail panel. */
export interface MediaUsageDetail {
  products: UsageProduct[];
  categories: Array<{ id: string; name: string }>;
  collections: Array<{ id: string; name: string }>;
  blocks: string[];
  settings: boolean;
}

export interface AssignBody {
  mediaIds: string[];
  productId: string;
  colourId: string | null;
  cover?: boolean;
}
export interface AssignResult {
  assigned: number;
  updated: number;
  product: { id: string; name: string };
}

export interface UsagePatch {
  colourId?: string | null;
  alt?: string;
  cover?: boolean;
}
