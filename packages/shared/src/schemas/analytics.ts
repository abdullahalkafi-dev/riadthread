import { z } from 'zod';

/** What the per-product statistics can be ranked by. */
export const PRODUCT_STATS_SORTS = ['views', 'visitors', 'enquiries'] as const;
export type ProductStatsSort = (typeof PRODUCT_STATS_SORTS)[number];

/** Query of GET /admin/analytics/products. */
export const productStatsQuery = z.object({
  /** Length of the period that ends now. */
  days: z.coerce.number().int().min(1).max(365).default(30),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(PRODUCT_STATS_SORTS).default('views'),
});
export type ProductStatsQuery = z.infer<typeof productStatsQuery>;
