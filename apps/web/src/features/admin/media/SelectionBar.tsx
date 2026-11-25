'use client';

import { Button } from '@/components/admin';
import { cn } from '@/lib/cn';
import { AssignFields } from './AssignFields';
import { isComplete, type AssignValue } from './assignHelpers';

interface SelectionBarProps {
  count: number;
  value: AssignValue;
  onChange: (next: AssignValue) => void;
  busy: boolean;
  onAdd: () => void;
  onClear: () => void;
}

/** Slides up from the bottom while photos are ticked: choose where they go, then add them all at once. */
export function SelectionBar({ count, value, onChange, busy, onAdd, onClear }: SelectionBarProps) {
  const ready = count > 0 && isComplete(value);

  return (
    <div
      role="region"
      aria-label="Bulk actions"
      aria-hidden={count === 0}
      className={cn(
        'fixed inset-x-0 bottom-0 z-[55] flex flex-wrap items-end gap-3 bg-night-900 px-4 py-3.5 text-white transition-transform duration-300 ease-[cubic-bezier(.2,.8,.2,1)] min-[901px]:left-[248px] min-[901px]:px-8',
        count > 0 ? 'translate-y-0' : 'translate-y-[110%]',
      )}
    >
      <p className="mr-1 self-center font-display text-xl" aria-live="polite">
        {count} selected
      </p>
      <AssignFields value={value} onChange={onChange} tone="dark" className="min-w-0 flex-1 max-sm:w-full max-sm:flex-none sm:min-w-[480px]" />
      <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
        <Button variant="primary" disabled={!ready || busy} onClick={onAdd} title={ready ? undefined : 'Choose a product and a colour first'} className="flex-1 sm:flex-none">
          {busy ? 'Adding…' : `Add ${count > 1 ? `${count} photos` : 'photo'} to product`}
        </Button>
        <Button onClick={onClear} className="!border-[#4a3b2d] !bg-[#2c2219] !text-white hover:!border-white/60">
          Clear
        </Button>
      </div>
    </div>
  );
}
