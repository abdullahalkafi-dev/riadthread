'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, CardBody, Chip, EmptyState, Icon, Input, PageHeader, Pagination, QueryError, Select, useToast } from '@/components/admin';
import { UploadDropzone } from '@/components/admin/media/UploadDropzone';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/cn';
import { useAdminDispatch } from '@/store/admin/hooks';
import { mediaApi, useAssignMediaMutation, useListMediaQuery, usePatchMediaUsageMutation, useUnlinkMediaMutation } from '@/store/admin/mediaApi';
import { useGetProductQuery } from '@/store/admin/productsApi';
import { errorMessage } from '@/store/baseApi';
import type { Media } from '@/types/api';
import { useDebounced } from '../shared/useDebounced';
import { colourParam, EMPTY_ASSIGN, isComplete, type AssignValue } from './assignHelpers';
import { NO_COLOUR, type MediaCounts, type MediaWithUsage } from './libraryTypes';
import { MediaDetail } from './MediaDetail';
import type { Notify } from './notify';
import { PhotoCard } from './PhotoCard';
import { QuickAssign } from './QuickAssign';
import { SelectionBar } from './SelectionBar';
import { UndoBar, type Notice } from './UndoBar';
import { useCatalogue } from './useCatalogue';

const PAGE_SIZE = 48;

type View = 'unused' | 'used' | 'all' | 'lowRes';
const TYPES: Array<{ value: '' | Media['type']; label: string }> = [
  { value: '', label: 'All types' },
  { value: 'image', label: 'Photos' },
  { value: 'video', label: 'Videos' },
  { value: 'model', label: '3D models' },
  { value: 'document', label: 'PDFs' },
];

const NO_COUNTS: MediaCounts = { all: 0, unused: 0, used: 0, lowRes: 0 };

/**
 * The media library. New photos wait in "Not used yet" until they are attached to
 * a product, one at a time (Quick-assign), in bulk (tick, choose, add) or from
 * the detail panel. Nothing is ever refused for being small: low-resolution
 * photos are tagged so they can be replaced later.
 */
