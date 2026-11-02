import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { WeightChart } from './WeightChart';

const points = [
  { at: '2026-01-10T09:00:00.000Z', kg: 30 },
  { at: '2026-03-10T09:00:00.000Z', kg: 30 },
  { at: '2026-06-01T09:00:00.000Z', kg: 28.6 },
];

describe('WeightChart', () => {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth');

  beforeEach(() => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 400 });
  });
  afterEach(() => {
    if (original) Object.defineProperty(HTMLElement.prototype, 'clientWidth', original);
  });

  it('shows the latest weight and the change since the previous one', () => {
    render(<WeightChart points={points} />);
    expect(screen.getByTestId('weight-latest')).toHaveTextContent('28.6 kg');
    expect(screen.getByText(/−1\.4 kg since/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Weight over time' })).toBeInTheDocument();
  });

  it('follows the pointer to the nearest point and returns to the latest on leave', () => {
    render(<WeightChart points={points} />);
    const plot = screen.getByRole('img', { name: 'Weight over time' });
    fireEvent.pointerMove(plot, { clientX: 41 });
    expect(screen.getByTestId('weight-latest')).toHaveTextContent('30 kg');
    fireEvent.pointerLeave(plot);
    expect(screen.getByTestId('weight-latest')).toHaveTextContent('28.6 kg');
  });

  it('draws a single measurement without a change line', () => {
    render(<WeightChart points={[points[0]!]} />);
    expect(screen.getByTestId('weight-latest')).toHaveTextContent('30 kg');
    expect(screen.queryByText(/since/)).not.toBeInTheDocument();
  });
});
