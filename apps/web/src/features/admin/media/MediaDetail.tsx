'use client';

import { useState } from 'react';
import { Badge, Button, Callout, Drawer, DrawerBody, DrawerFooter, DrawerHeader, Icon, IconButton, useToast } from '@/components/admin';
import { ConfirmDialog } from '@/components/admin/forms/ConfirmDialog';
import { MediaThumb, mediaKindLabel } from '@/components/admin/media/MediaThumb';
import { ResponsiveImage } from '@/components/ui/ResponsiveImage';
import { Skeleton } from '@/components/ui/Skeleton';
import { useAssignMediaMutation, useDeleteMediaMutation, useGetMediaUsageQuery, useRetryMediaMutation, useSetImageOriginMutation, useUnlinkMediaMutation } from '@/store/admin/mediaApi';
import { errorMessage } from '@/store/baseApi';
import type { Media } from '@/types/api';
import { formatBytes, formatDateTime } from '../shared/format';
import { AssignFields } from './AssignFields';
import { colourParam, EMPTY_ASSIGN, isComplete, type AssignValue } from './assignHelpers';
import { isLowRes, type MediaUsageDetail, type MediaWithUsage } from './libraryTypes';
import type { Notify } from './notify';
import { ReplaceFileButton } from './ReplaceFileButton';
import { UsageRow } from './UsageRow';

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-ink-mute">{label}</dt>
      <dd className="m-0 break-words font-medium">{children}</dd>
    </>
  );
}

function Preview({ media }: { media: Media }) {
  if (media.type === 'image' && media.status === 'ready') {
    return (
      <div className="overflow-hidden rounded-xl bg-sand-200">
        <ResponsiveImage media={media} alt={media.originalName ?? ''} sizes="560px" className="mx-auto max-h-[420px] w-auto object-contain" />
      </div>
    );
  }
  if (media.type === 'video' && media.url) {
    return <video src={media.url} poster={media.posterUrl ?? undefined} controls preload="metadata" className="max-h-[360px] w-full rounded-xl bg-night-900" />;
  }
  return (
    <div className="aspect-[4/3] max-h-[260px] overflow-hidden rounded-xl">
      <MediaThumb media={media} />
    </div>
  );
}

/** "Also used on": the places outside products that show this file. */
function OtherUses({ usage }: { usage: MediaUsageDetail }) {
  const places = [
    ...usage.categories.map((c) => `Category ${c.name}`),
    ...usage.collections.map((c) => `Collection ${c.name}`),
    ...usage.blocks.map((b) => `Home page: ${b}`),
    ...(usage.settings ? ['Settings (line sheet)'] : []),
  ];
  if (places.length === 0) return null;
  return (
    <p className="text-[13px] text-ink-soft">
      <span className="font-semibold text-ink">Also used on:</span> {places.join(' · ')}
    </p>
  );
}

interface MediaDetailProps {
  media: MediaWithUsage | null;
  onClose: () => void;
  notify: Notify;
}

