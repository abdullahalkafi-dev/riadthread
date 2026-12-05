'use client';

import { useEffect, useRef, type VideoHTMLAttributes } from 'react';

type Props = Omit<VideoHTMLAttributes<HTMLVideoElement>, 'autoPlay' | 'muted' | 'loop' | 'playsInline'>;

const GESTURES = ['touchend', 'click', 'keydown'] as const;

/**
 * A silent video that starts by itself and repeats. Some phones refuse to
 * autoplay (iPhone Low Power Mode, some data savers); there it starts at the
 * visitor's first tap anywhere on the page.
 */
export function LoopingVideo(props: Props) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const stopWaiting = () => GESTURES.forEach((g) => window.removeEventListener(g, retry, true));
    function retry() {
      video?.play().then(stopWaiting, () => undefined);
    }
    video.muted = true;
    video.play().catch((err: unknown) => {
      if (err instanceof Error && err.name === 'NotAllowedError') GESTURES.forEach((g) => window.addEventListener(g, retry, true));
    });
    return stopWaiting;
  }, [props.src]);

  return <video ref={ref} {...props} autoPlay muted loop playsInline />;
}
