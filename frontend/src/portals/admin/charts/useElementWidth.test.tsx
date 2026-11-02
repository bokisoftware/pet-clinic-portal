import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { labelEvery, niceMax, ticks } from './chartScale';
import { useElementWidth } from './useElementWidth';

type Callback = (entries: { contentRect: { width: number } }[]) => void;

const observers: { callback: Callback; disconnect: ReturnType<typeof vi.fn> }[] = [];

class FakeResizeObserver {
  disconnect = vi.fn();
  constructor(public callback: Callback) {
    observers.push(this);
  }
  observe() {
    return undefined;
  }
}

function Probe() {
  const { ref, width } = useElementWidth<HTMLDivElement>();
  return (
    <div ref={ref} data-testid="box">
      {width}
    </div>
  );
}

describe('useElementWidth', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    observers.length = 0;
  });

  it('tracks the observed width and disconnects on unmount', () => {
    vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    const view = render(<Probe />);
    expect(screen.getByTestId('box')).toHaveTextContent('0');
    act(() => observers[0]?.callback([{ contentRect: { width: 320.7 } }]));
    expect(screen.getByTestId('box')).toHaveTextContent('320');
    act(() => observers[0]?.callback([]));
    expect(screen.getByTestId('box')).toHaveTextContent('320');
    view.unmount();
    expect(observers[0]?.disconnect).toHaveBeenCalled();
  });
});

describe('chart scale edge cases', () => {
  it('handles invalid maxima, awkward tick ranges and zero widths', () => {
    expect(niceMax(Number.NaN)).toBe(1);
    expect(niceMax(-3)).toBe(1);
    expect(ticks(7)).toHaveLength(5);
    expect(labelEvery(0, 100)).toBe(1);
    expect(labelEvery(10, 0)).toBe(1);
  });
});
