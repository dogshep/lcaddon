import { useSyncExternalStore } from 'react';

/** Wide enough for two things next to each other. styles.css has the same width. */
export const wideScreen = matchMedia('(min-width: 62.5rem)');

/** Whether a media query fits now. The page follows when that changes. */
export const useMedia = (media: MediaQueryList) =>
  useSyncExternalStore(
    (changed) => {
      media.addEventListener('change', changed);
      return () => media.removeEventListener('change', changed);
    },
    () => media.matches,
  );
