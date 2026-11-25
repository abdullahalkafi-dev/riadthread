import type { Types } from 'mongoose';
import type { MediaUsageDetail, MediaUsageProduct, MediaUsageSummary } from '@riad/shared';
import { ContentBlock } from '../cms/cms.model';
import { Product, type ProductDoc } from '../product/product.model';
import { Settings } from '../settings/settings.model';
import { Category, Collection } from '../taxonomy/taxonomy.model';

/**
 * Where is a file used? These helpers answer for many files at once with a fixed
 * number of queries, so a library page of 50 photos costs the same as one photo.
 * They read the models only (never the product service), which keeps the media
 * module free of circular imports.
 */

type ProductForUsage = Pick<ProductDoc, '_id' | 'name' | 'categoryId' | 'colours' | 'media'>;

const str = (v: Types.ObjectId | string | null | undefined) => (v ? String(v) : null);

/** Builds the "placed on this product" line for one photo entry. */
export function linkItem(
  product: Pick<ProductDoc, '_id' | 'name' | 'colours'>,
  categoryName: string | null,
  entry: { colourId: Types.ObjectId | string | null; alt: string },
): MediaUsageProduct {
  const colourId = str(entry.colourId);
  const colour = colourId ? product.colours.find((c) => String(c._id) === colourId) : undefined;
  return {
    productId: String(product._id),
    productName: product.name,
    categoryName,
    colourId,
    colourName: colour?.name ?? null,
    alt: entry.alt ?? '',
  };
}

/** Every media id that is used somewhere on the website, from six distinct() lookups. */
export async function referencedIds(): Promise<string[]> {
  const lists = await Promise.all([
    Product.distinct('media.mediaId'),
    Product.distinct('colours.swatchMediaId'),
    Category.distinct('imageMediaId'),
    Collection.distinct('imageMediaId'),
    ContentBlock.distinct('mediaRefs'),
    Settings.distinct('lineSheet.mediaId'),
  ]);
  const ids = new Set<string>();
  for (const list of lists) for (const v of list as Array<Types.ObjectId | null>) if (v) ids.add(String(v));
  return [...ids];
}

/** Photos placed on a product, or on any product of a category. */
export async function placedMediaIds(filter: { productId?: string | undefined; categoryId?: string | undefined }): Promise<string[]> {
  const products = (await Product.find(filter.productId ? { _id: filter.productId } : { categoryId: filter.categoryId })
    .select('media.mediaId')
    .lean()) as unknown as Array<Pick<ProductDoc, 'media'>>;
  return [...new Set(products.flatMap((p) => p.media.map((m) => String(m.mediaId))))];
}

async function categoryNames(products: Array<Pick<ProductDoc, 'categoryId'>>): Promise<Map<string, string>> {
  // Always one query, even with no products, so the number of queries never depends on the data.
  const ids = [...new Set(products.map((p) => String(p.categoryId)))];
  const rows = await Category.find({ _id: { $in: ids } }).select('name').lean();
  return new Map(rows.map((c) => [String(c._id), c.name]));
}

/** Usage for a page of files: the products they are placed on, plus a count of every other use. */
export async function usageSummaries(ids: string[]): Promise<Map<string, MediaUsageSummary>> {
  const out = new Map<string, MediaUsageSummary>(ids.map((id) => [id, { products: [], otherCount: 0 }]));
  if (ids.length === 0) return out;

  const [products, categories, collections, blocks, settings] = await Promise.all([
    Product.find({ $or: [{ 'media.mediaId': { $in: ids } }, { 'colours.swatchMediaId': { $in: ids } }] })
      .select('name categoryId colours media')
      .lean() as unknown as Promise<ProductForUsage[]>,
    Category.find({ imageMediaId: { $in: ids } }).select('imageMediaId').lean(),
    Collection.find({ imageMediaId: { $in: ids } }).select('imageMediaId').lean(),
    ContentBlock.find({ mediaRefs: { $in: ids } }).select('mediaRefs').lean(),
    Settings.find({ 'lineSheet.mediaId': { $in: ids } }).select('lineSheet.mediaId').lean(),
  ]);
  const names = await categoryNames(products);
  const wanted = new Set(ids);
  const other = (id: string | null) => {
    if (id && wanted.has(id)) out.get(id)!.otherCount++;
  };

  for (const p of products) {
    const category = names.get(String(p.categoryId)) ?? null;
    for (const m of p.media) {
      const id = String(m.mediaId);
      if (wanted.has(id)) out.get(id)!.products.push(linkItem(p, category, m));
    }
    for (const c of p.colours) other(str(c.swatchMediaId));
  }
  for (const c of [...categories, ...collections]) other(str(c.imageMediaId));
  for (const b of blocks) for (const id of b.mediaRefs ?? []) other(str(id));
  for (const s of settings) other(str((s as { lineSheet?: { mediaId?: Types.ObjectId | null } }).lineSheet?.mediaId));
  return out;
}

/** Everything that uses one file, for the detail panel. */
export async function usageDetail(id: string): Promise<MediaUsageDetail> {
  const [products, categories, collections, blocks, settings] = await Promise.all([
    Product.find({ $or: [{ 'media.mediaId': id }, { 'colours.swatchMediaId': id }] })
      .select('name categoryId colours media')
      .lean() as unknown as Promise<ProductForUsage[]>,
    Category.find({ imageMediaId: id }).select('name').lean(),
    Collection.find({ imageMediaId: id }).select('name').lean(),
    ContentBlock.find({ mediaRefs: id }).select('type key').lean(),
    Settings.exists({ 'lineSheet.mediaId': id }),
  ]);
  const names = await categoryNames(products);

  return {
    products: products.flatMap((p) =>
      p.media.filter((m) => String(m.mediaId) === id).map((m) => linkItem(p, names.get(String(p.categoryId)) ?? null, m)),
    ),
    swatches: products.flatMap((p) =>
      p.colours.filter((c) => str(c.swatchMediaId) === id).map((c) => ({ productId: String(p._id), productName: p.name, colourName: c.name })),
    ),
    categories: categories.map((c) => ({ id: String(c._id), name: c.name })),
    collections: collections.map((c) => ({ id: String(c._id), name: c.name })),
    blocks: blocks.map((b) => b.key),
    settings: !!settings,
  };
}
