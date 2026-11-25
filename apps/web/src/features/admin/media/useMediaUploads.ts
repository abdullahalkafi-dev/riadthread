'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaType } from '@riad/shared';
import { useAdminDispatch } from '@/store/admin/hooks';
import { mediaApi, useLazyGetMediaQuery } from '@/store/admin/mediaApi';
import type { Media } from '@/types/api';
import { pollUntilSettled } from './pollMedia';
import { uploadMedia } from './uploadMedia';
import { validateUpload } from './validateUpload';

export type UploadPhase = 'queued' | 'uploading' | 'processing' | 'ready' | 'failed';

export interface UploadItem {
  key: string;
  name: string;
  phase: UploadPhase;
  /** 0 to 1 while the bytes are being sent. */
  progress: number;
  error?: string;
  /** True when trying again can help: a failed upload or processing run, not a rejected file. */
  retryable?: boolean;
  media?: Media;
}

/** Three at a time keeps a bulk drop quick without choking a slow connection. */
const PARALLEL_UPLOADS = 3;

interface Options {
  /** Which kinds of file this upload area takes. */
  allowed?: readonly MediaType[];
  /** Called once per file when it has finished processing and is ready to use. */
  onReady?: (media: Media) => void;
}

/**
 * Validates, uploads and then watches each file until the server has finished
 * processing it. Many files can be dropped at once: they wait in a queue and
 * go up a few at a time. Used by the media library and by the picker, so both
 * behave the same.
 */
export function useMediaUploads({ allowed, onReady }: Options = {}) {
  const dispatch = useAdminDispatch();
  const [fetchMedia] = useLazyGetMediaQuery();
  const [items, setItems] = useState<UploadItem[]>([]);
  const counter = useRef(0);
  const files = useRef(new Map<string, File>());
  const queue = useRef<string[]>([]);
  const active = useRef(0);
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;

  const patch = useCallback((key: string, change: Partial<UploadItem>) => {
    setItems((list) => list.map((i) => (i.key === key ? { ...i, ...change } : i)));
  }, []);

  const refreshList = useCallback(() => dispatch(mediaApi.util.invalidateTags([{ type: 'Media', id: 'LIST' }])), [dispatch]);

  /** Follows a file through processing; it does not hold an upload slot. */
  const watch = useCallback(
    async (key: string, first: Media) => {
      const media = await pollUntilSettled(first, (id) => fetchMedia(id).unwrap());
      if (media.status === 'ready') {
        patch(key, { phase: 'ready', media });
        onReadyRef.current?.(media);
      } else {
        patch(key, { phase: 'failed', media, retryable: true, error: media.error ?? 'Processing took too long. Open the file in the library to retry it' });
      }
      refreshList();
    },
    [fetchMedia, patch, refreshList],
  );

  const pump = useRef<() => void>(() => undefined);
  pump.current = () => {
    while (active.current < PARALLEL_UPLOADS && queue.current.length > 0) {
      const key = queue.current.shift()!;
      const file = files.current.get(key);
      if (!file) continue;
      active.current++;
      patch(key, { phase: 'uploading', progress: 0 });
      uploadMedia(file, (progress) => patch(key, { progress }))
        .then((media) => {
          files.current.delete(key);
          patch(key, { phase: 'processing', progress: 1, media });
          refreshList();
          void watch(key, media);
        })
        .catch((err: unknown) => patch(key, { phase: 'failed', retryable: true, error: err instanceof Error ? err.message : 'The upload failed' }))
        .finally(() => {
          active.current--;
          pump.current();
        });
    }
  };

  const addFiles = useCallback(
    (picked: File[]) => {
      const added: UploadItem[] = [];
      for (const file of picked) {
        const key = `u${++counter.current}`;
        const message = validateUpload(file, allowed);
        if (message) {
          added.push({ key, name: file.name, phase: 'failed', progress: 0, error: message });
          continue;
        }
        files.current.set(key, file);
        queue.current.push(key);
        added.push({ key, name: file.name, phase: 'queued', progress: 0 });
      }
      setItems((list) => [...list, ...added]);
      pump.current();
    },
    [allowed],
  );

  /** Retries a failed upload from its file, or a failed processing run through the API. */
  const retry = useCallback(
    (key: string) => {
      const item = items.find((i) => i.key === key);
      if (!item) return;
      if (item.media) {
        patch(key, { phase: 'processing', error: '' });
        void dispatch(mediaApi.endpoints.retryMedia.initiate(item.media.id))
          .unwrap()
          .then((media) => watch(key, media))
          .catch((err: unknown) => patch(key, { phase: 'failed', retryable: true, error: err instanceof Error ? err.message : 'Processing failed again' }));
        return;
      }
      if (!files.current.has(key)) return;
      queue.current.push(key);
      patch(key, { phase: 'queued', error: '' });
      pump.current();
    },
    [dispatch, items, patch, watch],
  );

  const dismiss = useCallback((key: string) => {
    files.current.delete(key);
    queue.current = queue.current.filter((k) => k !== key);
    setItems((list) => list.filter((i) => i.key !== key));
  }, []);
  const clearFinished = useCallback(() => setItems((list) => list.filter((i) => i.phase !== 'ready')), []);

  // Leaving the page drops anything still waiting in the queue.
  useEffect(
    () => () => {
      queue.current = [];
    },
    [],
  );

  return { items, addFiles, retry, dismiss, clearFinished };
}
