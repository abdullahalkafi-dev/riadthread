import { placeNewMedia, type AssignMediaInput, type AssignMediaResult, type MediaUsageProduct, type MoveMediaInput, type UpdateProductLinkInput } from '@riad/shared';
import { AppError } from '../../utils/AppError';
import { rewriteMedia, type MediaEntry } from '../product/product.service';
import type { ProductDoc } from '../product/product.model';
import { Category } from '../taxonomy/taxonomy.model';
import { loadMedia } from './media.service';
import { linkItem, placedMediaIds } from './media.usage';

/**
 * Placing photos on products from the media library. Every change goes through the
 * product service's rewriteMedia, so colours are validated, a published product keeps
 * passing its publish checks, and the caches refresh exactly as for any product edit.
 */

const altFor = (productName: string, colourName: string | null) => (colourName ? `${productName} in ${colourName}` : productName);

const colourNameOf = (product: ProductDoc, colourId: string | null) =>
  colourId ? (product.colours.find((c) => String(c._id) === colourId)?.name ?? null) : null;

const unknownColour = () =>
  AppError.badRequest('That colour does not belong to this product', [{ path: 'body.colourId', message: 'Unknown colour' }]);

/**
 * The alt text after a colour change. Text the owner wrote is kept; text that was
 * generated from the old colour ("Product in Blue") follows the new colour.
 */
function altAfterColourChange(product: ProductDoc, entry: MediaEntry, newColourId: string | null): string {
  const generated = altFor(product.name, colourNameOf(product, entry.colourId));
  return !entry.alt.trim() || entry.alt === generated ? altFor(product.name, colourNameOf(product, newColourId)) : entry.alt;
}

const notOnProduct = () => AppError.notFound('That photo is not placed on this product');

async function toUsageItem(product: ProductDoc, mediaId: string): Promise<MediaUsageProduct> {
  const entry = product.media.find((m) => String(m.mediaId) === mediaId);
  if (!entry) throw notOnProduct();
  const category = await Category.findById(product.categoryId).select('name').lean();
  return linkItem(product, category?.name ?? null, entry);
}

/** Puts one entry first, which makes it the cover and the card's main image. */
function moveToFront(list: MediaEntry[], mediaId: string): MediaEntry[] {
  const i = list.findIndex((m) => m.mediaId === mediaId);
  if (i <= 0) return list;
  const next = [...list];
  const [entry] = next.splice(i, 1);
  return [entry!, ...next];
}

/** Places photos on a product. A photo already on it only changes colour, it is never duplicated. */
export async function assignMedia(input: AssignMediaInput): Promise<AssignMediaResult> {
  const ids = [...new Set(input.mediaIds)];
  const found = await loadMedia(ids);
  const missing = ids.find((id) => !found.has(id));
  if (missing) {
    throw AppError.badRequest('One of the chosen files no longer exists', [{ path: 'body.mediaIds', message: `Unknown file ${missing}` }]);
  }
  if (ids.some((id) => !['image', 'video'].includes(found.get(id)!.type))) {
    throw AppError.unprocessable('Only photos and videos can be placed on a product');
  }

  // Needed to keep enhanced images ahead of the real photos already on the product.
  const known = new Map([...found, ...(await loadMedia(await placedMediaIds({ productId: input.productId })))]);
  const describe = (m: MediaEntry) => {
    const file = known.get(m.mediaId);
    return file ? { type: file.type, isEnhanced: file.isEnhanced, name: file.originalName ?? '' } : null;
  };

  let assigned = 0;
  let updated = 0;
  const product = await rewriteMedia(input.productId, (current, p) => {
    if (input.colourId && !colourNameOf(p, input.colourId)) throw unknownColour();
    const alt = altFor(p.name, colourNameOf(p, input.colourId));
    let next = [...current];
    const added: MediaEntry[] = [];
    for (const id of ids) {
      const at = next.findIndex((m) => m.mediaId === id);
      if (at < 0) {
        added.push({ mediaId: id, colourId: input.colourId, alt });
        assigned++;
      } else if (next[at]!.colourId !== input.colourId) {
        next[at] = { ...next[at]!, colourId: input.colourId, alt: altAfterColourChange(p, next[at]!, input.colourId) };
        updated++;
      }
    }
    next = placeNewMedia(next, added, describe);
    if (input.cover) next = moveToFront(next, added[0] ? placeNewMedia([], added, describe)[0]!.mediaId : ids[0]!);
    return next;
  });
  return { assigned, updated, product: { id: String(product._id), name: product.name } };
}

/** Changes the colour tag, alt text or cover position of a photo on a product, without removing it. */
export async function updateProductLink(mediaId: string, productId: string, patch: UpdateProductLinkInput): Promise<MediaUsageProduct> {
  const product = await rewriteMedia(productId, (current, p) => {
    const at = current.findIndex((m) => m.mediaId === mediaId);
    if (at < 0) throw notOnProduct();
    if (patch.colourId && !colourNameOf(p, patch.colourId)) throw unknownColour();

    let next = [...current];
    const entry = next[at]!;
    const colourId = patch.colourId === undefined ? entry.colourId : patch.colourId;
    const alt = patch.alt ?? (colourId !== entry.colourId ? altAfterColourChange(p, entry, colourId) : entry.alt);
    next[at] = { ...entry, colourId, alt };
    if (patch.cover) next = moveToFront(next, mediaId);
    return next;
  });
  return toUsageItem(product, mediaId);
}

/** Takes a photo off a product. The file stays in the library. */
export async function removeProductLink(mediaId: string, productId: string): Promise<void> {
  await rewriteMedia(productId, (current) => {
    if (!current.some((m) => m.mediaId === mediaId)) throw notOnProduct();
    return current.filter((m) => m.mediaId !== mediaId);
  });
}

/**
 * Moves a photo from one product to another. The new product gets it first, then the old
 * one lets go, so the photo is never without a home. If the second step is refused (for
 * example it would leave a published product without a cover), the first is undone.
 */
export async function moveMedia(mediaId: string, input: MoveMediaInput): Promise<MediaUsageProduct> {
  if (input.fromProductId === input.toProductId) return updateProductLink(mediaId, input.toProductId, { colourId: input.colourId });

  // Remembers how the photo looked on the target product, so a failed move can put it back.
  const prior: { entry: MediaEntry | null } = { entry: null };
  const target = await rewriteMedia(input.toProductId, (current, p) => {
    if (input.colourId && !colourNameOf(p, input.colourId)) throw unknownColour();
    prior.entry = current.find((m) => m.mediaId === mediaId) ?? null;
    const alt = altFor(p.name, colourNameOf(p, input.colourId));
    const entry: MediaEntry = { mediaId, colourId: input.colourId, alt };
    return prior.entry ? current.map((m) => (m.mediaId === mediaId ? { ...entry, alt: altAfterColourChange(p, m, input.colourId) } : m)) : [...current, entry];
  });

  try {
    await removeProductLink(mediaId, input.fromProductId);
  } catch (err) {
    const previous = prior.entry;
    await rewriteMedia(input.toProductId, (current) =>
      previous ? current.map((m) => (m.mediaId === mediaId ? previous : m)) : current.filter((m) => m.mediaId !== mediaId),
    ).catch(() => undefined);
    throw err;
  }
  return toUsageItem(target, mediaId);
}
