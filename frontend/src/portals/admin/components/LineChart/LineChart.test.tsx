import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { stubChartWidth } from '../../../../test-utils/admin-charts';
import { renderRoute } from '../../../../test-utils/router';
import { LineChart } from './LineChart';

const pct = (v: number) => `${Math.round(v * 100)}%`;

describe('LineChart', () => {
  let restore: () => void = () => undefined;
  beforeEach(() => {
    restore = stubChartWidth(600);
  });
  afterEach(() => restore());

  it('breaks the line at gaps, marks each point, labels the last value and tooltips every position', async () => {
    const { user } = renderRoute(
      <LineChart
        label="Rate"
        testId="line"
        points={[
          { label: 'A', title: 'Week A', value: 0.1, detail: '1 of 10' },
          { label: 'B', title: 'Week B', value: 0.2 },
          { label: 'C', title: 'Week C', value: null },
          { label: 'D', title: 'Week D', value: 0.3 },
        ]}
        formatValue={pct}
      />,
    );
    const chart = screen.getByRole('img', { name: 'Rate' });
    expect(chart.querySelectorAll('path.line')).toHaveLength(2);
    expect(chart.querySelectorAll('circle.dot')).toHaveLength(3);
    expect(chart.querySelector('.end-label')).toHaveTextContent('30%');
    const hits = chart.querySelectorAll('rect.hit');
    expect(hits).toHaveLength(4);
    await user.hover(hits[0]!);
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('10%');
    expect(tooltip).toHaveTextContent('Week A');
    expect(tooltip).toHaveTextContent('1 of 10');
    await user.hover(hits[2]!);
    expect(await screen.findByText('No data')).toBeInTheDocument();
  });

  it('centres a single point', () => {
    renderRoute(
      <LineChart
        label="One"
        testId="line"
        points={[{ label: 'A', title: 'A', value: 0 }]}
        formatValue={pct}
      />,
    );
    const dot = screen.getByRole('img', { name: 'One' }).querySelector('circle.dot');
    expect(Number(dot?.getAttribute('cx'))).toBeGreaterThan(200);
  });
});
