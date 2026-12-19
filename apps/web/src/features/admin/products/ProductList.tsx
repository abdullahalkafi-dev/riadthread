'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Badge,
  ButtonLink,
  Button,
  Card,
  EmptyState,
  Icon,
  Input,
  PageHeader,
  Pagination,
  QueryError,
  Select,
  Table,
  TBody,
  Td,
  Th,
  THead,
  Tr,
  useToast,
} from '@/components/admin';
import { MediaThumb } from '@/components/admin/media/MediaThumb';
import { Skeleton } from '@/components/ui/Skeleton';
import { errorMessage } from '@/store/baseApi';
import { useListProductsQuery, useSetProductStatusMutation, useUpdatePricesMutation } from '@/store/admin/productsApi';
import { useListTaxonomyQuery } from '@/store/admin/taxonomyApi';
import type { AdminProductRow } from '@/types/api';
import { useDebounced } from '../shared/useDebounced';

const PAGE_SIZE = 20;
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'published', label: 'Published' },
  { value: 'draft', label: 'Draft' },
  { value: 'archived', label: 'Archived' },
] as const;

function ColourDots({ colours }: { colours: AdminProductRow['colours'] }) {
  return (
    <span className="inline-flex items-center">
      {colours.slice(0, 6).map((c, i) => (
        <i
          key={`${c.name}-${i}`}
          title={c.name}
          style={{ backgroundColor: c.hex }}
          className="-ml-1 inline-block h-3.5 w-3.5 rounded-full border-2 border-white shadow-[0_0_0_1px_#e6dccb] first:ml-0"
        />
      ))}
    </span>
  );
}

function ProductThumb({ product, className }: { product: AdminProductRow; className: string }) {
  return (
    <div className={className}>
      {product.cover ? <MediaThumb media={product.cover} alt="" sizes="120px" /> : <div className="grid h-full place-items-center bg-sand-200 text-ink-mute"><Icon name="img" /></div>}
    </div>
  );
}

function TableSkeleton() {
  return (
    <>
      {Array.from({ length: 6 }, (_, i) => (
        <Tr key={i}>
          <Td colSpan={8}>
            <div className="flex items-center gap-3">
              <Skeleton className="h-14 w-11 rounded-t-full" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          </Td>
        </Tr>
      ))}
    </>
  );
}

