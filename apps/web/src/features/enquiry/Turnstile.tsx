'use client';

import { createContext, useContext, useEffect, useRef } from 'react';

interface TurnstileApi {
  render: (
    el: HTMLElement,
    options: { sitekey: string; theme: 'light'; size: 'flexible' | 'compact'; callback: (token: string) => void; 'expired-callback': () => void },
  ) => string;
  remove: (id: string) => void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

const SiteKey = createContext('');

/** Hands the server's site key to the forms, so it can be set without rebuilding. */
export function TurnstileProvider({ siteKey, children }: { siteKey: string; children: React.ReactNode }) {
  return <SiteKey.Provider value={siteKey}>{children}</SiteKey.Provider>;
}

/** True when a Cloudflare Turnstile site key is configured. Without one, no widget is shown. */
export function useTurnstileEnabled(): boolean {
  return useContext(SiteKey) !== '';
}

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => reject(new Error('Turnstile failed to load')));
    if (!existing) {
      script.src = SCRIPT;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

/**
 * The anti-spam check shown before sending a form. A token is only valid once,
 * so the parent remounts this (by changing its `key`) after a failed attempt.
 */
export function Turnstile({ onToken }: { onToken: (token: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const siteKey = useContext(SiteKey);

  useEffect(() => {
    const el = host.current;
    if (!siteKey || !el) return;
    let widget: string | undefined;
    let cancelled = false;
    const render = () =>
      loadScript()
        .then(() => {
          if (cancelled || !window.turnstile) return;
          widget = window.turnstile.render(el, {
            sitekey: siteKey,
            theme: 'light',
            // The normal widget is at least 300px wide, wider than a form on a small phone.
            size: el.clientWidth < 300 ? 'compact' : 'flexible',
            callback: onToken,
            'expired-callback': () => onToken(''),
          });
        })
        .catch(() => onToken(''));
    // Cloudflare's script is only fetched once a form comes near the screen.
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        void render();
      },
      { rootMargin: '300px' },
    );
    seen.observe(el);
    return () => {
      cancelled = true;
      seen.disconnect();
      if (widget) window.turnstile?.remove(widget);
    };
  }, [onToken, siteKey]);

  if (!siteKey) return null;
  return <div ref={host} className="min-h-[65px]" />;
}
