import { useState, useEffect, useRef } from 'react';

/**
 * useResizeObserver - React hook that monitors the width of a DOM element using a ResizeObserver.
 *
 * Returns a tuple containing:
 * 1. A mutable ref to attach to the observed DOM element.
 * 2. The observed width of the element in pixels (null until initially measured on mount).
 */
export function useResizeObserver<T extends HTMLElement>() {
  const [width, setWidth] = useState<number | null>(null);
  const elementRef = useRef<T | null>(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    // Set initial width on mount
    setWidth(element.getBoundingClientRect().width);

    const observer = new ResizeObserver((entries) => {
      if (!entries || entries.length === 0) return;

      const entry = entries[0];
      // Using contentRect.width is standard for sizing boxes
      setWidth(entry.contentRect.width);
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, []);

  return [elementRef, width] as const;
}
