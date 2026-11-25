import type { Media } from '@/types/api';

const POLL_MS = 1500;
const POLL_LIMIT = 80; // about two minutes: long videos finish well within it

/** Still being processed: a new upload, or a replacement file behind a photo that is already live. */
const isBusy = (m: Media) => m.status === 'processing' || m.replacing === true;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Checks a file every moment or two until the server has finished processing
 * it, including a replacement file. Gives up after about two minutes and returns it as it is.
 */
export async function pollUntilSettled(first: Media, load: (id: string) => Promise<Media>): Promise<Media> {
  let media = first;
  for (let i = 0; i < POLL_LIMIT && isBusy(media); i++) {
    await wait(POLL_MS);
    try {
      media = await load(media.id);
    } catch {
      break;
    }
  }
  return media;
}
