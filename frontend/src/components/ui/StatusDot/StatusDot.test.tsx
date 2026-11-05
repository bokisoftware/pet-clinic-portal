import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../../test-utils/router';
import { StatusDot } from '.';

describe('StatusDot', () => {
  it('shows the label with the tone as a class on the dot row', () => {
    renderRoute(<StatusDot label="Confirmed" tone="success" testId="status" className="extra" />);
    const label = screen.getByTestId('status');
    expect(label).toHaveTextContent('Confirmed');
    expect(label.closest('.status-dot')).toHaveClass('success', 'extra');
  });
});
