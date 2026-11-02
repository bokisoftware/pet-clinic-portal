import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../../../test-utils/router';
import { Heatmap } from './Heatmap';

describe('Heatmap', () => {
  it('shades each cell by its share of the busiest and tooltips the count', async () => {
    const { user } = renderRoute(
      <Heatmap
        label="Busy"
        testId="heat"
        unit="visits"
        rows={[
          { key: 1, label: 'Mon', title: 'Monday' },
          { key: 2, label: 'Tue', title: 'Tuesday' },
        ]}
        columns={[
          { key: 9, label: '09' },
          { key: 10, label: '10' },
        ]}
        cells={[
          { row: 1, column: 9, count: 4 },
          { row: 2, column: 10, count: 8 },
        ]}
      />,
    );
    const cells = screen.getByTestId('heat').querySelectorAll<HTMLElement>('.cell');
    expect(cells).toHaveLength(4);
    expect(cells[0]?.style.getPropertyValue('--level')).toBe('0.560');
    expect(cells[1]?.dataset['count']).toBe('0');
    expect(cells[3]?.style.getPropertyValue('--level')).toBe('1.000');
    await user.hover(cells[3]!);
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('8 visits');
    expect(tooltip).toHaveTextContent('Tuesday, 10');
    expect(screen.getByText('Fewer')).toBeInTheDocument();
  });
});
