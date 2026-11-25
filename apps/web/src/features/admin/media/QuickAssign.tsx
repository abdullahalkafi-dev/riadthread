'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, useToast } from '@/components/admin';
import { ResponsiveImage } from '@/components/ui/ResponsiveImage';
import { useAssignMediaMutation, useUnlinkMediaMutation } from '@/store/admin/mediaApi';
import { useGetProductQuery } from '@/store/admin/productsApi';
import { errorMessage } from '@/store/baseApi';
import { AssignFields } from './AssignFields';
import { colourParam, EMPTY_ASSIGN, guessColourId, isComplete, type AssignValue } from './assignHelpers';
import { isLowRes, NO_COLOUR, type MediaWithUsage } from './libraryTypes';

interface HistoryEntry {
  mediaId: string;
  productId: string | null;
  label: string;
}

interface QuickAssignProps {
  /** The photos to go through, in order. Fixed when the mode starts. */
  queue: MediaWithUsage[];
  /** Called when the owner finishes or leaves; `placed` is how many photos were attached. */
  onClose: (placed: number) => void;
}

const kbd = 'rounded-md border border-admin-line bg-white px-1.5 text-[11.5px]';

/**
 * Full-screen mode for working through the inbox one photo at a time. It keeps
 * your last product, guesses the colour from the file name, and Enter adds the
 * photo and moves on, so a run of photos of one style is a run of key presses.
 */
