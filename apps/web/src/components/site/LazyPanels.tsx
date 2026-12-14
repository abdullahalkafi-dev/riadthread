'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useSiteSelector } from '@/store/site/hooks';

/*
 * The enquiry list, quick view and search panels are closed when a page opens, so their code is
 * fetched once the browser is idle (or at once if a visitor opens one). This keeps the first
 * moments of a phone visit free for the page itself.
 */
const EnquiryDrawer = dynamic(() => import('@/features/enquiry/EnquiryDrawer').then((m) => m.EnquiryDrawer), { ssr: false });
const QuickEnquiryDrawer = dynamic(() => import('@/features/enquiry/QuickEnquiryDrawer').then((m) => m.QuickEnquiryDrawer), { ssr: false });
const QuickViewDrawer = dynamic(() => import('@/features/catalogue/QuickViewDrawer').then((m) => m.QuickViewDrawer), { ssr: false });
const SearchPanel = dynamic(() => import('@/features/search/SearchPanel').then((m) => m.SearchPanel), { ssr: false });

export function LazyPanels({ suggestions }: { suggestions: string[] }) {
  const [idle, setIdle] = useState(false);
  const opened = useSiteSelector((s) => s.ui.drawer !== null);

  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => setIdle(true), { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(() => setIdle(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  if (!idle && !opened) return null;
  return (
    <>
      <SearchPanel suggestions={suggestions} />
      <EnquiryDrawer />
      <QuickEnquiryDrawer />
      <QuickViewDrawer />
    </>
  );
}