const money = (n: number) => `£${n.toFixed(2)}`;
const grams = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(2).replace(/\.?0+$/, '')} kg` : `${n} g`);

type PriceEdit = { price: string; weight: string };

/** The product list: find a product, see its price and weight, change them in one go, or publish. */
export function ProductList() {
  const router = useRouter();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(false);
  const [edits, setEdits] = useState<Record<string, PriceEdit>>({});
  const q = useDebounced(search.trim());

  const categories = useListTaxonomyQuery('categories');
  const { data, isLoading, isFetching, isError, error, refetch } = useListProductsQuery({
    page,
    limit: PAGE_SIZE,
    ...(q ? { q } : {}),
    ...(status ? { status: status as 'draft' | 'published' | 'archived' } : {}),
    ...(categoryId ? { categoryId } : {}),
  });
  const [setProductStatus, { originalArgs, isLoading: changing }] = useSetProductStatusMutation();
  const [savePrices, { isLoading: savingPrices }] = useUpdatePricesMutation();

  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  async function quickToggle(product: AdminProductRow) {
    const action = product.status === 'published' ? 'unpublish' : 'publish';
    try {
      await setProductStatus({ id: product.id, action }).unwrap();
      toast(action === 'publish' ? `“${product.name}” is now live` : `“${product.name}” was unpublished`);
    } catch (err) {
      // Publishing is blocked until the checklist passes; say so and take the owner to the editor.
      toast(errorMessage(err), 'error');
      if (action === 'publish') router.push(`/admin/products/${product.id}`);
    }
  }

  const items = data?.items ?? [];
  const busyId = changing ? (originalArgs as { id: string } | undefined)?.id : undefined;
  const changedIds = Object.keys(edits);

  function setEdit(p: AdminProductRow, patch: Partial<PriceEdit>) {
    setEdits((cur) => {
      const base = cur[p.id] ?? { price: String(p.price), weight: String(p.weightGrams) };
      return { ...cur, [p.id]: { ...base, ...patch } };
    });
  }

  function stopEditing() {
    setEditing(false);
    setEdits({});
  }

  async function saveAll() {
    const body = changedIds.map((id) => ({ id, price: Number(edits[id]!.price), weightGrams: Math.round(Number(edits[id]!.weight)) }));
    if (body.some((b) => !Number.isFinite(b.price) || b.price < 0 || !Number.isFinite(b.weightGrams) || b.weightGrams < 0)) {
      toast('Please check the prices and weights: numbers only', 'error');
      return;
    }
    try {
      await savePrices(body).unwrap();
      toast(`Saved ${body.length} product${body.length === 1 ? '' : 's'}`);
      stopEditing();
    } catch (err) {
      toast(errorMessage(err), 'error');
    }
  }

  return (
    <>
      <PageHeader
        title="Products"
        description="Everything the website shows. Use “Edit prices” to change the price and weight of many products at once."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {editing ? (
              <>
                <Button variant="ghost" onClick={stopEditing} disabled={savingPrices}>
                  Cancel
                </Button>
                <Button variant="primary" onClick={saveAll} disabled={savingPrices || changedIds.length === 0}>
                  {savingPrices ? 'Saving…' : changedIds.length ? `Save ${changedIds.length} change${changedIds.length === 1 ? '' : 's'}` : 'Save'}
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  Edit prices
                </Button>
                <ButtonLink href="/admin/products/new" variant="primary">
                  <Icon name="plus" />
                  Add product
                </ButtonLink>
              </>
            )}
          </div>
        }
      />

      <Card className="mb-3.5">
        <div className="flex flex-wrap items-center gap-2.5 p-3">
          <div className="relative w-full max-w-[300px]">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
            <Input value={search} onChange={(e) => reset(setSearch)(e.target.value)} placeholder="Search name or code…" aria-label="Search products" className="pl-10" />
          </div>
          <Select value={categoryId} onChange={(e) => reset(setCategoryId)(e.target.value)} aria-label="Category" className="!w-auto">
            <option value="">All categories</option>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => reset(setStatus)(e.target.value)} aria-label="Status" className="!w-auto">
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
          <span className="text-[12.5px] text-ink-soft" aria-live="polite">
            {data ? `${data.meta.total} product${data.meta.total === 1 ? '' : 's'}` : ''}
          </span>
        </div>
      </Card>

      {isError ? (
        <Card>
          <QueryError error={error} onRetry={refetch} />
        </Card>
      ) : (
        <Card className={isFetching && !isLoading ? 'opacity-70 transition-opacity' : undefined}>
          <Table>
            <THead>
              <tr>
                <Th>Product</Th>
                <Th className="max-[900px]:hidden">Category</Th>
                <Th className="max-[1100px]:hidden">Colours</Th>
                <Th>Price</Th>
                <Th>Weight</Th>
                <Th>Status</Th>
                <Th className="max-[900px]:hidden">Enquiries</Th>
                <Th>
                  <span className="sr-only">Actions</span>
                </Th>
              </tr>
            </THead>
            <TBody>
              {isLoading ? (
                <TableSkeleton />
              ) : (
                items.map((p) => {
                  const e = edits[p.id];
                  return (
                    <Tr key={p.id} onActivate={editing ? undefined : () => router.push(`/admin/products/${p.id}`)}>
                      <Td>
                        <div className="flex items-center gap-3">
                          <ProductThumb product={p} className="h-14 w-11 flex-none overflow-hidden rounded-t-full rounded-b-md border-2 border-white shadow-[0_0_0_1px_#e6dccb]" />
                          <div>
                            <div className="font-semibold">{p.name}</div>
                            <div className="text-[12.5px] text-ink-soft">
                              <span className="font-semibold tabular-nums">{p.code}</span>
                              {p.badge && ` · ${p.badge}`}
                            </div>
                          </div>
                        </div>
                      </Td>
                      <Td className="max-[900px]:hidden">{p.category ?? '—'}</Td>
                      <Td className="max-[1100px]:hidden">
                        <ColourDots colours={p.colours} />
                        <div className="mt-0.5 text-[11.5px] text-ink-mute">
                          {p.colours.length} colour{p.colours.length === 1 ? '' : 's'}
                        </div>
                      </Td>
                      <Td className="tabular-nums" onClick={editing ? (ev) => ev.stopPropagation() : undefined}>
                        {editing ? (
                          <Input
                            type="number"
                            inputMode="decimal"
                            step="0.01"
                            min={0}
                            aria-label={`Price of ${p.name}`}
                            className="!w-24"
                            value={e?.price ?? String(p.price)}
                            onChange={(ev) => setEdit(p, { price: ev.target.value })}
                          />
                        ) : p.price > 0 ? (
                          money(p.price)
                        ) : (
                          <span className="text-[#8a5a00]">No price</span>
                        )}
                      </Td>
                      <Td className="tabular-nums" onClick={editing ? (ev) => ev.stopPropagation() : undefined}>
                        {editing ? (
                          <Input
                            type="number"
                            inputMode="numeric"
                            step="1"
                            min={0}
                            aria-label={`Weight in grams of ${p.name}`}
                            className="!w-24"
                            value={e?.weight ?? String(p.weightGrams)}
                            onChange={(ev) => setEdit(p, { weight: ev.target.value })}
                          />
                        ) : p.weightGrams > 0 ? (
                          grams(p.weightGrams)
                        ) : (
                          <span className="text-[#8a5a00]">No weight</span>
                        )}
                      </Td>
                      <Td>
                        <Badge tone={p.status}>{p.status[0]!.toUpperCase() + p.status.slice(1)}</Badge>
                      </Td>
                      <Td className="max-[900px]:hidden">
                        <b>{p.enquiryCount}</b>
                      </Td>
                      <Td className="text-right" onClick={(ev) => ev.stopPropagation()}>
                        {!editing && p.status !== 'archived' && (
                          <Button size="sm" variant={p.status === 'published' ? 'secondary' : 'ok'} disabled={busyId === p.id} onClick={() => quickToggle(p)}>
                            {p.status === 'published' ? 'Unpublish' : 'Publish'}
                          </Button>
                        )}
                      </Td>
                    </Tr>
                  );
                })
              )}
            </TBody>
          </Table>
          {!isLoading && items.length === 0 && (
            <EmptyState title="No products match these filters">
              <Link href="/admin/products/new" className="underline">
                Add a product
              </Link>{' '}
              or change the filters above.
            </EmptyState>
          )}
          {data && <Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} limit={data.meta.limit} onChange={setPage} />}
        </Card>
      )}
    </>
  );
}
