'use client';

import { useId, useState } from 'react';
import { Icon, useToast } from '@/components/admin';
import { buttonClass } from '@/components/admin/Button';
import { cn } from '@/lib/cn';
import { useAdminDispatch } from '@/store/admin/hooks';
import { mediaApi, useLazyGetMediaQuery } from '@/store/admin/mediaApi';
import { errorMessage } from '@/store/baseApi';
import type { Media } from '@/types/api';
import { pollUntilSettled } from './pollMedia';
import { replaceMediaFile } from './uploadMedia';
import { validateUpload } from './validateUpload';

type Phase = 'idle' | 'uploading' | 'processing';

/**
 * Swaps the file behind a photo. Every product that uses the photo keeps it and
 * shows the new file once it is processed; the old one stays live until then.
 */
export function ReplaceFileButton({ media }: { media: Pick<Media, 'id' | 'replacing'> }) {
  const inputId = useId();
  const toast = useToast();
  const dispatch = useAdminDispatch();
  const [fetchMedia] = useLazyGetMediaQuery();
  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState(0);
  const busy = phase !== 'idle' || media.replacing === true;

  async function take(file: File | undefined) {
    if (!file) return;
    const problem = validateUpload(file, ['image']);
    if (problem) {
      toast(problem, 'error');
      return;
    }
    try {
      setPhase('uploading');
      setProgress(0);
      const accepted = await replaceMediaFile(media.id, file, setProgress);
      setPhase('processing');
      dispatch(mediaApi.util.invalidateTags([{ type: 'Media', id: media.id }, { type: 'Media', id: 'LIST' }]));
      const settled = await pollUntilSettled({ ...accepted, replacing: true }, (id) => fetchMedia(id).unwrap());
      // A failed replacement leaves the current photo untouched and says why.
      if (settled.error) toast(settled.error, 'error');
      else toast('Photo replaced. Every product that uses it now shows the new file');
    } catch (err) {
      toast(errorMessage(err, err instanceof Error ? err.message : undefined), 'error');
    } finally {
      setPhase('idle');
      dispatch(mediaApi.util.invalidateTags([{ type: 'Media', id: media.id }, { type: 'Media', id: `${media.id}:usage` }, { type: 'Media', id: 'LIST' }, { type: 'Product', id: 'LIST' }]));
    }
  }

  return (
    <>
      <label htmlFor={inputId} aria-disabled={busy} className={cn(buttonClass('secondary', 'sm'), 'cursor-pointer', busy && 'pointer-events-none opacity-60')}>
        <Icon name="refresh" className="h-4 w-4" />
        {phase === 'uploading' ? `Uploading ${Math.round(progress * 100)}%` : busy ? 'Replacing…' : 'Replace file'}
      </label>
      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          void take(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </>
  );
}
