import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { logger } from '../config/logger';
import { CACHE_TAGS, invalidate } from '../lib/cache';
import { processImage } from '../lib/images';
import { registerHandler, QUEUES } from '../lib/queue';
import { revalidateWeb } from '../lib/revalidate';
import { storage } from '../lib/storage';
import { extractPoster, ffmpegAvailable, probeDuration } from '../lib/video';
import { UPLOAD_LIMITS } from '@riad/shared';
import { Media } from '../modules/media/media.model';

const EXT: Record<string, string> = {
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'model/gltf-binary': 'glb',
  'application/pdf': 'pdf',
};

/**
 * Turns a private original into public, optimised files.
 * Images become responsive WebP/AVIF/JPEG; video, 3D and PDF are published as-is
 * (video also gets a poster frame when ffmpeg is installed).
 * A failure is recorded on the media document so the dashboard can offer a retry.
 */
export async function processMedia(mediaId: string): Promise<void> {
  const media = await Media.findById(mediaId);
  if (!media) return;
  const tmp = await mkdtemp(join(tmpdir(), 'riad-media-'));

  try {
    if (media.type === 'image') {
      // Images are capped at 8 MB, so sharp can work on them in memory.
      const result = await processImage(await storage.getPrivate(media.originalKey));
      const variants = [];
      for (const v of result.variants) {
        const key = `images/${media._id}/${v.width}.${v.format}`;
        await storage.putPublic(key, v.buffer, v.mime);
        variants.push({ width: v.width, height: v.height, format: v.format, key, bytes: v.buffer.length });
      }
      media.set({ width: result.width, height: result.height, variants, blurDataUrl: result.blurDataUrl });
    } else {
      const ext = EXT[media.mime] ?? 'bin';
      const fileKey = `${media.type}s/${media._id}/file.${ext}`;
      // Videos, 3D models and PDFs go through a temporary file, never fully into memory.
      const input = join(tmp, `input.${ext}`);
      await storage.downloadPrivate(media.originalKey, input);

      if (media.type === 'video') {
        const duration = await probeDuration(input);
        if (duration !== null && duration > UPLOAD_LIMITS.video.maxSeconds) {
          throw new Error(`The video is ${duration}s long. The limit is ${UPLOAD_LIMITS.video.maxSeconds}s`);
        }
        if (duration !== null) media.durationSec = duration;

        if (await ffmpegAvailable()) {
          const posterPath = join(tmp, 'poster.jpg');
          await extractPoster(input, posterPath);
          const posterKey = `videos/${media._id}/poster.jpg`;
          await storage.putPublic(posterKey, posterPath, 'image/jpeg');
          media.posterKey = posterKey;
        } else {
          logger.warn({ mediaId }, 'ffmpeg is not installed: no poster generated for this video');
        }
      }

      await storage.putPublic(fileKey, input, media.mime);
      media.fileKey = fileKey;
    }

    media.status = 'ready';
    media.error = undefined as never;
    await media.save();
    logger.info({ mediaId, type: media.type }, 'Media processed');
  } catch (err) {
    media.status = 'failed';
    media.error = err instanceof Error ? err.message.slice(0, 300) : 'Processing failed';
    await media.save();
    logger.warn({ mediaId, err }, 'Media processing failed');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

/**
 * Processes the file waiting in media.replacement. The new renditions go under a
 * fresh key folder (images/<id>/v<n>/...), because renditions are cached forever by
 * URL. The document switches to them only when every file is stored; then the old
 * files are removed. If anything fails the current image is left exactly as it was.
 */
export async function replaceMedia(mediaId: string): Promise<void> {
  const media = await Media.findById(mediaId);
  if (!media?.replacement) return;
  const next = media.replacement;
  const written: string[] = [];

  try {
    const result = await processImage(await storage.getPrivate(next.originalKey));
    const variants = [];
    for (const v of result.variants) {
      const key = `images/${media._id}/v${next.version}/${v.width}.${v.format}`;
      await storage.putPublic(key, v.buffer, v.mime);
      written.push(key);
      variants.push({ width: v.width, height: v.height, format: v.format, key, bytes: v.buffer.length });
    }

    const oldKeys = (media.variants ?? []).map((v) => v.key);
    const oldOriginal = media.originalKey;
    media.set({
      width: result.width,
      height: result.height,
      variants,
      blurDataUrl: result.blurDataUrl,
      mime: next.mime,
      bytes: next.bytes,
      originalKey: next.originalKey,
      version: next.version,
      ...(next.originalName ? { originalName: next.originalName } : {}),
    });
    media.replacement = undefined as never;
    media.error = undefined as never;
    await media.save();

    await Promise.allSettled([storage.remove('private', oldOriginal), ...oldKeys.map((k) => storage.remove('public', k))]);
    await invalidate(CACHE_TAGS.catalog, CACHE_TAGS.site);
    void revalidateWeb(['catalog', 'site']);
    logger.info({ mediaId, version: next.version }, 'Media replaced');
  } catch (err) {
    await Promise.allSettled([...written.map((k) => storage.remove('public', k)), storage.remove('private', next.originalKey)]);
    media.replacement = undefined as never;
    // The image stays ready and live; the message tells the owner why the new file was not used.
    media.error = err instanceof Error ? err.message.slice(0, 300) : 'The new file could not be processed';
    await media.save();
    logger.warn({ mediaId, err }, 'Media replacement failed');
  }
}

registerHandler(QUEUES.media, async (job) => {
  if (job.name === 'process') await processMedia(String(job.data.mediaId));
  if (job.name === 'replace') await replaceMedia(String(job.data.mediaId));
});
