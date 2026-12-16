'use client';

import { useEffect } from 'react';
import { useSiteSelector } from '@/store/site/hooks';

type Gtag = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

/** Which contact link was pressed, if it was one. */
function contactEvent(href: string): string | null {
  if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//i.test(href)) return 'whatsapp_click';
  if (href.startsWith('tel:')) return 'phone_click';
  if (href.startsWith('mailto:')) return 'email_click';
  return null;
}

function load(id: string) {
  if (window.gtag) return;
  window.dataLayer = window.dataLayer ?? [];
  // gtag.js reads the arguments object itself, so this cannot be an arrow function with a rest array.
  window.gtag = function gtag() {
    window.dataLayer!.push(arguments);
  };
  window.gtag('consent', 'default', {
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
  });
  window.gtag('js', new Date());
  window.gtag('config', id);

  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/**
 * Google Analytics, only for visitors who accepted tracking. Until then nothing
 * is requested from Google and no cookie is set. Page views are counted by the
 * tag itself; contact links are counted here, wherever they appear on the page.
 */
export function GoogleAnalytics({ id }: { id: string }) {
  const accepted = useSiteSelector((s) => s.consent.hydrated && s.consent.status === 'accepted');

  useEffect(() => {
    if (!id || !accepted) return;
    const disabled = window as unknown as Record<string, boolean>;
    disabled[`ga-disable-${id}`] = false;
    load(id);

    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.('a[href]');
      const name = link && contactEvent(link.getAttribute('href') ?? '');
      if (name) window.gtag?.('event', name, { page_path: window.location.pathname });
    };
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      disabled[`ga-disable-${id}`] = true;
    };
  }, [id, accepted]);

  return null;
}
