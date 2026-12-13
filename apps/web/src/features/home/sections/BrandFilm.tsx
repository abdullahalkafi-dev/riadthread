import { LoopingVideo } from '@/components/ui/LoopingVideo';
import type { BlockData, Media } from '@/types/api';
import { STORY } from '../content';

interface Props {
  data: BlockData<'brandFilm'> | undefined;
  video: Media | null;
  poster: Media | null;
}

/** "Our story" band: headline and the brand film, sized so the whole frame fits on a laptop screen. */
export function BrandFilm({ data, video, poster }: Props) {
  const heading = data?.heading || STORY.heading;
  const posterUrl = poster?.url ?? video?.posterUrl ?? undefined;
  return (
    <section id="story" aria-labelledby="story-heading" className="relative mt-12 scroll-mt-20 overflow-hidden bg-night-900 text-sand-100 lg:mt-20">
      <div className="absolute inset-0 bg-night-glow" />
      <div className="relative mx-auto grid max-w-[1400px] items-end gap-5 px-4 pb-8 pt-14 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-10 lg:pb-10 lg:pt-20">
        <div className="reveal lg:col-span-6">
          <p className="text-[12px] uppercase tracking-[.3em] text-brass-300">{STORY.eyebrow}</p>
          <h2 id="story-heading" className="mt-4 font-display text-4xl leading-[1.04] text-sand-50 sm:text-5xl">
            {heading}
          </h2>
        </div>
        <div className="reveal lg:col-span-5 lg:col-start-8" data-delay="1">
          <p className="text-[17px] leading-relaxed text-sand-200/80">{STORY.body}</p>
        </div>
      </div>

      {video?.url && (
        <div className="relative px-4 pb-14 sm:px-6 lg:px-10 lg:pb-20">
          <div className="mx-auto w-full max-w-[min(1320px,calc((100svh_-_150px)*16/9))] overflow-hidden rounded-xl ring-1 ring-brass-300/40">
            <LoopingVideo className="block aspect-video w-full bg-night-950 object-cover" src={video.url} poster={posterUrl} preload="metadata" disablePictureInPicture aria-label="Brand film" />
          </div>
        </div>
      )}
    </section>
  );
}
