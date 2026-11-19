import type { Types } from 'mongoose';
import type { ProductStatsQuery } from '@riad/shared';
import { cached, CACHE_TAGS } from '../../lib/cache';
import { Enquiry } from '../enquiry/enquiry.model';
import type { MediaDto } from '../media/media.dto';
import { loadMedia } from '../media/media.service';
import { Product } from '../product/product.model';
import { TrackingEvent } from '../tracking/event.model';

const DAY_MS = 86_400_000;

/** The event types that make up the per-product figures. */
const COUNTED = ['product_view', 'card_click', 'list_add', 'whatsapp_click'] as const;
type Counted = (typeof COUNTED)[number];

export interface ProductStatsRow {
  id: string;
  name: string;
  code: string;
  slug: string;
  cover: MediaDto | null;
  views: number;
  /** Distinct visitors who viewed the product page or its quick view. */
  uniqueVisitors: number;
  cardClicks: number;
  listAdds: number;
  whatsappClicks: number;
  /** Enquiries in the period that contain this product. */
  enquiries: number;
  /** Enquiries divided by unique visitors; null while nobody viewed it. */
  conversion: number | null;
}

export interface ProductStats {
  period: { from: string; to: string; days: number };
  totals: {
    views: number;
    uniqueVisitors: number;
    cardClicks: number;
    listAdds: number;
    whatsappClicks: number;
    enquiries: number;
  };
  items: ProductStatsRow[];
}

interface EventGroup {
  _id: { p: Types.ObjectId; t: Counted };
  events: number;
  visitors: number;
}
interface EventFacets {
  perProduct: EventGroup[];
  allVisitors: Array<{ n: number }>;
}

const blank = () => ({ views: 0, uniqueVisitors: 0, cardClicks: 0, listAdds: 0, whatsappClicks: 0, enquiries: 0 });
type Figures = ReturnType<typeof blank>;

const SORT_KEY: Record<ProductStatsQuery['sort'], keyof Figures> = {
  views: 'views',
  visitors: 'uniqueVisitors',
  enquiries: 'enquiries',
};

/**
 * Per-product figures for the dashboard, in a fixed number of queries however
 * many products there are: events (1), enquiries (1), products (1), media (1).
 *
 * Only visitors who accepted tracking send events, so these counts describe
 * that group and not all traffic. Unique visitors are anonymous tokens, so one
 * person on two browsers counts twice.
 */
async function load({ days, limit, sort }: ProductStatsQuery): Promise<ProductStats> {
  const to = new Date();
  const from = new Date(to.getTime() - days * DAY_MS);

  const [eventFacets, enquiryRows] = await Promise.all([
    TrackingEvent.aggregate<EventFacets>([
      { $match: { productId: { $exists: true }, type: { $in: COUNTED }, at: { $gte: from } } },
      // First stage: one row per product, type and visitor, so the second stage can count distinct visitors.
      { $group: { _id: { p: '$productId', t: '$type', v: '$visitorId' }, n: { $sum: 1 } } },
      {
        $facet: {
          perProduct: [
            { $group: { _id: { p: '$_id.p', t: '$_id.t' }, events: { $sum: '$n' }, visitors: { $sum: 1 } } },
          ],
          // Distinct visitors across every product, which the per-product rows cannot be summed to.
          allVisitors: [{ $match: { '_id.t': 'product_view' } }, { $group: { _id: '$_id.v' } }, { $count: 'n' }],
        },
      },
    ]),
    // A product on two lines of one enquiry (two colours) still counts that enquiry once.
    Enquiry.aggregate<{ _id: Types.ObjectId; n: number }>([
      { $match: { createdAt: { $gte: from }, status: { $ne: 'spam' }, 'items.productId': { $exists: true } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.productId', enquiries: { $addToSet: '$_id' } } },
      { $project: { n: { $size: '$enquiries' } } },
    ]),
  ]);

  const figures = new Map<string, Figures>();
  const of = (id: string) => {
    let f = figures.get(id);
    if (!f) figures.set(id, (f = blank()));
    return f;
  };
  const facets = eventFacets[0] ?? { perProduct: [], allVisitors: [] };
  for (const g of facets.perProduct) {
    const f = of(String(g._id.p));
    if (g._id.t === 'product_view') {
      f.views = g.events;
      f.uniqueVisitors = g.visitors;
    } else if (g._id.t === 'card_click') f.cardClicks = g.events;
    else if (g._id.t === 'list_add') f.listAdds = g.events;
    else f.whatsappClicks = g.events;
  }
  for (const row of enquiryRows) of(String(row._id)).enquiries = row.n;

  const totals = { ...blank(), uniqueVisitors: facets.allVisitors[0]?.n ?? 0 };
  for (const f of figures.values()) {
    totals.views += f.views;
    totals.cardClicks += f.cardClicks;
    totals.listAdds += f.listAdds;
    totals.whatsappClicks += f.whatsappClicks;
    totals.enquiries += f.enquiries;
  }

  const key = SORT_KEY[sort];
  const ranked = [...figures.entries()]
    .sort(([, a], [, b]) => b[key] - a[key] || b.views - a.views)
    .slice(0, limit);

  const products = ranked.length
    ? await Product.find({ _id: { $in: ranked.map(([id]) => id) } })
        .select('name code slug media')
        .lean()
    : [];
  const media = await loadMedia(products.map((p) => (p.media[0] ? String(p.media[0].mediaId) : null)));
  const byId = new Map(products.map((p) => [String(p._id), p]));

  // Events can outlive a deleted product; those rows have nothing to show and are dropped.
  const items = ranked.flatMap(([id, f]): ProductStatsRow[] => {
    const p = byId.get(id);
    if (!p) return [];
    const cover = p.media[0] ? (media.get(String(p.media[0].mediaId)) ?? null) : null;
    return [
      {
        id,
        name: p.name,
        code: p.code,
        slug: p.slug,
        cover,
        ...f,
        conversion: f.uniqueVisitors > 0 ? Math.round((f.enquiries / f.uniqueVisitors) * 1000) / 1000 : null,
      },
    ];
  });

  return {
    period: { from: from.toISOString(), to: to.toISOString(), days },
    totals,
    items,
  };
}

/** Cached for a minute with the overview figures; the key holds the whole query. */
export const getProductStats = (query: ProductStatsQuery) =>
  cached(CACHE_TAGS.overview, `product-stats:${query.days}:${query.limit}:${query.sort}`, 60, () => load(query));
