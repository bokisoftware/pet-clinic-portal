import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../api/client';
import { renderRoute } from '../../test-utils/router';
import { ClinicFormDialog } from '.';
import type { Clinic } from '../../api/generated/portal';
import { toClinicInput, toValues } from './ClinicFormDialog';

const clinic: Clinic = {
  id: 'c1',
  slug: 'north-paws',
  name: 'North Paws',
  address: '12 Birch',
  timezone: 'Europe/Berlin',
  isActive: true,
  openingHours: {
    mon: { open: '08:00', close: '18:00' },
    tue: null,
    wed: null,
    thu: null,
    fri: null,
    sat: { open: '09:00', close: '13:00' },
    sun: null,
  },
};

describe('ClinicFormDialog mapping', () => {
  it('round-trips opening hours: closed days become null, open days keep their times', () => {
    const values = toValues(clinic);
    expect(values.hours.mon).toEqual({ open: true, from: '08:00', to: '18:00' });
    expect(values.hours.tue.open).toBe(false);
    const input = toClinicInput(values);
    expect(input.openingHours).toEqual(clinic.openingHours);
    expect(input.slug).toBe('north-paws');
  });

  it('defaults a new clinic to weekdays 09:00–17:00', () => {
    const input = toClinicInput(toValues(undefined));
    expect(input.openingHours.mon).toEqual({ open: '09:00', close: '17:00' });
    expect(input.openingHours.sat).toBeNull();
  });
});

describe('ClinicFormDialog', { timeout: 20000 }, () => {
  it('requires the text fields and creates a clinic with the edited hours', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    const { user } = renderRoute(<ClinicFormDialog open onSubmit={onSubmit} onClose={onClose} />);
    expect(screen.getByRole('heading', { name: 'New clinic' })).toBeInTheDocument();
    await user.click(screen.getByTestId('save-clinic-button'));
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Portal name is required')).toBeInTheDocument();
    expect(screen.getByText('Address is required')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    await user.type(screen.getByTestId('clinic-name-input'), ' South Tails ');
    await user.type(screen.getByTestId('clinic-slug-input'), 'south-tails');
    await user.type(screen.getByTestId('clinic-address-input'), 'Main 2');
    expect(screen.getByTestId('hours-sat-from-input')).toBeDisabled();
    await user.click(screen.getByTestId('hours-sat-open-checkbox'));
    expect(screen.getByTestId('hours-sat-from-input')).toBeEnabled();
    await user.click(screen.getByTestId('hours-mon-open-checkbox'));
    await user.clear(screen.getByTestId('hours-tue-to-input'));
    await user.type(screen.getByTestId('hours-tue-to-input'), '18:30');
    await user.click(screen.getByTestId('save-clinic-button'));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      slug: 'south-tails',
      name: 'South Tails',
      address: 'Main 2',
      timezone: 'Europe/Berlin',
      openingHours: {
        mon: null,
        tue: { open: '09:00', close: '18:30' },
        sat: { open: '09:00', close: '13:00' },
        sun: null,
      },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('locks the portal name when editing unless allowed', () => {
    const { unmount } = renderRoute(
      <ClinicFormDialog open clinic={clinic} onSubmit={vi.fn()} onClose={vi.fn()} />,
    );
    expect(screen.getByRole('heading', { name: 'Edit North Paws' })).toBeInTheDocument();
    expect(screen.getByTestId('clinic-slug-input')).toBeDisabled();
    expect(screen.getByTestId('hours-tue-from-input')).toBeDisabled();
    unmount();
    renderRoute(<ClinicFormDialog open allowSlug clinic={clinic} onSubmit={vi.fn()} onClose={vi.fn()} />);
    expect(screen.getByTestId('clinic-slug-input')).toBeEnabled();
  });

  it('places known field errors on fields and others in the form error', async () => {
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError(400, 'VALIDATION', 'Invalid', [
          { path: 'slug', message: 'Slug taken' },
          { path: 'openingHours.mon', message: 'close before open' },
        ]),
      )
      .mockRejectedValueOnce(new ApiError(403, 'FORBIDDEN', 'Admins only'))
      .mockRejectedValueOnce(new Error('offline'));
    const onClose = vi.fn();
    const { user } = renderRoute(
      <ClinicFormDialog open clinic={clinic} onSubmit={onSubmit} onClose={onClose} />,
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Slug taken')).toBeInTheDocument();
    expect(screen.getByTestId('clinic-form-error')).toHaveTextContent('openingHours.mon: close before open');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByTestId('clinic-form-error')).toHaveTextContent('Admins only'));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(screen.getByTestId('clinic-form-error')).toHaveTextContent('Saving failed. Try again.'),
    );
    expect(onClose).not.toHaveBeenCalled();
  });
});
