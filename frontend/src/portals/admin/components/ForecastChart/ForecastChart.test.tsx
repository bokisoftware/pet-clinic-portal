import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { forecast } from '../../../../test-utils/admin-fixtures';
import { stubChartWidth } from '../../../../test-utils/admin-charts';
import { renderRoute } from '../../../../test-utils/router';
import { ForecastChart } from './ForecastChart';

describe('ForecastChart', () => {
  let restore: () => void = () => undefined;
  beforeEach(() => {
    restore = stubChartWidth(700);
  });
  afterEach(() => restore());

  it('draws actuals, the forecast line with its range band and a today marker', () => {
    renderRoute(<ForecastChart actuals={forecast.actuals} forecast={forecast.days} testId="forecast" />);
    const chart = screen.getByRole('img', { name: 'Appointments per day with forecast' });
    expect(chart.querySelector('path.actual')?.getAttribute('d')).toMatch(/^M/);
    expect(chart.querySelector('path.expected')?.getAttribute('d')).toMatch(/^M/);
    expect(chart.querySelector('path.band')?.getAttribute('d')).toMatch(/Z$/);
    expect(screen.getByText('Today')).toBeInTheDocument();
    expect(chart.querySelectorAll('rect.hit')).toHaveLength(5);
    expect(screen.getByText('80% range')).toBeInTheDocument();
  });

  it('tooltips show the actual count in the past and the expected range in the future', async () => {
    const { user } = renderRoute(
      <ForecastChart actuals={forecast.actuals} forecast={forecast.days} testId="forecast" />,
    );
    const hits = screen.getByRole('img').querySelectorAll('rect.hit');
    await user.hover(hits[1]!);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('7 appointments');
    await user.unhover(hits[1]!);
    await user.hover(hits[4]!);
    expect(await screen.findByText('Expected 6.5 (4.1–8.9)')).toBeInTheDocument();
  });

  it('draws no forecast band or today marker without forecast days', () => {
    renderRoute(<ForecastChart actuals={forecast.actuals} forecast={[]} testId="forecast" />);
    const chart = screen.getByRole('img');
    expect(chart.querySelector('path.band')).toBeNull();
    expect(screen.queryByText('Today')).not.toBeInTheDocument();
  });

  it('draws nothing with fewer than two days', () => {
    renderRoute(
      <ForecastChart actuals={[{ date: '2026-10-31', count: 1 }]} forecast={[]} testId="forecast" />,
    );
    expect(screen.getByTestId('forecast')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});