/** One file in detail: preview, where it is used (and editing that), replacing it, retry and delete. */
export function MediaDetail({ media, onClose, notify }: MediaDetailProps) {
  const toast = useToast();
  const [retry, { isLoading: retrying }] = useRetryMediaMutation();
  const [remove, { isLoading: removing }] = useDeleteMediaMutation();
  const [assign, { isLoading: assigning }] = useAssignMediaMutation();
  const [unlink] = useUnlinkMediaMutation();
  const [setOrigin, { isLoading: marking }] = useSetImageOriginMutation();
  const usage = useGetMediaUsageQuery(media?.id ?? '', { skip: !media });
  const [confirming, setConfirming] = useState(false);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [target, setTarget] = useState<AssignValue>(EMPTY_ASSIGN);

  async function copyLink() {
    if (!media?.url) return;
    try {
      await navigator.clipboard.writeText(new URL(media.url, window.location.origin).toString());
      toast('Link copied');
    } catch {
      toast('Your browser would not copy the link', 'error');
    }
  }

  async function retryProcessing() {
    if (!media) return;
    try {
      await retry(media.id).unwrap();
      toast('Processing again');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function addToProduct() {
    if (!media || !isComplete(target)) return;
    const productId = target.productId;
    try {
      const result = await assign({ mediaIds: [media.id], productId, colourId: colourParam(target.colourId) }).unwrap();
      notify(`Added to ${result.product.name}`, async () => {
        await unlink({ mediaId: media.id, productId }).unwrap();
      });
      setTarget(EMPTY_ASSIGN);
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function markAi(isEnhanced: boolean) {
    if (!media) return;
    try {
      await setOrigin({ id: media.id, isEnhanced }).unwrap();
      toast(isEnhanced ? 'Marked as enhanced' : 'Marked as a real photo');
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function confirmDelete() {
    if (!media) return;
    try {
      await remove(media.id).unwrap();
      toast('File deleted');
      setConfirming(false);
      onClose();
    } catch (err) {
      // The API refuses while a product, category or page still uses the file, and says where.
      setBlocked(errorMessage(err));
      setConfirming(false);
    }
  }

  const products = usage.data?.products ?? media?.usage.products ?? [];
  const lowRes = media ? isLowRes(media) : false;

  return (
    <>
      <Drawer open={media !== null} onClose={onClose} label="File details">
        {media && (
          <>
            <DrawerHeader className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate font-display text-xl">{media.originalName ?? 'Untitled file'}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-ink-soft">
                  {mediaKindLabel(media.type)}
                  <Badge tone={media.status}>{media.status[0]!.toUpperCase() + media.status.slice(1)}</Badge>
                  {lowRes && (
                    <span className="rounded-full bg-[#fbe3dc] px-2 py-0.5 text-[11px] font-semibold text-admin-danger">
                      Low resolution · {media.width}×{media.height}
                    </span>
                  )}
                </div>
              </div>
              <IconButton aria-label="Close" onClick={onClose}>
                <Icon name="x" />
              </IconButton>
            </DrawerHeader>
            <DrawerBody className="space-y-5">
              <Preview media={media} />
              {media.type === 'image' && (
                <div>
                  <ReplaceFileButton media={media} />
                </div>
              )}
              {media.type === 'image' && (
                <label className="flex items-start gap-2.5 rounded-xl border border-admin-line bg-white px-3 py-2.5 text-[13.5px]">
                  <input type="checkbox" className="mt-1 h-4 w-4" checked={media.isEnhanced} disabled={marking} onChange={(e) => void markAi(e.target.checked)} />
                  <span>
                    <b>AI enhanced image</b>
                    <span className="block text-ink-soft">The website shows “{media.isEnhanced ? 'AI enhanced image' : 'Real photo'}” on this picture.</span>
                  </span>
                </label>
              )}
              {media.status === 'failed' && <Callout tone="error">{media.error ?? 'Processing failed.'} You can try again, or delete the file and upload a fresh copy.</Callout>}
              {blocked && <Callout tone="warn">{blocked}</Callout>}
              <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-[13.5px]">
                <Row label="File size">{formatBytes(media.bytes)}</Row>
                {media.width && media.height && (
                  <Row label="Dimensions">
                    {media.width} × {media.height} px
                  </Row>
                )}
                {media.durationSec !== null && <Row label="Length">{media.durationSec} s</Row>}
                <Row label="Type">{media.mime}</Row>
                <Row label="Uploaded">{formatDateTime(media.createdAt)}</Row>
                {media.url && (
                  <Row label="Public link">
                    <button type="button" onClick={copyLink} className="inline-flex items-center gap-1.5 text-terracotta-600 underline">
                      <Icon name="copy" className="h-4 w-4" />
                      Copy link
                    </button>
                  </Row>
                )}
              </dl>

              <section aria-labelledby="used-in">
                <h3 id="used-in" className="mb-2.5 text-[12px] font-semibold uppercase tracking-[.14em] text-ink-soft">
                  Used in
                </h3>
                {usage.isLoading ? (
                  <Skeleton className="h-32 rounded-xl" />
                ) : products.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-sand-400 bg-sand-50 px-3 py-4 text-[13.5px] text-ink-soft">Not on any product yet. Add it below.</p>
                ) : (
                  <ul className="space-y-2.5">
                    {products.map((u) => (
                      <UsageRow key={u.productId} mediaId={media.id} usage={u} takenProductIds={products.map((p) => p.productId)} notify={notify} />
                    ))}
                  </ul>
                )}
                {usage.data && <div className="mt-3"><OtherUses usage={usage.data} /></div>}
              </section>

              <section aria-labelledby="add-to">
                <h3 id="add-to" className="mb-2.5 text-[12px] font-semibold uppercase tracking-[.14em] text-ink-soft">
                  Add to another product
                </h3>
                <AssignFields value={target} onChange={setTarget} layout="stack" disabledProductIds={products.map((p) => p.productId)} />
                <Button variant="primary" className="mt-3" disabled={!isComplete(target) || assigning} onClick={() => void addToProduct()}>
                  <Icon name="plus" className="h-4 w-4" />
                  Add
                </Button>
              </section>
            </DrawerBody>
            <DrawerFooter>
              {media.status === 'failed' && (
                <Button onClick={retryProcessing} disabled={retrying}>
                  <Icon name="refresh" />
                  Try again
                </Button>
              )}
              <Button
                variant="danger"
                className="ml-auto"
                onClick={() => {
                  setBlocked(null);
                  setConfirming(true);
                }}
              >
                <Icon name="trash" />
                Delete
              </Button>
            </DrawerFooter>
          </>
        )}
      </Drawer>
      <ConfirmDialog
        open={confirming}
        title="Delete this file?"
        message="It is removed from storage for good. If a product or page uses it, the delete is refused and you are told where."
        confirmLabel="Delete file"
        danger
        busy={removing}
        onCancel={() => setConfirming(false)}
        onConfirm={confirmDelete}
      />
    </>
  );
}
