import { fileTypeFromFile } from 'file-type';
import { closeSync, openSync, readSync } from 'node:fs';
import { unlink } from 'node:fs/promises';
import { LOW_RESOLUTION_SHORT_SIDE, UPLOAD_LIMITS, isEnhancedFileName, type MediaCounts, type MediaListQuery, type MediaType, type MediaUsageSummary } from '@riad/shared';
import { logger } from '../../config/logger';
import { CACHE_TAGS, invalidate } from '../../lib/cache';
import { readImageInfo } from '../../lib/images';
import { enqueue, QUEUES } from '../../lib/queue';
import { revalidateWeb } from '../../lib/revalidate';
import { storage } from '../../lib/storage';
import { AppError } from '../../utils/AppError';
import { escapeRegex } from '../../utils/text';
import { toMediaDto, type MediaDto } from './media.dto';
import { Media, type MediaDoc } from './media.model';
import { isMediaReferenced } from './media.refs';
import { placedMediaIds, referencedIds, usageSummaries } from './media.usage';

/** Reads the first bytes: glTF and PDF are identified by their magic numbers. */
function sniff(path: string): 'model/gltf-binary' | 'application/pdf' | null {
  const fd = openSync(path, 'r');
  try {
    const head = Buffer.alloc(8);
    readSync(fd, head, 0, 8, 0);
    if (head.subarray(0, 4).toString('latin1') === 'glTF') return 'model/gltf-binary';
    if (head.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
    return null;
  } finally {
    closeSync(fd);
  }
}

function kindOf(mime: string): MediaType | null {
  if ((UPLOAD_LIMITS.image.mimes as readonly string[]).includes(mime)) return 'image';
  if ((UPLOAD_LIMITS.video.mimes as readonly string[]).includes(mime)) return 'video';
  if ((UPLOAD_LIMITS.model.mimes as readonly string[]).includes(mime)) return 'model';
  if ((UPLOAD_LIMITS.document.mimes as readonly string[]).includes(mime)) return 'document';
  return null;
}

export interface UploadedFile {
  path: string;
  originalname: string;
  size: number;
}

/** What the bytes of an upload really are, plus its size rules checked. Small photos are fine; only broken or unsupported files are refused. */
async function inspectUpload(file: UploadedFile): Promise<{ detected: string; kind: MediaType; dimensions: { width: number; height: number } | undefined }> {
  const detected = (await fileTypeFromFile(file.path))?.mime ?? sniff(file.path);
  const kind = detected ? kindOf(detected) : null;
  if (!detected || !kind) {
    throw AppError.unprocessable('That file type is not supported. Use JPG, PNG, WebP, AVIF, MP4, WebM, GLB or PDF');
  }

  const limits = UPLOAD_LIMITS[kind];
  if (file.size > limits.maxBytes) {
    throw AppError.unprocessable(`That file is too large. The limit is ${Math.round(limits.maxBytes / 1024 / 1024)} MB`);
  }

  let dimensions: { width: number; height: number } | undefined;
  if (kind === 'image') {
    try {
      dimensions = await readImageInfo(file.path);
    } catch {
      throw AppError.unprocessable('That image could not be read. It may be damaged');
    }
  }
  return { detected, kind, dimensions };
}

/**
 * Validates an upload from its real bytes, stores the original privately and
 * queues processing. The temporary file is always removed.
 */
export async function createFromUpload(file: UploadedFile, userId: string): Promise<MediaDto> {
  try {
    const { detected, kind, dimensions } = await inspectUpload(file);

    const media = await Media.create({
      type: kind,
      status: 'processing',
      originalName: file.originalname.slice(0, 200),
      isEnhanced: kind === 'image' && isEnhancedFileName(file.originalname),
      mime: detected,
      bytes: file.size,
      originalKey: 'pending',
      ...(dimensions ?? {}),
      createdBy: userId,
    });
    const originalKey = `originals/${media._id}`;
    try {
      await storage.putPrivate(originalKey, file.path, detected);
    } catch (err) {
      await media.deleteOne();
      throw err;
    }
    media.originalKey = originalKey;
    await media.save();

    await enqueue(QUEUES.media, 'process', { mediaId: String(media._id) }, { jobId: `media-${media._id}` });
    return toMediaDto(media.toObject() as unknown as MediaDoc);
  } finally {
    await unlink(file.path).catch(() => undefined);
  }
}

export async function retryProcessing(id: string) {
  const media = await Media.findById(id);
  if (!media) throw AppError.notFound('Media not found');
  if (media.status !== 'failed') throw AppError.conflict('Only failed uploads can be retried');
  media.status = 'processing';
  media.error = undefined as never;
  await media.save();
  // A fresh job id is required: BullMQ ignores a job id it has already seen.
  await enqueue(QUEUES.media, 'process', { mediaId: id }, { jobId: `media-${id}-${Date.now()}` });
  return toMediaDto(media.toObject() as unknown as MediaDoc);
}

/** Images whose shorter side is below the low-resolution line. */
const LOW_RES: Record<string, unknown> = {
  type: 'image',
  width: { $gt: 0 },
  height: { $gt: 0 },
  $expr: { $lt: [{ $min: ['$width', '$height'] }, LOW_RESOLUTION_SHORT_SIDE] },
};

export type MediaListItem = MediaDto & { usage: MediaUsageSummary };

/**
 * One page of the library. Every row carries where the file is used, and the tab
 * counters come with it. The number of queries is fixed however many rows there
 * are: lists of used and placed ids, the page itself, and one usage lookup.
 */
export async function listMedia(q: MediaListQuery): Promise<{ items: MediaListItem[]; total: number; counts: MediaCounts }> {
  const used = await referencedIds();
  const and: Record<string, unknown>[] = [];
  if (q.type) and.push({ type: q.type });
  if (q.status) and.push({ status: q.status });
  if (q.q) and.push({ originalName: new RegExp(escapeRegex(q.q), 'i') });
  if (q.use === 'used') and.push({ _id: { $in: used } });
  if (q.use === 'unused') and.push({ _id: { $nin: used } });
  if (q.lowRes) and.push(LOW_RES);
  if (q.productId || q.categoryId) and.push({ _id: { $in: await placedMediaIds(q) } });
  const filter: Record<string, unknown> = and.length > 0 ? { $and: and } : {};

  const [docs, total, all, usedImages, lowRes] = await Promise.all([
    Media.find(filter)
      .sort({ createdAt: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    Media.countDocuments(filter),
    Media.countDocuments({ type: 'image' }),
    Media.countDocuments({ type: 'image', _id: { $in: used } }),
    Media.countDocuments(LOW_RES),
  ]);
  const usage = await usageSummaries(docs.map((d) => String(d._id)));
  return {
    items: docs.map((d) => ({ ...toMediaDto(d as unknown as MediaDoc), usage: usage.get(String(d._id))! })),
    total,
    counts: { all, unused: all - usedImages, used: usedImages, lowRes },
  };
}

/**
 * Swaps the content of a photo while keeping its id, so every product and page
 * that uses it updates by itself. The new file is stored and queued here; the
 * live image stays untouched until the worker has processed the new one.
 */
export async function replaceFromUpload(id: string, file: UploadedFile): Promise<MediaDto> {
  try {
    const media = await Media.findById(id);
    if (!media) throw AppError.notFound('Media not found');
    if (media.type !== 'image') throw AppError.unprocessable('Only photos can be replaced');
    if (media.replacement) throw AppError.conflict('A new file for this photo is already being processed');

    const { detected, kind, dimensions } = await inspectUpload(file);
    if (kind !== 'image') throw AppError.unprocessable('Choose an image (JPG, PNG, WebP or AVIF) to replace a photo');

    const version = (media.version ?? 0) + 1;
    const originalKey = `originals/${id}-v${version}`;
    await storage.putPrivate(originalKey, file.path, detected);
    media.replacement = {
      version,
      originalKey,
      originalName: file.originalname.slice(0, 200),
      mime: detected,
      bytes: file.size,
      ...(dimensions ?? {}),
    };
    media.error = undefined as never;
    await media.save();

    await enqueue(QUEUES.media, 'replace', { mediaId: id }, { jobId: `media-replace-${id}-${version}` });
    return toMediaDto(media.toObject() as unknown as MediaDoc);
  } finally {
    await unlink(file.path).catch(() => undefined);
  }
}

export async function getMedia(id: string) {
  const doc = await Media.findById(id).lean();
  if (!doc) throw AppError.notFound('Media not found');
  return toMediaDto(doc as unknown as MediaDoc);
}

/**
 * Loads many media documents with ONE query and returns them keyed by id.
 * Every module that needs images uses this instead of looking them up one by one.
 */
export async function loadMedia(ids: Array<string | null | undefined>): Promise<Map<string, MediaDto>> {
  const unique = [...new Set(ids.filter((v): v is string => !!v))];
  if (unique.length === 0) return new Map();
  const docs = await Media.find({ _id: { $in: unique } }).lean();
  return new Map(docs.map((d) => [String(d._id), toMediaDto(d as unknown as MediaDoc)]));
}

/** Marks an image as enhanced or as a real photo; every page showing it updates. */
export async function setImageOrigin(id: string, isEnhanced: boolean) {
  const media = await Media.findById(id);
  if (!media) throw AppError.notFound('Media not found');
  if (media.type !== 'image') throw AppError.unprocessable('Only photos can be marked as enhanced');
  media.isEnhanced = isEnhanced;
  await media.save();
  await invalidate(CACHE_TAGS.catalog, CACHE_TAGS.site);
  void revalidateWeb(['catalog', 'site']);
  return toMediaDto(media.toObject() as unknown as MediaDoc);
}

export async function deleteMedia(id: string) {
  const media = await Media.findById(id);
  if (!media) throw AppError.notFound('Media not found');
  if (await isMediaReferenced(id)) {
    throw AppError.conflict('This file is used on the website. Replace it before deleting');
  }
  const keys = [
    ...(media.variants ?? []).map((v) => v.key),
    ...(media.fileKey ? [media.fileKey] : []),
    ...(media.posterKey ? [media.posterKey] : []),
  ];
  await Promise.allSettled([
    storage.remove('private', media.originalKey),
    ...(media.replacement ? [storage.remove('private', media.replacement.originalKey)] : []),
    ...keys.map((k) => storage.remove('public', k)),
  ]);
  await media.deleteOne();
  logger.info({ id }, 'Media deleted');
}
