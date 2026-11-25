'use client';

import { useEffect } from 'react';
import { Icon } from '@/components/admin';

export interface Notice {
  id: number;
  message: string;
  /** Puts things back the way they were. Absent when the change cannot be undone. */
  undo?: () => Promise<void> | void;
}

interface UndoBarProps {
  notice: Notice | null;
  onDismiss: () => void;
}

const VISIBLE_MS = 8000;

/** A snackbar with an Undo button, for changes that can be reversed. Plain results use the normal toasts. */
export function UndoBar({ notice, onDismiss }: UndoBarProps) {
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(onDismiss, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [notice, onDismiss]);

  if (!notice) return null;
  return (
    <div role="status" aria-live="polite" className="admin-toast-in fixed bottom-20 left-1/2 z-[100] flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-3.5 rounded-xl bg-ink px-[18px] py-[11px] text-white shadow-[0_14px_30px_-10px_rgba(0,0,0,.5)] max-sm:bottom-24">
      <Icon name="check" className="text-brass-300" />
      <span>{notice.message}</span>
      {notice.undo && (
        <button
          type="button"
          onClick={async () => {
            await notice.undo?.();
            onDismiss();
          }}
          className="font-bold text-brass-300 hover:text-brass-200"
        >
          Undo
        </button>
      )}
    </div>
  );
}
