import * as React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, renderHook } from '@testing-library/react';
import { useResizeObserver } from './useResizeObserver';

describe('useResizeObserver', () => {
  let observeMock: ReturnType<typeof vi.fn>;
  let disconnectMock: ReturnType<typeof vi.fn>;
  let capturedCallback: ResizeObserverCallback | null = null;

  beforeEach(() => {
    observeMock = vi.fn();
    disconnectMock = vi.fn();
    capturedCallback = null;

    class MockResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        capturedCallback = callback;
      }
      observe = observeMock;
      unobserve = vi.fn();
      disconnect = disconnectMock;
    }

    vi.stubGlobal('ResizeObserver', MockResizeObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns null width and does not observe when ref is not attached to an element', () => {
    const { result } = renderHook(() => useResizeObserver<HTMLDivElement>());
    const [ref, width] = result.current;

    expect(ref.current).toBeNull();
    expect(width).toBeNull();
    expect(observeMock).not.toHaveBeenCalled();
  });

  it('sets initial width from getBoundingClientRect, observes element, updates width on resize entries, and disconnects on unmount', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 320,
      height: 100,
      top: 0,
      left: 0,
      bottom: 100,
      right: 320,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });

    function TestComponent() {
      const [ref, width] = useResizeObserver<HTMLDivElement>();
      return React.createElement(
        'div',
        { ref, 'data-testid': 'observed-box' },
        width === null ? 'null' : String(width),
      );
    }

    const { unmount } = render(React.createElement(TestComponent));

    const box = screen.getByTestId('observed-box');
    expect(box.textContent).toBe('320');
    expect(observeMock).toHaveBeenCalledTimes(1);
    expect(observeMock).toHaveBeenCalledWith(box);
    expect(capturedCallback).not.toBeNull();

    // Calling callback with empty entries array should not change width
    act(() => {
      capturedCallback!([], {} as ResizeObserver);
    });
    expect(box.textContent).toBe('320');

    // Calling callback with nullish entries should not throw or change width
    act(() => {
      capturedCallback!(
        undefined as unknown as ResizeObserverEntry[],
        {} as ResizeObserver,
      );
    });
    expect(box.textContent).toBe('320');

    // Calling callback with valid entry updates width from contentRect.width
    act(() => {
      capturedCallback!(
        [
          {
            contentRect: { width: 768 } as DOMRectReadOnly,
          } as ResizeObserverEntry,
        ],
        {} as ResizeObserver,
      );
    });
    expect(box.textContent).toBe('768');

    expect(disconnectMock).not.toHaveBeenCalled();
    unmount();
    expect(disconnectMock).toHaveBeenCalledTimes(1);
  });
});
