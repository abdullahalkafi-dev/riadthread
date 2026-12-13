import Link from 'next/link';
import { ResponsiveImage } from '@/components/ui/ResponsiveImage';
import type { Media } from '@/types/api';

export interface HeroBannerView {
  title: string;
  subtitle: string;
  /** Without an uploaded photo the courtyard that ships with the website is shown. */
  image: Media | null;
  /** Which part of the photo stays in view when it is cropped, as percentages. */
  focusX: number;
  focusY: number;
  href: string;
  ctaText: string;
}

/**
 * The opening banner: one wide photo with the headline on a sand fade. On small
 * screens the photo sits above the text instead of behind it.
 */
export function HeroBanner({ title, subtitle, image, focusX, focusY, href, ctaText }: HeroBannerView) {
  const focus = `${focusX}% ${focusY}%`;
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden bg-sand-50 lg:h-[clamp(440px,calc(100svh_-_210px),760px)] lg:bg-[#e9d6bd]">
      <div className="relative h-[230px] sm:h-[340px] lg:absolute lg:inset-0 lg:h-auto">
        {image ? (
          <ResponsiveImage media={image} alt="" sizes="100vw" fill priority className="object-cover" objectPosition={focus} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- ships with the site, already sized
          <img src="/home/hero.jpg" alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: focus }} />
        )}
      </div>
      <div aria-hidden="true" className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(251,248,242,.95)_0%,rgba(251,248,242,.86)_34%,rgba(251,248,242,0)_62%)] lg:block" />
      <div className="relative mx-auto flex max-w-[1400px] items-center px-4 py-8 sm:px-6 lg:h-full lg:px-10 lg:py-0">
        <div className="lg:max-w-[min(700px,48vw)] lg:pb-14">
          <p className="text-[12px] uppercase tracking-[.3em] text-terracotta-600">Wholesale · Trade only</p>
          <h1 id="hero-heading" className="mt-3 font-display text-[2.2rem] leading-[1.04] [text-wrap:balance] sm:text-5xl lg:mt-4 lg:text-[clamp(36px,min(4.6vw,8.2vh),66px)]">
            {title}
          </h1>
          {subtitle && <p className="mt-4 max-w-[470px] text-[16px] leading-relaxed text-ink-soft lg:text-lg">{subtitle}</p>}
          <div className="mt-6 flex flex-wrap gap-3 lg:mt-7">
            <Link href={href} className="btn-terra rounded-full px-7 py-3.5 text-[15px]">
              {ctaText}
            </Link>
            <Link href="/enquiry" className="btn-line rounded-full px-7 py-3.5 text-[15px]">
              Request trade prices
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
