import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { textPageMetadata } from '@/components/site/TextPage';
import { WhatsAppIcon } from '@/components/site/icons';
import { ContactForm } from '@/features/enquiry/ContactForm';
import { CONTACT } from '@/features/home/content';
import { telLink, whatsappLink } from '@/lib/contact';
import { getPage, getSite } from '@/lib/site-data';

export const generateMetadata = () => textPageMetadata('contact', '/contact');

interface Way {
  title: string;
  text: string;
  action: string;
  href: string;
  icon: ReactNode;
  external?: boolean;
  primary?: boolean;
}

const stroke = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 } as const;

/** The contact page: the three ways to reach us, common questions from the dashboard, and a message form. */
export default async function ContactPage() {
  const [page, { settings, blocks }] = await Promise.all([getPage('contact'), getSite()]);
  if (!page) notFound();
  const { email, phone, address } = settings.business;
  const whatsapp = whatsappLink(settings);
  const tel = telLink(phone);
  const questions = blocks.faq?.items.filter((i) => i.q && i.a) ?? [];

  const ways: Way[] = [
    ...(whatsapp ? [{ title: 'WhatsApp', text: CONTACT.whatsappText, action: 'Message us', href: whatsapp, external: true, primary: true, icon: <WhatsAppIcon size={22} /> }] : []),
    ...(tel
      ? [{ title: 'Phone', text: phone, action: 'Call us', href: tel, icon: <svg {...stroke} aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg> }]
      : []),
    ...(email
      ? [{ title: 'Email', text: email, action: 'Write to us', href: `mailto:${email}`, icon: <svg {...stroke} aria-hidden="true"><path d="M3 6h18v12H3zM3 7l9 7 9-7" /></svg> }]
      : []),
  ];

  return (
    <article>
      <header className="bg-sand-100">
        <div className="mx-auto max-w-2xl px-4 py-14 text-center sm:px-6 lg:py-20">
          <p className="text-[12px] uppercase tracking-[.3em] text-terracotta-600">{page.title}</p>
          <h1 className="mt-4 font-display text-4xl leading-[1.04] [text-wrap:balance] sm:text-6xl">{CONTACT.heading}</h1>
          <div className="prose-rt mt-3 text-[17px]" dangerouslySetInnerHTML={{ __html: page.bodyHtml }} />
          {address && <p className="mt-2 text-ink-soft">{address}</p>}
        </div>
      </header>

      <section aria-label="Ways to reach us" className="mx-auto grid max-w-[1400px] gap-4 px-4 py-14 sm:px-6 md:grid-cols-3 lg:gap-6 lg:px-10 lg:py-20">
        {ways.map((way) => (
          <div key={way.title} className="rounded-lg border border-sand-300 bg-white px-6 py-9 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-sand-100 text-terracotta-600">{way.icon}</span>
            <h2 className="mt-4 font-display text-2xl">{way.title}</h2>
            <p className="mt-1.5 break-words text-ink-soft">{way.text}</p>
            <a
              href={way.href}
              {...(way.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              className={`${way.primary ? 'btn-terra' : 'btn-line'} mt-5 inline-block rounded-full px-6 py-3 text-[15px]`}
            >
              {way.action}
            </a>
          </div>
        ))}
      </section>

      <div className="mx-auto grid max-w-[1400px] items-start gap-12 px-4 pb-16 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-10 lg:pb-24">
        {questions.length > 0 && (
          <section aria-labelledby="questions-heading">
            <p className="text-[12px] uppercase tracking-[.3em] text-terracotta-600">Before you ask</p>
            <h2 id="questions-heading" className="mb-6 mt-4 font-display text-3xl sm:text-4xl">
              Common questions
            </h2>
            {questions.map((item) => (
              <details key={item.q} open className="border-b border-sand-300 py-4">
                <summary className="cursor-pointer font-semibold">{item.q}</summary>
                <p className="mt-2 leading-relaxed text-ink-soft">{item.a}</p>
              </details>
            ))}
          </section>
        )}
        <ContactForm />
      </div>
    </article>
  );
}
