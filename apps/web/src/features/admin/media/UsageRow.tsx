'use client';

import { useEffect, useState } from 'react';
import { Button, Icon, Input, Select, useToast } from '@/components/admin';
import { useAdminDispatch } from '@/store/admin/hooks';
import { useAssignMediaMutation, useMoveMediaMutation, usePatchMediaUsageMutation, useUnlinkMediaMutation } from '@/store/admin/mediaApi';
import { productsApi, useGetProductQuery } from '@/store/admin/productsApi';
import { errorMessage } from '@/store/baseApi';
import { colourParam } from './assignHelpers';
import { NO_COLOUR, type UsageProduct } from './libraryTypes';
import type { Notify } from './notify';
import { useCatalogue } from './useCatalogue';

interface UsageRowProps {
  mediaId: string;
  usage: UsageProduct;
  /** Products this photo is already on, so a second row cannot be moved onto the same one. */
  takenProductIds: readonly string[];
  notify: Notify;
}

/**
 * One product a photo is on. Everything is editable in place: pick another
 * product to move the photo, pick another colour to re-tag it, edit its alt
 * text, or remove it. Each change saves straight away and can be undone.
 */
export function UsageRow({ mediaId, usage, takenProductIds, notify }: UsageRowProps) {
  const toast = useToast();
  const dispatch = useAdminDispatch();
  const { categories, products } = useCatalogue();
  const product = useGetProductQuery(usage.productId);
  const [patch, { isLoading: patching }] = usePatchMediaUsageMutation();
  const [move, { isLoading: moving }] = useMoveMediaMutation();
  const [unlink, { isLoading: removing }] = useUnlinkMediaMutation();
  const [assign] = useAssignMediaMutation();
  const [alt, setAlt] = useState(usage.alt);
  const busy = patching || moving || removing;

  // A change made elsewhere (another row, an undo) should show up here.
  useEffect(() => setAlt(usage.alt), [usage.alt]);

  const colourOptions = product.data?.colours ?? [];
  const colourValue = usage.colourId ?? NO_COLOUR;

  async function changeColour(next: string) {
    const previous = usage.colourId;
    try {
      await patch({ mediaId, productId: usage.productId, body: { colourId: colourParam(next) } }).unwrap();
      const name = next === NO_COLOUR ? 'General photo' : (colourOptions.find((c) => c.id === next)?.name ?? 'colour');
      notify(`Colour changed to ${name}`, async () => {
        await patch({ mediaId, productId: usage.productId, body: { colourId: previous } }).unwrap();
      });
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function changeProduct(toProductId: string) {
    try {
      // Keep the colour when the new product has one with the same name; otherwise it becomes a general photo.
      const target = await dispatch(productsApi.endpoints.getProduct.initiate(toProductId)).unwrap();
      const same = usage.colourName ? target.colours.find((c) => c.name.trim().toLowerCase() === usage.colourName!.trim().toLowerCase()) : undefined;
      await move({ mediaId, fromProductId: usage.productId, toProductId, colourId: same?.id ?? null }).unwrap();
      notify(`Moved to ${target.name} · ${same ? same.name : 'General photo'}`, async () => {
        await move({ mediaId, fromProductId: toProductId, toProductId: usage.productId, colourId: usage.colourId }).unwrap();
      });
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function saveAlt() {
    const next = alt.trim();
    if (next === usage.alt) return;
    if (!next) {
      setAlt(usage.alt);
      toast('Alt text cannot be empty. It describes the photo for people who cannot see it', 'error');
      return;
    }
    try {
      await patch({ mediaId, productId: usage.productId, body: { alt: next } }).unwrap();
      toast('Alt text saved');
    } catch (err) {
      setAlt(usage.alt);
      toast(errorMessage(err), 'error');
    }
  }

  async function makeCover() {
    try {
      await patch({ mediaId, productId: usage.productId, body: { cover: true } }).unwrap();
      toast(`Now the cover photo of ${usage.productName}`);
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function remove() {
    try {
      await unlink({ mediaId, productId: usage.productId }).unwrap();
      notify(`Removed from ${usage.productName}`, async () => {
        await assign({ mediaIds: [mediaId], productId: usage.productId, colourId: usage.colourId }).unwrap();
      });
    } catch (err) {
      // Taking the last photo off a live product is refused, and the message says why.
      toast(errorMessage(err), 'error');
    }
  }

  return (
    <li className="space-y-2.5 rounded-xl border border-admin-line bg-white p-3">
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div>
          <label htmlFor={`prod-${usage.productId}`} className="mb-1 block text-[12px] font-semibold text-ink-soft">
            Product
          </label>
          <Select id={`prod-${usage.productId}`} value={usage.productId} disabled={busy} onChange={(e) => void changeProduct(e.target.value)}>
            {categories.map((c) => (
              <optgroup key={c.id} label={c.name}>
                {products
                  .filter((p) => p.categoryId === c.id)
                  .map((p) => (
                    <option key={p.id} value={p.id} disabled={p.id !== usage.productId && takenProductIds.includes(p.id)}>
                      {p.name}
                    </option>
                  ))}
              </optgroup>
            ))}
            {/* Shown while the catalogue loads, or for a product outside the categories above. */}
            {!products.some((p) => p.id === usage.productId) && <option value={usage.productId}>{usage.productName}</option>}
          </Select>
        </div>
        <div>
          <label htmlFor={`col-${usage.productId}`} className="mb-1 block text-[12px] font-semibold text-ink-soft">
            Colour
          </label>
          <Select id={`col-${usage.productId}`} value={colourValue} disabled={busy || product.isFetching} onChange={(e) => void changeColour(e.target.value)}>
            <option value={NO_COLOUR}>General photo (no colour)</option>
            {colourOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div>
        <label htmlFor={`alt-${usage.productId}`} className="mb-1 block text-[12px] font-semibold text-ink-soft">
          Alt text
        </label>
        <Input id={`alt-${usage.productId}`} value={alt} disabled={busy} onChange={(e) => setAlt(e.target.value)} onBlur={() => void saveAlt()} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
      </div>

      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void makeCover()}>
          Make cover photo
        </Button>
        <Button size="sm" variant="danger" disabled={busy} onClick={() => void remove()}>
          <Icon name="trash" className="h-4 w-4" />
          Remove
        </Button>
      </div>
    </li>
  );
}
