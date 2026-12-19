'use client';

import { useEffect, useRef, useState } from 'react';
import { Button, Card, Icon, Input, PageHeader, Pagination, QueryError, Select, useToast } from '@/components/admin';
import { Skeleton } from '@/components/ui/Skeleton';
import { useListEnquiriesQuery } from '@/store/admin/enquiriesApi';
import { EnquiryPanel } from './detail/EnquiryPanel';
import { EnquiryTable } from './EnquiryTable';
import { downloadEnquiriesCsv } from './exportCsv';
import { StatusChips } from './StatusChips';
import { useEnquiryFilters } from './useEnquiryFilters';

const PAGE_SIZE = 20;

function TableSkeleton() {
  return (
    <div className="space-y-3 p-4" aria-busy>
      {[0, 1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}

/** Search box that waits for a pause in typing before it changes the address. */
function SearchBox({ value, onCommit }: { value: string; onCommit: (q: string) => void }) {
  const [draft, setDraft] = useState(value);
  // The parent passes a fresh callback on every render; keeping the latest one in a ref
  // stops it from restarting the timer, so only typing does.
  const commit = useRef(onCommit);
  useEffect(() => {
    commit.current = onCommit;
  });
  // Follow the address when it changes from elsewhere (the topbar search, back button).
  useEffect(() => setDraft(value), [value]);
  useEffect(() => {
    if (draft.trim() === value) return;
    const timer = setTimeout(() => commit.current(draft.trim()), 350);
    return () => clearTimeout(timer);
  }, [draft, value]);

  return (
    <div className="relative min-w-[220px] max-w-[320px] flex-1">
      <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-mute" />
      <Input
        type="search"
        aria-label="Filter enquiries"
        placeholder="Business, name, reference, product…"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        className="!pl-[38px]"
      />
    </div>
  );
}

export function EnquiriesScreen() {
  const { filters, update } = useEnquiryFilters();
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const { data, error, isLoading, isFetching, refetch } = useListEnquiriesQuery({ status: filters.status, q: filters.q, sort: filters.sort, page: filters.page, limit: PAGE_SIZE });

  async function exportCsv() {
    setExporting(true);
    try {
      await downloadEnquiriesCsv({ status: filters.status, q: filters.q, sort: filters.sort });
      toast('CSV downloaded');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'The export could not be created', 'error');
    } finally {
      setExporting(false);
    }
  }

  const open = (id: string) => update({ open: id });

  return (
    <div>
      <PageHeader
        title="Enquiries"
        description="Shops that asked about your products. Click one to see it and reply."
        actions={
          <>
            <Button size="sm" onClick={exportCsv} disabled={exporting}>
              <Icon name="down" />
              {exporting ? 'Preparing…' : 'Export CSV'}
            </Button>
          </>
        }
      />

      <StatusChips active={filters.status} counts={data?.statusCounts ?? {}} onChange={(status) => update({ status })} />

      <div className="mb-3.5 flex flex-wrap items-center gap-2.5">
        <SearchBox value={filters.q} onCommit={(q) => update({ q })} />
        <Select aria-label="Sort" value={filters.sort} onChange={(e) => update({ sort: e.target.value })} className="!w-auto">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </Select>
        {isFetching && !isLoading && <span className="text-[12.5px] text-ink-mute">Updating…</span>}
      </div>

      {error && !data ? (
        <Card>
          <QueryError error={error} onRetry={refetch} />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {isLoading || !data ? (
            <TableSkeleton />
          ) : (
            <>
              <EnquiryTable rows={data.items} onOpen={open} />
              <Pagination page={data.meta.page} totalPages={data.meta.totalPages} total={data.meta.total} limit={data.meta.limit} onChange={(page) => update({ page })} />
            </>
          )}
        </Card>
      )}

      <EnquiryPanel id={filters.open} onClose={() => update({ open: undefined })} />
    </div>
  );
}
