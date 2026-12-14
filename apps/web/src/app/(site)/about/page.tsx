import Link from 'next/link';
import { notFound } from 'next/navigation';
import { textPageMetadata } from '@/components/site/TextPage';
import { StaticPicture } from '@/components/ui/StaticPicture';
import { ABOUT } from '@/features/home/content';
import { getPage, getSite } from '@/lib/site-data';

export const generateMetadata = () => textPageMetadata('about', '/about');

/** The about page: the introduction from the dashboard beside a photo, three facts, then the way to the catalogue. */
export default async function AboutPage() {
  const [page, { settings }] = await Promise.all([getPage('about'), getSite()]);
  if (!page) notFound();
  const kg = settings.minimumOrder?.kg ?? 0;
  const facts = [...ABOUT.facts, { title: ABOUT.trade.title, text: `${kg > 0 ? `Minimum order ${kg} kg. Mix and match any styles. ` : ''}${ABOUT.trade.text}` }];

  return (
    <article>
      <section className="mx-auto grid max-w-[1400px] items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-10 lg:py-20">
        <div>
          <p className="text-[12px] uppercase tracking-[.3em] text-terracotta-600">{page.title}</p>
          <h1 className="mt-4 font-display text-4xl leading-[1.04] [text-wrap:balance] sm:text-6xl">{ABOUT.heading}</h1>
          <div className="prose-rt mt-5 text-[17px]" dangerouslySetInnerHTML={{ __html: page.bodyHtml }} />
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="/collections" className="btn-terra rounded-full px-7 py-3.5 text-[15px]">
              Browse the collection
            </Link>
            <Link href="/contact" className="btn-line rounded-full px-7 py-3.5 text-[15px]">
              Contact us
            </Link>
          </div>
        </div>
        <div className="relative h-[360px] overflow-hidden rounded bg-sand-200 sm:h-[500px] lg:h-[620px]">
          <StaticPicture base="/home/about" widths={[600, 1200]} sizes="(min-width:1024px) 50vw, 100vw" alt="A wooden door and tiles in Morocco" priority className="absolute inset-0 h-full w-full object-cover object-[50%_60%]" />
        </div>
      </section>

      <section aria-label="What we offer" className="bg-sand-100">
        <div className="mx-auto grid max-w-[1400px] gap-4 px-4 py-14 sm:px-6 md:grid-cols-3 lg:gap-6 lg:px-10">
          {facts.map((f) => (
            <div key={f.title} className="rounded-lg bg-sand-50 p-7">
              <h2 className="font-display text-2xl">{f.title}</h2>
              <p className="mt-2 leading-relaxed text-ink-soft">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6 lg:py-24">
        <h2 className="font-display text-3xl sm:text-5xl">{ABOUT.closing.title}</h2>
        <p className="mt-4 text-[17px] leading-relaxed text-ink-soft">{ABOUT.closing.text}</p>
        <Link href="/collections" className="btn-terra mt-7 inline-block rounded-full px-7 py-3.5 text-[15px]">
          Browse the collection
        </Link>
      </section>
    </article>
  );
}
