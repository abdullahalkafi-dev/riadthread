import { afterEach, describe, expect, it } from 'vitest';
import { env } from '../config/env';
import { verifyTurnstile } from './turnstile';

describe('verifyTurnstile', () => {
  const original = { mode: env.NODE_ENV, secret: env.TURNSTILE_SECRET };
  afterEach(() => {
    env.NODE_ENV = original.mode;
    env.TURNSTILE_SECRET = original.secret;
  });

  it('lets forms through on a live server that has no captcha keys', async () => {
    env.NODE_ENV = 'production';
    env.TURNSTILE_SECRET = '';
    await expect(verifyTurnstile(undefined)).resolves.toBe(true);
  });

  it('asks for a token once a secret is set', async () => {
    env.TURNSTILE_SECRET = 'secret';
    await expect(verifyTurnstile(undefined)).resolves.toBe(false);
  });
});
