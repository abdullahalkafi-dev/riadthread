'use client';

import { useId, useState } from 'react';
import { UPLOAD_LIMITS, type MediaType } from '@riad/shared';
import { cn } from '@/lib/cn';
import { LOW_RES_PX } from '@/features/admin/media/libraryTypes';
import { useMediaUploads, type UploadItem } from '@/features/admin/media/useMediaUploads';
import { Button } from '../Button';
import { Icon } from '../Icon';
import type { Media } from '@/types/api';

const ACCEPT: Record<MediaType, string[]> = {
  image: [...UPLOAD_LIMITS.image.mimes],
  video: [...UPLOAD_LIMITS.video.mimes],
  model: ['.glb'],
  document: [...UPLOAD_LIMITS.document.mimes],
};

const mb = (bytes: number) => bytes / 1024 / 1024;

const RULES: Record<MediaType, string> = {
  image: `Photos: JPG, PNG, WebP or AVIF, up to ${mb(UPLOAD_LIMITS.image.maxBytes)} MB. Any size is accepted; photos under ${LOW_RES_PX} px get a Low resolution tag.`,
  video: `Video: MP4 or WebM, up to ${mb(UPLOAD_LIMITS.video.maxBytes)} MB and ${UPLOAD_LIMITS.video.maxSeconds / 60} minutes`,
  model: `3D: GLB, up to ${mb(UPLOAD_LIMITS.model.maxBytes)} MB`,
  document: `PDF, up to ${mb(UPLOAD_LIMITS.document.maxBytes)} MB`,
};

interface UploadDropzoneProps {
  allowed?: readonly MediaType[];
  multiple?: boolean;
  /** Called for each file once it is processed and ready to use. */
  onReady?: (media: Media) => void;
  className?: string;
}

const PHASE_LABEL: Record<UploadItem['phase'], string> = {
  queued: 'Waiting…',
  uploading: '',
  processing: 'Processing…',
  ready: 'Ready',
  failed: '',
};

/** Overall progress for a bulk drop: finished files count fully, files in flight count by their bytes sent. */
function summarise(items: UploadItem[]) {
  const total = items.length;
  const done = items.filter((i) => i.phase === 'ready').length;
  const failed = items.filter((i) => i.phase === 'failed').length;
  const working = items.filter((i) => i.phase !== 'ready' && i.phase !== 'failed').length;
  const fraction = total === 0 ? 0 : items.reduce((sum, i) => sum + (i.phase === 'ready' || i.phase === 'failed' || i.phase === 'processing' ? 1 : i.progress), 0) / total;
  return { total, done, failed, working, fraction };
}

/** Drag-and-drop (or click) upload area with a live list of what is being uploaded and processed. */
export function UploadDropzone({ allowed = ['image', 'video', 'model', 'document'], multiple = true, onReady, className }: UploadDropzoneProps) {
  const inputId = useId();
  const [over, setOver] = useState(false);
  const { items, addFiles, retry, dismiss, clearFinished } = useMediaUploads({ allowed, ...(onReady ? { onReady } : {}) });
  const sum = summarise(items);
  // Finished files are summarised in the bar; only files that need attention or are in flight get a row.
  const rows = items.filter((i) => i.phase !== 'ready').slice(0, 8);

  const take = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    addFiles(multiple ? Array.from(list) : [list[0]!]);
  };

  return (
    <div className={className}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files);
        }}
        className={cn(
          'rounded-[14px] border-2 border-dashed bg-sand-50 px-5 py-4 text-center text-ink-soft transition',
          over ? 'border-terracotta-500 bg-[#f8e3d9]/40' : 'border-sand-400',
        )}
      >
        <Icon name="upload" className="mx-auto mb-1 h-6 w-6" />
        <p>
          <b className="font-semibold text-ink">Drop {multiple ? 'files' : 'a file'} here</b> or{' '}
          <label htmlFor={inputId} className="cursor-pointer underline">
            browse
          </label>
        </p>
        <ul className="mt-1.5 flex flex-wrap justify-center gap-x-5 gap-y-0.5 text-xs text-ink-mute">
          {allowed.map((t) => (
            <li key={t}>{RULES[t]}</li>
          ))}
        </ul>
        <input
          id={inputId}
          type="file"
          className="sr-only"
          multiple={multiple}
          accept={allowed.flatMap((t) => ACCEPT[t]).join(',')}
          onChange={(e) => {
            take(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {items.length > 0 && (
        <div className="mt-3 space-y-2" aria-live="polite">
          {sum.total > 1 && (
            <div className="rounded-[10px] border border-admin-line bg-white px-3 py-2.5 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <p className="font-semibold">
                  {sum.working > 0 ? `Uploading ${sum.total - sum.working - sum.failed} of ${sum.total}` : `${sum.done} of ${sum.total} uploaded`}
                  {sum.failed > 0 && <span className="ml-2 font-normal text-admin-danger">{sum.failed} failed</span>}
                </p>
                {sum.working === 0 && (
                  <Button size="sm" variant="ghost" onClick={clearFinished}>
                    Clear finished
                  </Button>
                )}
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-label="Overall upload progress" aria-valuenow={Math.round(sum.fraction * 100)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full rounded-full bg-terracotta-500 transition-all" style={{ width: `${Math.round(sum.fraction * 100)}%` }} />
              </div>
            </div>
          )}

          {rows.map((item) => (
            <div key={item.key} className="flex items-center gap-3 rounded-[10px] border border-admin-line bg-white px-3 py-2 text-[13px]">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{item.name}</p>
                {item.phase === 'failed' ? (
                  <p className="text-admin-danger">{item.error}</p>
                ) : (
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={Math.round(item.progress * 100)} aria-valuemin={0} aria-valuemax={100}>
                    <div className={cn('h-full rounded-full bg-terracotta-500 transition-all', item.phase === 'processing' && 'animate-pulse')} style={{ width: `${Math.round(item.progress * 100)}%` }} />
                  </div>
                )}
              </div>
              <span className="text-xs text-ink-soft">{item.phase === 'uploading' ? `${Math.round(item.progress * 100)}%` : PHASE_LABEL[item.phase]}</span>
              {item.phase === 'failed' && item.retryable && (
                <Button size="sm" onClick={() => retry(item.key)}>
                  Retry
                </Button>
              )}
              {item.phase === 'failed' && (
                <button type="button" onClick={() => dismiss(item.key)} className="text-ink-mute hover:text-ink" aria-label={`Dismiss ${item.name}`}>
                  <Icon name="x" className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          {items.filter((i) => i.phase !== 'ready').length > rows.length && (
            <p className="px-1 text-xs text-ink-mute">and {items.filter((i) => i.phase !== 'ready').length - rows.length} more…</p>
          )}
          {sum.total === 1 && sum.done === 1 && (
            <Button size="sm" variant="ghost" onClick={clearFinished}>
              Clear finished
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
