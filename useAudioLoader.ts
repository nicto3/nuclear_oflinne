import { RefObject, useEffect, useRef } from 'react';

import { AudioSource } from '../types';

export const useAudioLoader = (
  audioRef: RefObject<HTMLAudioElement | null>,
  src: AudioSource,
) => {
  const prevUrl = useRef<string | null>(null);

  useEffect(() => {
    if (src.protocol === 'hls' || src.protocol === 'mse') {
      // Another hook owns the element now and replaces its src. Forget the
      // last plain URL, otherwise coming back to the same file is skipped
      // and the element keeps the stale source (silent, no error).
      prevUrl.current = null;
      return;
    }

    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    if (src.url !== prevUrl.current) {
      audio.src = src.url;
      audio.load();
      prevUrl.current = src.url;
    }
  }, [src, audioRef]);
};