export function QuickAssign({ queue, onClose }: QuickAssignProps) {
  const toast = useToast();
  const dialog = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState<AssignValue>(EMPTY_ASSIGN);
  const [cover, setCover] = useState(false);
  const [guessed, setGuessed] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [assign] = useAssignMediaMutation();
  const [unlink] = useUnlinkMediaMutation();

  const current = queue[index];
  const finished = index >= queue.length;
  const product = useGetProductQuery(value.productId, { skip: !value.productId });
  const placed = history.filter((h) => h.productId !== null).length;
  const canAdd = !finished && isComplete(value) && !busy;

  // Take focus when the mode opens and hand it back when it closes, so keyboard use stays predictable.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    return () => before?.focus?.();
  }, []);

  // Guess the colour from the file name each time a new photo comes up (or the product's colours arrive).
  const colours = product.data?.colours;
  const fileName = current?.originalName ?? null;
  useEffect(() => {
    if (!colours) return;
    const guess = guessColourId(colours, fileName);
    setGuessed(guess);
    if (guess) setValue((v) => ({ ...v, colourId: guess }));
  }, [colours, fileName, current?.id]);

  const next = useCallback(() => setIndex((i) => i + 1), []);

  const addCurrent = useCallback(async () => {
    if (!current || !canAdd) return;
    setBusy(true);
    try {
      await assign({ mediaIds: [current.id], productId: value.productId, colourId: colourParam(value.colourId), cover }).unwrap();
      const colourName = value.colourId === NO_COLOUR ? 'General photo' : (colours?.find((c) => c.id === value.colourId)?.name ?? '');
      setHistory((h) => [...h, { mediaId: current.id, productId: value.productId, label: `${current.originalName ?? 'Photo'} → ${product.data?.name ?? 'product'}${colourName ? ` · ${colourName}` : ''}` }]);
      setCover(false);
      next();
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }, [assign, canAdd, colours, cover, current, next, product.data?.name, toast, value.colourId, value.productId]);

  const skip = useCallback(() => {
    if (!current) return;
    setHistory((h) => [...h, { mediaId: current.id, productId: null, label: '' }]);
    next();
  }, [current, next]);

  const back = useCallback(async () => {
    const last = history[history.length - 1];
    if (!last || busy) return;
    setBusy(true);
    try {
      // Going back undoes what was done to that photo, so it can be placed again.
      if (last.productId) await unlink({ mediaId: last.mediaId, productId: last.productId }).unwrap();
      setHistory((h) => h.slice(0, -1));
      setIndex((i) => Math.max(0, i - 1));
    } catch (err) {
      toast(errorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  }, [busy, history, toast, unlink]);

  function onKeyDown(e: React.KeyboardEvent) {
    const target = e.target as HTMLElement;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose(placed);
    } else if (e.key === 'Enter' && target.tagName !== 'BUTTON') {
      e.preventDefault();
      void addCurrent();
    } else if (target.tagName !== 'SELECT' && target.tagName !== 'INPUT') {
      if (e.key === 'ArrowRight' && !finished) skip();
      if (e.key === 'ArrowLeft') void back();
    }
  }

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label="Quick assign photos"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      className="fixed inset-0 z-[90] grid grid-rows-[42vh_1fr] bg-night-900 text-white outline-none lg:grid-cols-[1fr_400px] lg:grid-rows-1"
    >
      <div className="relative grid place-items-center bg-[radial-gradient(70%_60%_at_50%_40%,#2f2419,#18130f)] p-4 lg:p-7">
        {current ? (
          <>
            <ResponsiveImage media={current} alt={current.originalName ?? 'Photo to place'} sizes="70vw" priority className="max-h-[38vh] w-auto rounded-xl object-contain shadow-[0_30px_80px_-30px_#000] lg:max-h-[84vh]" />
            <p className="absolute bottom-3 left-4 right-4 truncate text-[13px] text-[#bfae95] lg:left-7">
              {current.originalName}
              {isLowRes(current) && ` · low resolution (${current.width}×${current.height})`}
            </p>
          </>
        ) : (
          <div className="text-center">
            <p className="font-display text-3xl">All done</p>
            <p className="mt-1 text-[#bfae95]">{placed} {placed === 1 ? 'photo' : 'photos'} placed.</p>
          </div>
        )}
      </div>

      <aside className="flex flex-col gap-3.5 overflow-auto bg-admin-bg p-5 text-ink">
        <div>
          <p className="font-display text-[22px]" aria-live="polite">
            {finished ? 'Everything is placed' : `Photo ${index + 1} of ${queue.length}`}
          </p>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={index} aria-valuemin={0} aria-valuemax={queue.length} aria-label="Progress through the photos">
            <div className="h-full rounded-full bg-terracotta-500 transition-all" style={{ width: `${(Math.min(index, queue.length) / Math.max(queue.length, 1)) * 100}%` }} />
          </div>
        </div>

        {!finished && (
          <>
            <AssignFields value={value} onChange={setValue} layout="stack" />
            {guessed && value.colourId === guessed && <p className="-mt-1.5 text-[12px] font-semibold text-zellige-500">Colour guessed from the file name</p>}
            <label className="flex items-center gap-2 text-[13.5px]">
              <input type="checkbox" checked={cover} onChange={(e) => setCover(e.target.checked)} className="h-4 w-4 accent-terracotta-500" />
              Make this the cover photo of the product
            </label>
            <Button variant="primary" className="w-full !py-3" disabled={!canAdd} onClick={() => void addCurrent()} title={isComplete(value) ? undefined : 'Choose a product and a colour first'}>
              {busy ? 'Saving…' : 'Add & next ↵'}
            </Button>
            <div className="flex gap-2">
              <Button className="flex-1" disabled={history.length === 0 || busy} onClick={() => void back()}>
                ← Back
              </Button>
              <Button className="flex-1" onClick={skip}>
                Skip →
              </Button>
            </div>
            <p className="rounded-[10px] bg-sand-100 px-2.5 py-2 text-[12px] text-ink-soft">
              It remembers your last product, so ten photos of the same style are ten presses of Enter. The colour is guessed from the file name when it matches.
            </p>
          </>
        )}

        <ul className="space-y-0.5 text-[12.5px] text-ink-soft" aria-label="Recently placed">
          {history
            .filter((h) => h.productId)
            .slice(-3)
            .reverse()
            .map((h) => (
              <li key={h.mediaId} className="truncate">
                ✓ {h.label}
              </li>
            ))}
        </ul>

        <div className="flex flex-wrap gap-2 text-[12px] text-ink-soft">
          <span>
            <kbd className={kbd}>Enter</kbd> add &amp; next
          </span>
          <span>
            <kbd className={kbd}>→</kbd> skip
          </span>
          <span>
            <kbd className={kbd}>←</kbd> back
          </span>
          <span>
            <kbd className={kbd}>Esc</kbd> close
          </span>
        </div>
        <Button className="mt-auto" onClick={() => onClose(placed)}>
          {finished ? 'Close' : 'Finish for now'}
        </Button>
      </aside>
    </div>
  );
}
