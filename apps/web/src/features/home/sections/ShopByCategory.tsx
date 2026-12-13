import Link from 'next/link';
import type { ReactNode } from 'react';
import { CategoryThumb } from '@/components/site/CategoryThumb';
import { categoryHref } from '@/components/site/nav';
import { cn } from '@/lib/cn';
import type { Taxonomy } from '@/types/api';
import { minimumMessage } from '../content';

const SIZES = '(min-width:1024px) 25vw, 50vw';

const styles = (n: number) => `${n} ${n === 1 ? 'style' : 'styles'}`;

function Card({ href, name, count, children }: { href: string; name: string; count: number; children: ReactNode }) {
  return (
    <Link href={href} className="group block rounded-md bg-white p-1.5 pb-2.5 shadow-[0_18px_40px_-18px_rgba(43,33,25,.35)] lg:p-2.5 lg:pb-3.5">
      <span className="relative block aspect-[4/5] overflow-hidden rounded bg-sand-200">{children}</span>
      <span className="mt-2.5 flex flex-col px-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
        <span className="font-display text-lg sm:text-[22px]">{name}</span>
        <span className="shrink-0 text-[13px] text-ink-soft">{styles(count)}</span>
      </span>
    </Link>
  );
}

const photo = 'object-[50%_25%] transition-transform duration-700 group-hover:scale-[1.04]';

interface Props {
  categories: Taxonomy[];
  /** Published styles across the whole catalogue. */
  total: number;
  /** Minimum order weight from Settings; 0 keeps the unit minimum wording. */
  minimumKg: number;
  /** Lifts the cards over the bottom of the banner, when the banner is right above. */
  overlap: boolean;
}

/** A row of category cards with a last card for the whole collection. */
export function ShopByCategory({ categories, total, minimumKg, overlap }: Props) {
  if (categories.length === 0) return null;
  return (
    <section
      aria-labelledby="categories-heading"
      className={cn('relative z-[3] mx-auto max-w-[1400px] px-4 pb-4 sm:px-6 lg:px-10', overlap ? 'lg:-mt-16 lg:[@media(min-height:800px)]:-mt-24' : 'pt-12')}
    >
      <h2 id="categories-heading" className="sr-only">
        Shop by category
      </h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-6">
        {categories.map((c) => (
          <Card key={c.id} href={categoryHref(c.slug)} name={c.name} count={c.publishedCount ?? 0}>
            <CategoryThumb image={c.image} alt={c.name} sizes={SIZES} className={photo} />
          </Card>
        ))}
        <Card href="/collections" name="All styles" count={total}>
          {/* eslint-disable-next-line @next/next/no-img-element -- ships with the site, already sized */}
          <img src="/home/all-styles.jpg" alt="" loading="lazy" className={cn('absolute inset-0 h-full w-full object-cover', photo)} />
        </Card>
      </div>
      <div className="mt-5 flex flex-col justify-between gap-2 text-[14.5px] text-ink-soft sm:flex-row sm:items-center">
        <span>{minimumMessage(minimumKg)}</span>
        <Link href="/collections" className="self-start border-b border-current pb-0.5 text-ink">
          View the full collection →
        </Link>
      </div>
    </section>
  );
}
