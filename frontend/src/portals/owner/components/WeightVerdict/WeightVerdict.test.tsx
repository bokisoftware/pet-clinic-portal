import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { maxWeightTrend } from '../../../../test-utils/owner-fixtures';
import { WeightVerdict } from './WeightVerdict';

describe('WeightVerdict', () => {
  it('marks a stable trend as good', () => {
    render(<WeightVerdict trend={{ ...maxWeightTrend, verdict: 'stable' }} />);
    expect(screen.getByTestId('weight-verdict')).toHaveTextContent('Stable');
    expect(screen.getByTestId('weight-verdict').querySelector('.status-dot')).toHaveClass('success');
  });

  it('flags an unusual change as a warning', () => {
    render(
      <WeightVerdict
        trend={{ ...maxWeightTrend, verdict: 'losing', anomaly: true, lastKg: 28, expectedKg: 31 }}
      />,
    );
    expect(screen.getByTestId('weight-verdict')).toHaveTextContent('Lighter than usual');
    expect(screen.getByTestId('weight-verdict').querySelector('.status-dot')).toHaveClass('warning');
  });

  it('renders nothing without a verdict', () => {
    const { container } = render(<WeightVerdict trend={{ ...maxWeightTrend, verdict: null }} />);
    expect(container).toBeEmptyDOMElement();
  });
});
