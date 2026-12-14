import { ResponsiveImage } from '@/components/ui/ResponsiveImage';
import { StaticPicture } from '@/components/ui/StaticPicture';
import type { BlockData, Media } from '@/types/api';

/** Photos that ship with the website, used for any place where none is uploaded. */
const FALLBACK = ['/home/story-1', '/home/story-2', '/home/story-3'];

/** "Made in Morocco" band: a short introduction over three tall photos. */
export function Story({ data, images }: { data: BlockData<'story'>; images: Array<Media | null> }) {
  return (
    <section aria-labelledby="made-heading" className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 lg:px-10 lg:py-28">
      <div className="reveal grid gap-5 lg:grid-cols-2 lg:items-end lg:gap-20">
        <div>
          <p className="text-[12px] uppercase tracking-[.3em] text-terracotta-600">Made in Morocco</p>
          <h2 id="made-heading" className="mt-4 font-display text-4xl leading-[1.06] sm:text-5xl">
            {data.heading}
          </h2>
        </div>
        {data.body && <p className="max-w-[560px] text-[17px] leading-relaxed text-ink-soft">{data.body}</p>}
      </div>
      <div className="mt-9 grid gap-5 sm:grid-cols-3">
        {data.items.map((item, i) => (
          <figure key={i} className="reveal" data-delay={String(i + 1)}>
            <div className="relative aspect-[2/3] overflow-hidden rounded bg-sand-200">
              {images[i] ? (
                <ResponsiveImage media={images[i]} alt={item.title} sizes="(min-width:640px) 33vw, 100vw" fill className="object-cover" />
              ) : (
                <StaticPicture base={FALLBACK[i] ?? FALLBACK[0]!} widths={[450, 900]} sizes="(min-width:640px) 33vw, 100vw" alt={item.title} className="absolute inset-0 h-full w-full object-cover" />
              )}
            </div>
            {item.title && <figcaption className="mt-2.5 text-[13.5px] text-ink-soft">{item.title}</figcaption>}
          </figure>
        ))}
      </div>
    </section>
  );
}
