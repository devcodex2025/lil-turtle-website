/// <reference types="vitest/globals" />
import '@testing-library/jest-dom';

// Mirror min-width changes without retaining unmounted subscribers.
if (typeof window !== 'undefined') Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => {
    const width = query.match(/min-width:\s*(\d+)px/)?.[1];
    const matches = () => width !== undefined && window.innerWidth >= Number(width);
    const listeners = new Set<(event: MediaQueryListEvent) => void>();
    let previous = matches();
    const onResize = () => {
      if (previous === matches()) return;
      previous = matches();
      const event = { matches: previous, media: query } as MediaQueryListEvent;
      listeners.forEach(callback => callback(event));
    };
    return {
      media: query,
      get matches() { return matches(); },
      onchange: null,
      addEventListener(type: string, callback: (event: MediaQueryListEvent) => void) {
        if (type !== 'change') return;
        if (!listeners.size) {
          previous = matches();
          window.addEventListener('resize', onResize);
        }
        listeners.add(callback);
      },
      removeEventListener(type: string, callback: (event: MediaQueryListEvent) => void) {
        if (type !== 'change') return;
        listeners.delete(callback);
        if (!listeners.size) window.removeEventListener('resize', onResize);
      },
    };
  },
});