export function MediaLibrary() {
  const toast = useToast();
  const dispatch = useAdminDispatch();
  const { categories, products } = useCatalogue();

  const [view, setView] = useState<View>('unused');
  const [type, setType] = useState<'' | Media['type']>('');
  const [status, setStatus] = useState<'' | Media['status']>('');
  const [categoryId, setCategoryId] = useState('');
  const [productId, setProductId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());

  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const lastTicked = useRef<string | null>(null);
  const [bulk, setBulk] = useState<AssignValue>(EMPTY_ASSIGN);
  const [opened, setOpened] = useState<MediaWithUsage | null>(null);
  const [quickQueue, setQuickQueue] = useState<MediaWithUsage[] | null>(null);
  const [startingQuick, setStartingQuick] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pollMs, setPollMs] = useState(0);

  const [assign, { isLoading: assigning }] = useAssignMediaMutation();
  const [patchUsage] = usePatchMediaUsageMutation();
  const [unlink] = useUnlinkMediaMutation();
  const bulkProduct = useGetProductQuery(bulk.productId, { skip: !bulk.productId });

  const { data, isLoading, isFetching, isError, error, refetch } = useListMediaQuery(
    {
      page,
      limit: PAGE_SIZE,
      ...(view === 'unused' ? { use: 'unused' as const } : view === 'used' ? { use: 'used' as const } : {}),
      ...(view === 'lowRes' ? { lowRes: true } : {}),
      ...(type ? { type } : {}),
      ...(status ? { status } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(productId ? { productId } : {}),
      ...(q ? { q } : {}),
    },
    { pollingInterval: pollMs },
  );
  const items = useMemo(() => data?.items ?? [], [data]);

  // Keep the last counts on screen while a new page loads, so the tabs do not flicker.
  const lastCounts = useRef<MediaCounts>(NO_COUNTS);
  if (data) lastCounts.current = data.meta.counts;
  const counts = lastCounts.current;

  // While anything is still being processed, check again every few seconds.
  const busyFiles = items.some((m) => m.status === 'processing' || m.replacing === true);
  useEffect(() => setPollMs(busyFiles ? 3000 : 0), [busyFiles]);

  // A tick only means something while its photo is on screen.
  useEffect(() => {
    setSelected((current) => {
      const visible = new Set(items.map((m) => m.id));
      const kept = [...current].filter((id) => visible.has(id));
      return kept.length === current.size ? current : new Set(kept);
    });
  }, [items]);

  const notify: Notify = useCallback(
    (message, undo) => {
      if (undo) setNotice({ id: Date.now(), message, undo });
      else toast(message);
    },
    [toast],
  );

  const shown = opened ? (items.find((m) => m.id === opened.id) ?? opened) : null;
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  function toggle(id: string, range: boolean) {
    // Read the anchor now: the update below runs later, after it has moved on to this photo.
    const anchor = lastTicked.current;
    lastTicked.current = id;
    setSelected((current) => {
      const next = new Set(current);
      const ids = items.map((m) => m.id);
      if (range && anchor && ids.includes(anchor)) {
        const [from, to] = [ids.indexOf(anchor), ids.indexOf(id)].sort((a, b) => a - b);
        ids.slice(from, to! + 1).forEach((x) => next.add(x));
      } else if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function addSelected() {
    if (!isComplete(bulk)) return;
    const chosen = items.filter((m) => selected.has(m.id));
    // Remember how each photo stood on this product, so Undo can put it back exactly.
    const before = chosen.map((m) => ({ id: m.id, link: m.usage.products.find((p) => p.productId === bulk.productId) }));
    const colourName = bulk.colourId === NO_COLOUR ? 'General photo' : (bulkProduct.data?.colours.find((c) => c.id === bulk.colourId)?.name ?? '');
    try {
      const result = await assign({ mediaIds: chosen.map((m) => m.id), productId: bulk.productId, colourId: colourParam(bulk.colourId) }).unwrap();
      setSelected(new Set());
      notify(`Added ${chosen.length} ${chosen.length === 1 ? 'photo' : 'photos'} to ${result.product.name}${colourName ? ` · ${colourName}` : ''}`, async () => {
        // One after another: they all edit the same product, and parallel edits would overwrite each other.
        for (const b of before) {
          if (b.link) await patchUsage({ mediaId: b.id, productId: bulk.productId, body: { colourId: b.link.colourId } }).unwrap();
          else await unlink({ mediaId: b.id, productId: bulk.productId }).unwrap();
        }
      });
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  async function startQuickAssign() {
    setStartingQuick(true);
    try {
      // The queue is every unused photo, not just the page on screen.
      const all: MediaWithUsage[] = [];
      for (let p = 1; ; p++) {
        const res = await dispatch(mediaApi.endpoints.listMedia.initiate({ page: p, limit: 100, use: 'unused', type: 'image', status: 'ready' }, { forceRefetch: true, subscribe: false })).unwrap();
        all.push(...res.items);
        if (p >= res.meta.totalPages) break;
      }
      if (all.length === 0) toast('Nothing to place. Every photo is already on a product');
      else setQuickQueue(all);
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setStartingQuick(false);
    }
  }

  const tabs: Array<{ value: View; label: string; count: number }> = [
    { value: 'unused', label: 'Not used yet', count: counts.unused },
    { value: 'used', label: 'Used', count: counts.used },
    { value: 'all', label: 'All photos', count: counts.all },
    { value: 'lowRes', label: 'Low resolution', count: counts.lowRes },
  ];
  const productsInCategory = products.filter((p) => !categoryId || p.categoryId === categoryId);
  const selecting = selected.size > 0;

  return (
    <>
      <PageHeader
        title="Media library"
        description="Drop all your photos in at once, then connect them to products. Anything not used yet waits in “Not used yet” until you place it."
        actions={
          <Button variant="primary" onClick={() => void startQuickAssign()} disabled={startingQuick || counts.unused === 0}>
            <Icon name="play" className="h-4 w-4" />
            {startingQuick ? 'Getting ready…' : `Quick-assign${counts.unused ? ` ${counts.unused} unused` : ''}`}
          </Button>
        }
      />

      <Card className="mb-4">
        <CardBody className="pt-[18px]">
          <UploadDropzone />
        </CardBody>
      </Card>

      <Card className="mb-4">
        <div className="space-y-2.5 p-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Show">
            {tabs.map((t) => (
              <Chip key={t.value} active={view === t.value} count={t.count} onClick={() => reset(setView)(t.value)}>
                {t.label}
              </Chip>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setProductId('');
                setPage(1);
              }}
              aria-label="Category"
              className="!w-auto min-w-[150px]"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select value={productId} onChange={(e) => reset(setProductId)(e.target.value)} aria-label="Product" className="!w-auto min-w-[150px]">
              <option value="">All products</option>
              {productsInCategory.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Select value={type} onChange={(e) => reset(setType)(e.target.value as '' | Media['type'])} aria-label="File type" className="!w-auto">
              {TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
            <Select value={status} onChange={(e) => reset(setStatus)(e.target.value as '' | Media['status'])} aria-label="Status" className="!w-auto">
              <option value="">Any status</option>
              <option value="ready">Ready</option>
              <option value="processing">Processing</option>
              <option value="failed">Failed</option>
            </Select>
            <div className="relative min-w-[190px] flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
              <Input value={search} onChange={(e) => reset(setSearch)(e.target.value)} placeholder="Search file name…" aria-label="Search files" className="pl-10" />
            </div>
          </div>
        </div>
      </Card>

      {items.length > 0 && (
        <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-[12.5px] text-ink-soft">
          <span>
            Tip: tick one photo, then <kbd className="rounded-md border border-admin-line bg-white px-1.5">Shift</kbd>+click another to select a whole range.
          </span>
          <Button size="sm" onClick={() => setSelected(new Set(items.map((m) => m.id)))}>
            Select all shown
          </Button>
        </p>
      )}

      {isError ? (
        <Card>
          <QueryError error={error} onRetry={refetch} />
        </Card>
      ) : (
        <Card className={cn(selecting && 'mb-24', isFetching && !isLoading && 'opacity-80 transition-opacity')}>
          {isLoading ? (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3.5 p-4">
              {Array.from({ length: 12 }, (_, i) => (
                <li key={i}>
                  <Skeleton className="aspect-[3/4] rounded-[14px]" />
                </li>
              ))}
            </ul>
          ) : items.length === 0 ? (
            <EmptyState title={view === 'unused' && !q && !categoryId && !productId && !type && !status ? 'Everything is placed' : 'Nothing matches'}>
              {view === 'unused' && !q && !categoryId && !productId && !type && !status ? (
                <>
                  Every file is already on a product or page. New uploads wait here until you place them.
                  <div className="mt-3">
                    <Button size="sm" onClick={() => reset(setView)('all')}>
                      See all photos
                    </Button>
                  </div>
                </>
              ) : (
                'Try another tab, or clear the filters.'
              )}
            </EmptyState>
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-3.5 p-4">
              {items.map((m) => (
                <li key={m.id}>
                  <PhotoCard media={m} selected={selected.has(m.id)} selecting={selecting} onOpen={() => setOpened(m)} onToggle={(range) => toggle(m.id, range)} />
                </li>
              ))}
            </ul>
          )}
          {data && <Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} limit={data.meta.limit} onChange={setPage} />}
        </Card>
      )}

      <SelectionBar count={selected.size} value={bulk} onChange={setBulk} busy={assigning} onAdd={() => void addSelected()} onClear={() => setSelected(new Set())} />
      <MediaDetail media={shown} onClose={() => setOpened(null)} notify={notify} />
      {quickQueue && (
        <QuickAssign
          queue={quickQueue}
          onClose={(placed) => {
            setQuickQueue(null);
            toast(placed > 0 ? `${placed} ${placed === 1 ? 'photo' : 'photos'} placed` : 'Nothing was placed');
          }}
        />
      )}
      <UndoBar notice={notice} onDismiss={() => setNotice(null)} />
    </>
  );
}
