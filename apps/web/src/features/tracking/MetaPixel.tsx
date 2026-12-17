'use client';

import { useEffect } from 'react';
import { useSiteSelector } from '@/store/site/hooks';
import { contactEvent } from './contactLinks';

type Fbq = {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[];
  push: unknown;
  loaded: boolean;
  version: string;
};

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

function load(id: string) {
  if (window.fbq) {
    window.fbq('consent', 'grant');
    return;
  }
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.queue = [];
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  window.fbq = fbq;
  window._fbq = fbq;
  fbq('init', id);
  fbq('track', 'PageView');

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);
}

/**
 * Meta (Facebook and Instagram) pixel, only for visitors who accepted tracking.
 * Switched off until a pixel ID is configured. The pixel counts page changes
 * itself; contact links are counted here.
 */
export function MetaPixel({ id }: { id: string }) {
  const accepted = useSiteSelector((s) => s.consent.hydrated && s.consent.status === 'accepted');

  useEffect(() => {
    if (!id || !accepted) return;
    load(id);

    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href]');
      if (link && contactEvent(link.getAttribute('href') ?? '')) window.fbq?.('track', 'Contact');
    };
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.fbq?.('consent', 'revoke');
    };
  }, [id, accepted]);

  return null;
}
