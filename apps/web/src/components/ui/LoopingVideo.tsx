'use client';

import { useEffect, useRef, type VideoHTMLAttributes } from 'react';

type Props = Omit<VideoHTMLAttributes<HTMLVideoElement>, 'autoPlay' | 'muted' | 'loop' | 'playsInline' | 'preload'>;

const GESTURES = ['touchend', 'click', 'keydown'] as const;

/**
 * A silent video that repeats forever and starts by itself. It is fetched and started when it is
 * about to scroll into view, not while the page opens, so it never competes with the first screen
 * (a phone on mobile data would otherwise spend its first seconds downloading a video far below).
 * It pauses when it is off screen. Some phones refuse to autoplay (iPhone Low Power Mode, some data
 * savers): there it starts at the visitor's first tap, and is retried when it is seen again.
 */
export function LoopingVideo({ src, poster, ...props }: Props) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    const url = typeof src === "string" ? src : "";
    if (!video || !url) return;
    let visible = false;
    let loaded = false;

    const stopWaiting = () => GESTURES.forEach((g) => window.removeEventListener(g, start, true));
    function start() {
      if (!video || !visible) return;
      video.muted = true;
      video.play().then(stopWaiting, (err: unknown) => {
        if (err instanceof Error && err.name === 'NotAllowedError') GESTURES.forEach((g) => window.addEventListener(g, start, true));
      });
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = !!entry?.isIntersecting;
        if (visible) {
          if (!loaded) {
            loaded = true;
            video.src = url;
            video.load();
          }
          start();
        } else {
          video.pause();
          stopWaiting();
        }
      },
      { rootMargin: '300px 0px' },
    );
    observer.observe(video);
    // The first frame of a paused-then-resumed loop sometimes stalls on phones: nudge it back to life.
    video.addEventListener('stalled', start);
    video.addEventListener('suspend', start);
    return () => {
      observer.disconnect();
      stopWaiting();
      video.removeEventListener('stalled', start);
      video.removeEventListener('suspend', start);
    };
  }, [src]);

  return <video ref={ref} {...props} poster={poster} preload="none" muted loop playsInline />;
}
