'use client';

import { reset } from '@/store/site/consent.slice';
import { useSiteDispatch } from '@/store/site/hooks';

/** Forgets the visitor's choice, so the banner asks again. */
export function CookieSettingsButton({ className }: { className?: string }) {
  const dispatch = useSiteDispatch();
  return (
    <button type="button" className={className} onClick={() => dispatch(reset())}>
      Cookie settings
    </button>
  );
}
