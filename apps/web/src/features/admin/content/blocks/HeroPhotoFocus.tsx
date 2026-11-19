'use client';

import { useId, type MouseEvent } from 'react';
import { ResponsiveImage } from '@/components/ui/ResponsiveImage';
import { Skeleton } from '@/components/ui/Skeleton';
import { useGetMediaQuery } from '@/store/admin/mediaApi';
import type { Media } from '@/types/api';

/** The hero arch is a 3:4 portrait; photos far from that shape get cropped a lot. */
const ARCH_RATIO = 3 / 4;
const MIN_SHORT_SIDE = 1000;

/** Plain-language notes about how well a photo suits the hero arch. Empty when it is a good fit. */
export function heroPhotoWarnings(media: Pick<Media, 'width' | 'height'>): string[] {
  const { width, height } = media;
  if (!width || !height) return [];
  const notes: string[] = [];
  const ratio = width / height;
  if (ratio > 0.9) {
    const shape = ratio > 1.1 ? 'landscape' : 'square';
    notes.push(`This photo is ${shape}, but the hero shows a portrait arch (3:4), so the sides are cropped. Use the focus point below, or choose a portrait photo of at least 1200×1600.`);
  } else if (ratio < ARCH_RATIO * 0.75) {
    notes.push('This photo is very tall and narrow, so the top and bottom are cropped. Use the focus point below, or choose a 3:4 portrait photo.');
  }
  if (Math.min(width, height) < MIN_SHORT_SIDE) {
    notes.push(`The shortest side is ${Math.min(width, height)}px. Photos under ${MIN_SHORT_SIDE}px can look soft on large screens.`);
  }
  return notes;
}

interface Props {
  mediaId: string | null;
  focusX: number;
  focusY: number;
  onChange: (focus: { focusX: number; focusY: number }) => void;
}

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/**
 * Lets the owner choose which part of a photo stays visible inside the hero
 * arch: click the full photo (or use the sliders), and the small arch beside it
 * shows exactly what visitors will see.
 */
export function HeroPhotoFocus({ mediaId, focusX, focusY, onChange }: Props) {
  const id = useId();
  const { data: media, isLoading } = useGetMediaQuery(mediaId ?? '', { skip: !mediaId });

  if (!mediaId) return null;
  if (isLoading) return <Skeleton className="h-[180px] w-full" />;
  if (!media || media.type !== 'image' || media.status !== 'ready' || !media.width || !media.height) return null;

  const position = `${focusX}% ${focusY}%`;
  const notes = heroPhotoWarnings(media);

  const pick = (e: MouseEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onChange({ focusX: clamp(((e.clientX - box.left) / box.width) * 100), focusY: clamp(((e.clientY - box.top) / box.height) * 100) });
  };

  return (
    <div className="space-y-2.5 rounded-[12px] border border-admin-line bg-sand-50 p-3">
      {notes.length > 0 && (
        <ul className="space-y-1 text-[12.5px] text-admin-warn" role="status">
          {notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-start gap-4">
        <div>
          <p className="mb-1.5 text-[12.5px] font-semibold text-ink-soft">Focus point</p>
          {/* Clicking the photo moves the focus; the sliders below do the same for keyboard users. */}
          <div
            onClick={pick}
            className="relative max-h-[200px] cursor-crosshair overflow-hidden rounded-[10px] border border-admin-line bg-sand-200"
            style={{ aspectRatio: `${media.width} / ${media.height}`, height: 200 }}
          >
            <ResponsiveImage media={media} alt="" sizes="260px" fill className="object-cover" />
            <span
              aria-hidden
              className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-terracotta-500/70 shadow"
              style={{ left: `${focusX}%`, top: `${focusY}%` }}
            />
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-[12.5px] font-semibold text-ink-soft">What visitors see</p>
          <div className="relative aspect-[3/4] w-[132px] overflow-hidden rounded-b-[6px] rounded-t-[999px] border border-admin-line bg-sand-200">
            <ResponsiveImage media={media} alt="" sizes="132px" fill objectPosition={position} className="object-cover" />
          </div>
        </div>
        <div className="min-w-[180px] flex-1 space-y-2">
          {(
            [
              ['Left to right', 'focusX', focusX],
              ['Top to bottom', 'focusY', focusY],
            ] as const
          ).map(([label, key, value]) => (
            <label key={key} htmlFor={`${id}-${key}`} className="block text-[12.5px] text-ink-soft">
              <span className="flex justify-between">
                <span>{label}</span>
                <span className="tabular-nums">{value}%</span>
              </span>
              <input
                id={`${id}-${key}`}
                type="range"
                min={0}
                max={100}
                value={value}
                onChange={(e) => onChange({ focusX, focusY, [key]: clamp(Number(e.target.value)) })}
                className="mt-1 w-full accent-terracotta-500"
              />
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
