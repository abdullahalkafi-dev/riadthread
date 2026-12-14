import type { CSSProperties } from 'react';

interface Props {
  /** Path without width and extension, e.g. "/home/hero" for /home/hero-828.avif. */
  base: string;
  /** The widths that exist on disk, smallest first. */
  widths: number[];
  /** What the browser should assume about the rendered width, e.g. "(min-width:1024px) 25vw, 50vw". */
  sizes: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  /** Above the fold: load at once and first. */
  priority?: boolean;
}

const set = (base: string, widths: number[], ext: string) => widths.map((w) => `${base}-${w}.${ext} ${w}w`).join(', ');

/**
 * A photo that ships with the website, in several sizes and two formats, so a phone downloads
 * a small file and a big screen a sharp one. The files are made by docs/performance/optimise-photos.cjs.
 */
export function StaticPicture({ base, widths, sizes, alt, className, style, priority = false }: Props) {
  const middle = widths[Math.floor((widths.length - 1) / 2)] ?? widths[0];
  return (
    <picture>
      <source type="image/avif" srcSet={set(base, widths, 'avif')} sizes={sizes} />
      {/* eslint-disable-next-line @next/next/no-img-element -- already sized, see above */}
      <img
        src={`${base}-${middle}.jpg`}
        srcSet={set(base, widths, 'jpg')}
        sizes={sizes}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        className={className}
        style={style}
      />
    </picture>
  );
}
