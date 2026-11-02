import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { stubChartWidth } from '../../../../test-utils/admin-charts';
import { renderRoute } from '../../../../test-utils/router';
import { BarChart } from './BarChart';

const euros = (cents: number) => `€${(cents / 100).toFixed(2)}`;

describe('BarChart', () => {
  let restore: () => void = () => undefined;
  beforeEach(() => {
    restore = stubChartWidth(600);
  });
  afterEach(() => restore());

  it('draws a bar per positive value, a legend for several series and labels each category', () => {
    renderRoute(
      <BarChart
        label="Revenue"
        testId="chart"
        categories={['Aug', 'Sep', 'Oct']}
        series={[
          { key: 'issued', label: 'Issued', tone: 'muted', values: [1000, 2000, 0] },
          { key: 'paid', label: 'Paid', tone: 'primary', values: [500, null, 300] },
        ]}
        formatValue={euros}
      />,
    );
    const chart = screen.getByRole('img', { name: 'Revenue' });
    expect(chart.querySelectorAll('rect.bar')).toHaveLength(4);
    expect(chart.querySelectorAll('rect.bar.muted')).toHaveLength(2);
    expect(screen.getByText('Issued')).toBeInTheDocument();
    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.getByText('Sep')).toBeInTheDocument();
    expect(screen.getAllByText('€0.00').length).toBeGreaterThan(0);
  });

  it('shows the values of a category in a tooltip on hover, with no data for gaps', async () => {
    const { user } = renderRoute(
      <BarChart
        label="Revenue"
        testId="chart"
        categories={['Aug', 'Sep']}
        tooltipTitles={['August 2026', 'September 2026']}
        series={[
          { key: 'issued', label: 'Issued', tone: 'muted', values: [1000, 2000] },
          { key: 'paid', label: 'Paid', tone: 'primary', values: [500, null] },
        ]}
        formatValue={euros}
        formatTick={(cents) => `${cents / 100}`}
      />,
    );
    const hits = screen.getByRole('img', { name: 'Revenue' }).querySelectorAll('rect.hit');
    await user.hover(hits[1]!);
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('September 2026');
    expect(tooltip).toHaveTextContent('Issued: €20.00');
    expect(tooltip).toHaveTextContent('Paid: no data');
  });

  it('omits the legend and series names for a single series', async () => {
    const { user } = renderRoute(
      <BarChart
        label="Rate"
        testId="chart"
        categories={['Mon']}
        series={[{ key: 'rate', label: 'Rate', tone: 'primary', values: [0.2] }]}
        formatValue={(v) => `${v * 100}%`}
      />,
    );
    expect(screen.queryByText('Rate')).not.toBeInTheDocument();
    await user.hover(screen.getByRole('img', { name: 'Rate' }).querySelector('rect.hit')!);
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Mon20%');
  });

  it('stacks series on one column with a gap, rounding only the top segment', () => {
    renderRoute(
      <BarChart
        stacked
        label="Outcomes"
        testId="chart"
        categories={['W1', 'W2']}
        series={[
          { key: 'done', label: 'Completed', tone: 'primary', values: [6, 0] },
          { key: 'missed', label: 'No-show', tone: 'accent', values: [2, 3] },
          { key: 'off', label: 'Cancelled', tone: 'faint', values: [0, 0] },
        ]}
        formatValue={String}
      />,
    );
    const chart = screen.getByRole('img', { name: 'Outcomes' });
    expect(chart.querySelectorAll('rect.bar.primary')).toHaveLength(1);
    expect(chart.querySelectorAll('path.bar.accent')).toHaveLength(2);
    expect(chart.querySelectorAll('.bar.faint')).toHaveLength(0);
    const done = chart.querySelector('rect.bar.primary');
    const missed = chart.querySelector('path.bar.accent');
    expect(Number(done?.getAttribute('width'))).toBeLessThanOrEqual(24);
    const top = Number(done?.getAttribute('y'));
    const pathBottom = Number(/^M[\d.]+,([\d.]+)/.exec(missed?.getAttribute('d') ?? '')?.[1]);
    expect(top - pathBottom).toBeCloseTo(2);
    expect(screen.getByText('Cancelled')).toBeInTheDocument();
  });
});
