import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DotList } from './DotList';

describe('DotList', () => {
  it('renders each present item once and skips empty ones', () => {
    render(<DotList testId="facts" items={['Domestic Shorthair', null, '', '2 years']} />);
    const list = screen.getByTestId('facts');
    expect(list.querySelectorAll('.dot-list-item')).toHaveLength(2);
    expect(list).toHaveTextContent('Domestic Shorthair2 years');
  });
});
