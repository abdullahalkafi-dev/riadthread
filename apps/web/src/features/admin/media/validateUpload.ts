import { UPLOAD_LIMITS, type MediaType } from '@riad/shared';

const mb = (bytes: number) => Math.round(bytes / 1024 / 1024);

/** Browsers report no type for .glb files, so the extension decides. */
function kindOf(file: File): MediaType | null {
  if ((UPLOAD_LIMITS.image.mimes as readonly string[]).includes(file.type)) return 'image';
  if ((UPLOAD_LIMITS.video.mimes as readonly string[]).includes(file.type)) return 'video';
  if ((UPLOAD_LIMITS.document.mimes as readonly string[]).includes(file.type)) return 'document';
  if (file.type === 'model/gltf-binary' || file.name.toLowerCase().endsWith('.glb')) return 'model';
  return null;
}

/**
 * Checks a file before it is uploaded, so obvious problems are caught instantly.
 * The API repeats every check from the real file bytes; this only saves a round trip.
 * Image dimensions are never checked: small photos are accepted and tagged afterwards.
 * Returns a readable message, or null when the file looks fine.
 */
export function validateUpload(file: File, allowed: readonly MediaType[] = ['image', 'video', 'model', 'document']): string | null {
  const kind = kindOf(file);
  if (!kind) return `${file.name}: that file type is not supported. Use JPG, PNG, WebP, AVIF, MP4, WebM, GLB or PDF`;
  if (!allowed.includes(kind)) {
    const names = allowed.map((a) => (a === 'model' ? '3D model' : a)).join(' or ');
    return `${file.name}: please choose a ${names} file here`;
  }
  const limit = UPLOAD_LIMITS[kind];
  if (file.size > limit.maxBytes) return `${file.name}: that file is too large. The limit is ${mb(limit.maxBytes)} MB`;
  return null;
}
