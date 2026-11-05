import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LoadingState } from '.';

describe('LoadingState', () => {
  it('announces a loading status with a default label', () => {
    render(<LoadingState />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });

  it('uses the given label', () => {
    render(<LoadingState label="Loading records" />);
    expect(screen.getByRole('status', { name: 'Loading records' })).toBeInTheDocument();
  });
});
