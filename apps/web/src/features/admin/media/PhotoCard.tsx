'use client';

import { Icon } from '@/components/admin';
import { MediaThumb } from '@/components/admin/media/MediaThumb';
import { cn } from '@/lib/cn';
import { isLowRes, type MediaWithUsage } from './libraryTypes';

const chip = 'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold leading-tight';

interface PhotoCardProps {
  media: MediaWithUsage;
  selected: boolean;
  /** True while anything is ticked: a plain click then ticks instead of opening. */
  selecting: boolean;
  onOpen: () => void;
  onToggle: (range: boolean) => void;
}

/** One file in the library grid: preview, name, where it is used, and a tick box for bulk actions. */
export function PhotoCard({ media, selected, selecting, onOpen, onToggle }: PhotoCardProps) {
  const uses = media.usage.products.length + media.usage.otherCount;
  const lowRes = isLowRes(media);
  const where = media.usage.products.map((p) => p.productName).join(', ');

  return (
    <div
      className={cn(
        'group relative overflow-hidden rounded-[14px] border bg-white transition duration-200 hover:-translate-y-0.5 hover:shadow-card',
        selected ? 'border-terracotta-500 ring-2 ring-terracotta-500' : 'border-admin-line',
      )}
    >
      <button
        type="button"
        onClick={(e) => (e.shiftKey || selecting ? onToggle(e.shiftKey) : onOpen())}
        aria-label={`${media.originalName ?? 'Untitled'}${selecting ? ', toggle selection' : ', open details'}`}
        className="block w-full text-left"
      >
        <div className="aspect-[3/4]">
          <MediaThumb media={media} sizes="200px" />
        </div>
        <div className="px-2.5 pb-2.5 pt-2">
          <p className="truncate text-[12.5px] font-semibold" title={media.originalName ?? undefined}>
            {media.originalName ?? 'Untitled'}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {uses === 0 ? (
              <span className={cn(chip, 'bg-[#fdf0cf] text-[#7a5a0c]')}>Not used yet</span>
            ) : (
              <span className={cn(chip, 'bg-[#dcf1e4] text-admin-ok')} title={where || undefined}>
                Used ×{uses}
              </span>
            )}
            {lowRes && (
              <span className={cn(chip, 'bg-[#fbe3dc] text-admin-danger')}>
                Low resolution · {media.width}×{media.height}
              </span>
            )}
          </div>
        </div>
      </button>

      <button
        type="button"
        role="checkbox"
        aria-checked={selected}
        aria-label={`Select ${media.originalName ?? 'file'}`}
        onClick={(e) => onToggle(e.shiftKey)}
        className={cn(
          'absolute left-2 top-2 grid h-6 w-6 place-items-center rounded-[7px] border-[1.5px] transition',
          selected ? 'border-terracotta-500 bg-terracotta-500 text-white opacity-100' : 'border-sand-300 bg-white/90 text-transparent opacity-0 focus-visible:opacity-100 group-hover:opacity-100',
          selecting && 'opacity-100',
        )}
      >
        <Icon name="check" className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
