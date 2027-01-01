import { useMemo, useSyncExternalStore } from 'react';

export default function useMinWidth(minWidth: number) {
  const store = useMemo(() => {
    const media = typeof window !== 'undefined'
      ? window.matchMedia?.(`(min-width: ${minWidth}px)`)
      : undefined;

    return {
      matches: () => media?.matches ?? false,
      subscribe(callback: () => void) {
        if (!media) return () => {};
        if (media.addEventListener) {
          media.addEventListener('change', callback);
          return () => media.removeEventListener('change', callback);
        }
        media.addListener(callback);
        return () => media.removeListener(callback);
      },
    };
  }, [minWidth]);

  return useSyncExternalStore(store.subscribe, store.matches, () => false);
}
