import { env } from '../config/env';
import { logger } from '../config/logger';

/**
 * Cloudflare Turnstile check for public forms. It is optional: without TURNSTILE_SECRET the
 * site has no widget to get a token from, so the check is skipped and the hidden field and
 * rate limit guard the forms. Set it together with NEXT_PUBLIC_TURNSTILE_SITE_KEY.
 */
export async function verifyTurnstile(token: string | undefined, ip?: string): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, ...(ip ? { remoteip: ip } : {}) });
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
      signal: AbortSignal.timeout(5000),
    });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch (err) {
    // If the captcha service is unreachable we fail closed: better a retry than a spam flood.
    logger.warn({ err }, 'Turnstile verification failed');
    return false;
  }
}
