import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Clinic, CreateClinicBody } from '../../../../api/generated';
import { handleCreateClinic } from '../../../../api/generated/msw.gen';
import { server } from '../../../../test-utils/msw';
import { problem } from '../../../../test-utils/problems';
import { renderRoute } from '../../../../test-utils/router';
import { ClinicFormDialog } from '.';
import { NEW_CLINIC } from './ClinicFormDialog.constants';
import { toClinicInput } from './ClinicFormDialog.helpers';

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
  it('defaults a new clinic to weekdays 09:00–17:00 and turns closed days into null', () => {
    const input = toClinicInput(NEW_CLINIC);
    expect(input.openingHours.mon).toEqual({ open: '09:00', close: '17:00' });
    expect(input.openingHours.sat).toBeNull();
  });
});

describe('ClinicFormDialog', { timeout: 20000 }, () => {
  let sent: CreateClinicBody[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    sent = [];
    server.use(
      handleCreateClinic(async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(clinic, { status: 201 });
      }),
    );
  });
  afterEach(() => server.resetHandlers());

  it('requires the text fields and creates a clinic with the edited hours', async () => {
    const onCreated = vi.fn();
    const { user } = renderRoute(<ClinicFormDialog open onCreated={onCreated} onClose={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'New clinic' })).toBeInTheDocument();
    await user.click(screen.getByTestId('save-clinic-button'));
    expect(await screen.findAllByText('Required')).toHaveLength(3);
    expect(sent).toEqual([]);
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
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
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
    expect(onCreated).toHaveBeenCalledWith(clinic);
  });

  it('places known field errors on fields and others in the form error', async () => {
    server.use(
      handleCreateClinic(
        () =>
          problem(400, 'Invalid', [
            { path: 'slug', message: 'Slug taken' },
            { path: 'openingHours.mon', message: 'close before open' },
          ]),
        { once: true },
      ),
      handleCreateClinic(() => problem(403, 'Admins only'), { once: true }),
      handleCreateClinic(() => HttpResponse.error()),
    );
    const onCreated = vi.fn();
    const { user } = renderRoute(<ClinicFormDialog open onCreated={onCreated} onClose={vi.fn()} />);
    await user.type(screen.getByTestId('clinic-name-input'), 'South Tails');
    await user.type(screen.getByTestId('clinic-slug-input'), 'south-tails');
    await user.type(screen.getByTestId('clinic-address-input'), 'Main 2');
    await user.click(screen.getByTestId('save-clinic-button'));
    expect(await screen.findByText('Slug taken')).toBeInTheDocument();
    expect(screen.getByTestId('clinic-form-error')).toHaveTextContent('openingHours.mon: close before open');
    await user.click(screen.getByTestId('save-clinic-button'));
    await waitFor(() => expect(screen.getByTestId('clinic-form-error')).toHaveTextContent('Admins only'));
    await user.click(screen.getByTestId('save-clinic-button'));
    await waitFor(() =>
      expect(screen.getByTestId('clinic-form-error')).toHaveTextContent('Saving failed. Try again.'),
    );
    expect(onCreated).not.toHaveBeenCalled();
  });
});
