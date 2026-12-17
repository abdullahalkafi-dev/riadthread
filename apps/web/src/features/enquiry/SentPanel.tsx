'use client';

import Link from 'next/link';
import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { whatsappLink } from '@/lib/contact';
import { useSiteDispatch } from '@/store/site/hooks';
import { closeDrawer } from '@/store/site/ui.slice';
import { useGetTrackingSettingsQuery } from '../tracking/trackingApi';

/** What the visitor just sent, kept so they can see it arrived as they meant it. */
export interface SentDetails {
  name: string;
  email: string;
  phone: string;
  preferredContact?: string;
  styles: Array<{ label: string; qty: number }>;
}

interface Props {
  reference: string;
  details: SentDetails | null;
  /** True when the server is also e-mailing the visitor a copy. */
  emailed: boolean;
  /** `panel` fills a side drawer; `card` sits in a page. */
  look: 'panel' | 'card';
  onAnother?: () => void;
}

const SHOWN = 4;
const REPLY_BY: Record<string, string> = { whatsapp: ' on WhatsApp', phone: ' by phone', email: ' by email' };

export function SentPanel({ reference, details, emailed, look, onAnother }: Props) {
  const dispatch = useSiteDispatch();
  const { data: settings } = useGetTrackingSettingsQuery();
  const root = useRef<HTMLDivElement>(null);

  // The form was taller than this message, so bring it into view and tell screen readers.
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    root.current?.scrollIntoView({ block: 'start', behavior: look === 'card' ? 'smooth' : 'auto' });
  }, [look]);

  const chat = settings ? whatsappLink(settings) : null;
  const whatsapp = chat ? `${chat.split('?')[0]}?text=${encodeURIComponent(`Hi, I sent enquiry ${reference} on your website.`)}` : null;
  const styles = details?.styles ?? [];
  const firstName = details?.name.trim().split(/\s+/)[0];

  return (
    <div
      ref={root}
      tabIndex={-1}
      role="status"
      className={cn(
        'text-center outline-none',
        look === 'panel' ? 'shrink-0 grow px-6 py-8' : 'scroll-mt-28 rounded-[24px] bg-sand-50 p-6 shadow-[0_40px_80px_-40px_rgba(117,56,35,.5)] sm:p-10',
      )}
    >
      <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#0f6b3a] text-white ring-8 ring-[#0f6b3a]/15">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12.5 9.5 18 20 6.5" />
        </svg>
      </span>
      <h3 className="mt-6 font-display text-3xl sm:text-4xl">Enquiry sent</h3>
      <p className="mt-2 text-ink-soft">
        Thank you{firstName ? `, ${firstName}` : ''}. We have it, and there is no need to send it again.
      </p>

      <dl className="mx-auto mt-6 max-w-md divide-y divide-ink/10 rounded-2xl bg-white px-5 text-left text-sm ring-1 ring-sand-300">
        <Row term="Reference">
          <strong className="text-base tracking-wide">{reference}</strong>
        </Row>
        {styles.length > 0 && (
          <Row term="You sent">
            <ul className="space-y-1">
              {styles.slice(0, SHOWN).map((s) => (
                <li key={s.label}>
                  {s.label}
                  {s.qty > 0 && <span className="text-ink-soft"> · {s.qty} pcs</span>}
                </li>
              ))}
              {styles.length > SHOWN && <li className="text-ink-soft">and {styles.length - SHOWN} more</li>}
            </ul>
          </Row>
        )}
        {details && (
          <Row term="Your details">
            {/* A long address may wrap, preferably just after the @. */}
            <span className="block break-words">
              {details.email.split('@')[0]}@<wbr />
              {details.email.split('@')[1]}
            </span>
            <span className="block">{details.phone}</span>
          </Row>
        )}
      </dl>

      <p className="mx-auto mt-6 max-w-md text-[15px]">
        <strong>What happens next:</strong> we check stock and prices, then reply
        {REPLY_BY[details?.preferredContact ?? ''] ?? ''} within 24 hours.
      </p>
      {emailed && <p className="mt-2 text-sm text-ink-soft">We have emailed you a copy. If you can&apos;t see it, check your spam folder.</p>}

      <div className="mx-auto mt-6 flex max-w-md flex-col gap-3">
        <Link href="/collections" onClick={() => dispatch(closeDrawer())} className="btn-terra block w-full rounded-full py-4 text-[15px]">
          Continue browsing
        </Link>
        {whatsapp && (
          <a href={whatsapp} className="block w-full rounded-full border border-[#0f6b3a]/40 py-3.5 text-[15px] text-[#0f6b3a]">
            Message us on WhatsApp
          </a>
        )}
      </div>
      {onAnother && (
        <button type="button" onClick={onAnother} className="mt-5 text-sm text-terracotta-600 underline underline-offset-4">
          Send another enquiry
        </button>
      )}
    </div>
  );
}

function Row({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[5.75rem_minmax(0,1fr)] gap-3 py-3">
      <dt className="text-ink-soft">{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}
