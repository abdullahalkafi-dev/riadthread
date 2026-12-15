'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import type { ProductFilters, Taxonomy } from '@/types/api';
import { familyHex } from './colours';
import { activeFilterCount, toPageHref, type ProductListArgs, type SortKey } from './query';

interface Props {
  collections: Taxonomy[];
  filters: ProductFilters;
  args: ProductListArgs;
  /** How many styles the current choice finds, shown on the sheet's button. */
  total: number;
  onChange: (patch: Partial<ProductListArgs>, mode?: 'push' | 'replace') => void;
  onClear: () => void;
}

const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

/** Phones get the refine panel as a sheet with its own scrolling. Wider screens keep it inside the bar. */
const PHONE = '(max-width: 639px)';

/**
 * Bar under the hero: collection tabs, the colour and fabric panel, search and sort.
 * It sticks to the top only from tablet size up: on a phone it would cover a third of the screen.
 */
export function FilterBar({ collections, filters, args, total, onChange, onClear }: Props) {
  const [refineOpen, setRefineOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const active = activeFilterCount(args);
  // The badge counts what the panel itself controls; the category pictures above show their own choice.
  const refineCount = args.colour.length + args.fabric.length;

  const openRefine = () => {
    setSheet(window.matchMedia(PHONE).matches);
    setRefineOpen(true);
  };
  const closeRefine = useCallback((showResults = false) => {
    setRefineOpen(false);
    trigger.current?.focus({ preventScroll: true });
    // Bring the visitor back to the first style, so they see what the choice found.
    if (showResults) requestAnimationFrame(() => document.getElementById('results')?.scrollIntoView({ block: 'start' }));
  }, []);

  // While the sheet is open the page behind it stays still, and Escape closes it.
  useEffect(() => {
    if (!refineOpen || !sheet) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRefine();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [refineOpen, sheet, closeRefine]);

  // The box shows what is typed at once; the page updates when typing pauses.
  const [draft, setDraft] = useState(args.q);
  const lastQ = useRef(args.q);
  useEffect(() => {
    // Follow the address when it changes from outside (back button, clear all).
    if (args.q !== lastQ.current) {
      lastQ.current = args.q;
      setDraft(args.q);
    }
  }, [args.q]);
  useEffect(() => {
    if (draft.trim() === args.q) return;
    const timer = window.setTimeout(() => {
      lastQ.current = draft.trim();
      onChange({ q: draft.trim() }, 'replace');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [draft, args.q, onChange]);

  const tabs = [{ slug: undefined, name: 'All' }, ...collections.filter((c) => c.publishedCount > 0).map((c) => ({ slug: c.slug, name: c.name }))];

  const fields = (
    <>
      <fieldset>
        <legend className="mb-3 text-[11px] uppercase tracking-[.25em] text-terracotta-500">Colour</legend>
        <div className="flex flex-wrap gap-2">
          {filters.colours.map((c) => (
            <Chip key={c.name} checked={args.colour.includes(c.name)} onChange={() => onChange({ colour: toggle(args.colour, c.name) })}>
              <i className="h-3 w-3 rounded-full ring-1 ring-ink/10" style={{ background: familyHex(c.name) }} />
              {c.name}
            </Chip>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-3 text-[11px] uppercase tracking-[.25em] text-terracotta-500">Fabric</legend>
        <div className="flex flex-wrap gap-2">
          {filters.fabrics.map((f) => (
            <Chip key={f.name} checked={args.fabric.includes(f.name)} onChange={() => onChange({ fabric: toggle(args.fabric, f.name) })}>
              {f.name}
            </Chip>
          ))}
        </div>
        {!sheet && active > 0 && (
          <button type="button" onClick={onClear} className="mt-4 text-terracotta-500 underline underline-offset-4">
            Clear all
          </button>
        )}
      </fieldset>
    </>
  );

  return (
    <div className="z-30 mt-6 border-y border-ink/10 bg-sand-50/95 backdrop-blur sm:sticky sm:top-[92px]">
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-center gap-3 py-3">
          <nav aria-label="Collections" className="no-scrollbar flex gap-2 overflow-x-auto text-sm">
            {tabs.map((t) => {
              const current = t.slug === args.collection;
              const target: ProductListArgs = { ...args, page: 1 };
              if (t.slug) target.collection = t.slug;
              else delete target.collection;
              return (
                <Link
                  key={t.slug ?? 'all'}
                  href={toPageHref(target)}
                  aria-current={current}
                  onClick={(e) => {
                    e.preventDefault();
                    onChange({ collection: t.slug });
                  }}
                  className={cn(
                    'shrink-0 rounded-full border px-4 py-2 transition',
                    current ? 'border-ink bg-ink text-sand-50' : 'border-ink/20 hover:border-ink',
                  )}
                >
                  {t.name}
                </Link>
              );
            })}
          </nav>
          <span className="hidden h-6 w-px bg-ink/15 lg:block" />
          <button
            ref={trigger}
            type="button"
            aria-expanded={refineOpen}
            aria-controls="refine-panel"
            onClick={() => (refineOpen ? closeRefine() : openRefine())}
            className="inline-flex items-center gap-2 rounded-full border border-ink/20 px-4 py-2 text-sm hover:border-ink"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M4 6h16M7 12h10M10 18h4" />
            </svg>
            Colour &amp; fabric
            {refineCount > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-terracotta-500 px-1 text-[11px] text-sand-50">{refineCount}</span>
            )}
          </button>
          <span className="flex-1" />
          <label className="relative order-last w-full sm:order-none sm:w-64">
            <span className="sr-only">Search the collection</span>
            <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-mute" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Search name or code…"
              className="field !rounded-full !py-2 !pl-10 text-sm"
            />
          </label>
          <label>
            <span className="sr-only">Sort by</span>
            <select
              value={args.sort}
              onChange={(e) => onChange({ sort: e.target.value as SortKey })}
              className="rounded-full border border-ink/20 bg-transparent px-4 py-2 text-sm"
            >
              <option value="order">Sort: Featured</option>
              <option value="newest">Newest</option>
            </select>
          </label>
        </div>

        {refineOpen && !sheet && (
          <div id="refine-panel" className="grid gap-8 pb-6 pt-2 text-sm sm:grid-cols-[2fr_1fr]">
            {fields}
          </div>
        )}
      </div>

      {refineOpen &&
        sheet &&
        createPortal(
          <>
            <div className="fixed inset-0 z-[70] bg-night-950/50" onClick={() => closeRefine()} aria-hidden />
            <div
              id="refine-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Colour and fabric"
              className="fixed inset-x-0 bottom-0 z-[71] flex max-h-[85dvh] flex-col rounded-t-[24px] bg-sand-50 text-sm shadow-[0_-20px_60px_-20px_rgba(43,33,25,.5)]"
            >
              <div className="flex shrink-0 items-center justify-between px-5 pb-2 pt-4">
                <p className="font-display text-xl">Colour &amp; fabric</p>
                <button ref={closeButton} type="button" onClick={() => closeRefine()} className="p-2 text-lg" aria-label="Close">
                  ✕
                </button>
              </div>
              <div className="grid gap-7 overflow-y-auto overscroll-contain px-5 pb-5 pt-2">{fields}</div>
              <div className="flex shrink-0 items-center gap-4 border-t border-ink/10 px-5 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-3">
                {active > 0 && (
                  <button type="button" onClick={onClear} className="shrink-0 text-terracotta-500 underline underline-offset-4">
                    Clear all
                  </button>
                )}
                <button type="button" onClick={() => closeRefine(true)} className="btn-brass flex-1 rounded-full px-5 py-3.5 text-[15px]">
                  Show {total} {total === 1 ? 'style' : 'styles'}
                </button>
              </div>
            </div>
          </>,
          document.body,
        )}
    </div>
  );
}

function Chip({ checked, onChange, children }: { checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className="chip cursor-pointer">
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={onChange} />
      <span className="inline-flex items-center gap-2 rounded-full border border-ink/20 px-4 py-2 transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-terracotta-500">
        {children}
      </span>
    </label>
  );
}
