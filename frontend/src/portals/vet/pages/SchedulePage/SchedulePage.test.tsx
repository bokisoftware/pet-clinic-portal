import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppointmentRisk, Appointment } from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { clinic, managerUser, vetUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { appointment } from '../../../../test-utils/vet-fixtures';
import { localDateIso, rangeLabel, windowFor } from './SchedulePage.helpers';
import { SchedulePage } from './SchedulePage';
import {
  handleGetAvailability,
  handleGetClinic,
  handleListAppointments,
  handleListClinicStaff,
  handleListPatients,
  handleListAppointmentRisks,
} from '../../../../api/generated/msw.gen';
import { problem } from '../../../../test-utils/problems';

describe('SchedulePage windows', () => {
  it('day view shows one day and fetches a day either side, so clinic-time bucketing never misses one', () => {
    const w = windowFor('day', '2026-06-17');
    expect(w.days).toEqual(['2026-06-17']);
    expect(new Date(w.to).getTime() - new Date(w.from).getTime()).toBe(3 * 24 * 3_600_000);
  });

  it('week view starts on Monday and covers seven days', () => {
    const w = windowFor('week', '2026-06-17');
    expect(w.days[0]).toBe('2026-06-15');
    expect(w.days).toHaveLength(7);
    expect(w.days.at(-1)).toBe('2026-06-21');
  });

  it('formats local dates', () => {
    expect(localDateIso(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('labels a day with its weekday and a week as a range, and nothing for no days', () => {
    expect(rangeLabel('day', ['2026-06-17'])).toContain('2026');
    expect(rangeLabel('week', windowFor('week', '2026-06-17').days)).toMatch(/15/);
    expect(rangeLabel('week', [])).toBe('');
  });
});

const colleague = { id: managerUser.id, displayName: managerUser.displayName, specialties: ['surgery'] };
const staff = [{ id: vetUser.id, displayName: vetUser.displayName, specialties: ['general'] }, colleague];

const mine: Appointment[] = [
  appointment('a0000000-0000-4000-8000-000000000001', {
    startsAt: '2026-06-17T09:00:00.000Z',
    endsAt: '2026-06-17T09:30:00.000Z',
    urgency: 'urgent',
  }),
  appointment('a0000000-0000-4000-8000-000000000002', {
    startsAt: '2026-06-18T12:00:00.000Z',
    endsAt: '2026-06-18T12:15:00.000Z',
    petName: 'Mittens',
    petSpecies: 'cat',
    status: 'requested',
  }),
  appointment('a0000000-0000-4000-8000-000000000003', {
    startsAt: '2026-06-30T12:00:00.000Z',
    endsAt: '2026-06-30T12:30:00.000Z',
    petName: 'Outside',
  }),
];
const theirs = appointment('a0000000-0000-4000-8000-000000000004', {
  vetUserId: colleague.id,
  vetDisplayName: colleague.displayName,
  startsAt: '2026-06-17T10:00:00.000Z',
  endsAt: '2026-06-17T11:00:00.000Z',
  petName: 'Bella',
  status: 'completed',
});

describe('SchedulePage', () => {
  let queries: URLSearchParams[] = [];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-17T06:00:00.000Z'));
    queries = [];
    setSession('tok', vetUser);
    server.use(
      handleListClinicStaff(() => HttpResponse.json(staff)),
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleListAppointments(({ request }) => {
        const query = new URL(request.url).searchParams;
        queries.push(query);
        return HttpResponse.json(query.get('mine') === 'true' ? mine : [...mine, theirs]);
      }),
      handleListAppointmentRisks(({ request }) => {
        const ids = (new URL(request.url).searchParams.get('ids') ?? '').split(',');
        const risks: AppointmentRisk[] = ids.map((id) => ({
          appointmentId: id,
          probability: id.endsWith('2') ? 0.62 : 0.05,
          level: id.endsWith('2') ? 'high' : 'low',
          topFactors: [{ feature: 'lead_time', contribution: 0.3 }],
        }));
        return HttpResponse.json(risks);
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('opens a new appointment sheet on the shown day', async () => {
    const days: string[] = [];
    server.use(
      handleListPatients(() => HttpResponse.json([])),
      handleGetAvailability(({ request }) => {
        days.push(new URL(request.url).searchParams.get('date') ?? '');
        return HttpResponse.json({
          date: '',
          timezone: 'UTC',
          vetUserId: '',
          durationMinutes: 30,
          slots: [],
        });
      }),
    );
    const { user } = renderRoute(<SchedulePage />, {
      path: '/clinic/schedule',
      route: '/clinic/schedule?date=2026-06-19',
    });
    await user.click(await screen.findByTestId('new-appointment-button'));
    expect(await screen.findByTestId('vet-booking-dialog')).toBeInTheDocument();
    await waitFor(() => expect(days).toContain('2026-06-19'));
  });

  it('renders my week with a block per appointment in that week, linked to the appointment', async () => {
    renderRoute(<SchedulePage />, { path: '/clinic/schedule' });
    await screen.findAllByTestId('appointment-item');
    const days = screen.getAllByTestId('day-view');
    expect(days.map((d) => d.getAttribute('data-date'))).toEqual([
      '2026-06-15',
      '2026-06-16',
      '2026-06-17',
      '2026-06-18',
      '2026-06-19',
      '2026-06-20',
      '2026-06-21',
    ]);
    const wednesday = within(days[2]!).getByTestId('appointment-item');
    expect(wednesday).toHaveAttribute('data-appointment-id', mine[0]!.id);
    expect(wednesday).toHaveAttribute('data-status', 'confirmed');
    expect(wednesday.getAttribute('href')).toMatch(/^\/clinic\/appointments\/[1-9A-Za-z]+$/);
    expect(within(wednesday).getByTestId('appointment-urgency')).toHaveTextContent('urgent');
    const thursday = within(days[3]!).getByTestId('appointment-item');
    expect(thursday).toHaveAttribute('data-appointment-id', mine[1]!.id);
    expect(await within(thursday).findByTestId('risk-mark')).toBeInTheDocument();
    expect(screen.queryByText('Outside')).not.toBeInTheDocument();
    expect(screen.getByTestId('today-button')).toBeDisabled();
    expect(queries[0]?.get('mine')).toBe('true');
  });

  it('moves a week forward and back and returns to today', async () => {
    const { user, router } = renderRoute(<SchedulePage />, { path: '/clinic/schedule' });
    await screen.findAllByTestId('appointment-item');
    await user.click(screen.getByTestId('next-button'));
    expect(router.state.location.search).toBe('?date=2026-06-24');
    await waitFor(() =>
      expect(screen.getAllByTestId('day-view')[0]).toHaveAttribute('data-date', '2026-06-22'),
    );
    expect(screen.getByTestId('today-button')).toBeEnabled();
    await user.click(screen.getByTestId('prev-button'));
    await user.click(screen.getByTestId('prev-button'));
    expect(router.state.location.search).toBe('?date=2026-06-10');
    await user.click(screen.getByTestId('today-button'));
    expect(router.state.location.search).toBe('');
  });

  it('jumps to a date picked in the calendar', async () => {
    const { user, router } = renderRoute(<SchedulePage />, {
      path: '/clinic/schedule',
      route: '/clinic/schedule?date=2026-06-17',
    });
    await screen.findAllByTestId('appointment-item');
    await user.click(screen.getByRole('button', { name: /Choose date/ }));
    await user.click(await screen.findByRole('gridcell', { name: '1' }));
    const ok = screen.queryByRole('button', { name: 'OK' });
    if (ok) await user.click(ok);
    await waitFor(() => expect(router.state.location.search).toBe('?date=2026-06-01'));
  });

  it('shows the clinic day view with one column per vet', async () => {
    const { user, router } = renderRoute(<SchedulePage />, {
      path: '/clinic/schedule',
      route: '/clinic/schedule?date=2026-06-17',
    });
    await screen.findAllByTestId('appointment-item');
    await user.click(screen.getByTestId('scope-clinic-button'));
    await user.click(screen.getByTestId('view-day-button'));
    expect(router.state.location.search).toBe('?date=2026-06-17&scope=clinic&view=day');
    const grid = await screen.findByTestId('day-view');
    expect(grid).toHaveAttribute('data-date', '2026-06-17');
    expect(within(grid).getByText(vetUser.displayName)).toBeInTheDocument();
    expect(within(grid).getByText(colleague.displayName)).toBeInTheDocument();
    expect(within(grid).getByText('surgery')).toBeInTheDocument();
    await waitFor(() => expect(within(grid).getAllByTestId('appointment-item')).toHaveLength(2));
    const ids = within(grid)
      .getAllByTestId('appointment-item')
      .map((el) => el.getAttribute('data-appointment-id'));
    expect(ids).toEqual([mine[0]!.id, theirs.id]);
    expect(queries.at(-1)?.get('mine')).toBe('false');
    await user.click(screen.getByTestId('scope-mine-button'));
    expect(router.state.location.search).toBe('?date=2026-06-17&view=day');
  });

  it('shows the vet name on blocks in the clinic week', async () => {
    renderRoute(<SchedulePage />, { path: '/clinic/schedule', route: '/clinic/schedule?scope=clinic' });
    const bella = await screen.findByText('Bella');
    const block = bella.closest('[data-testid="appointment-item"]') as HTMLElement;
    expect(within(block).getByText(colleague.displayName)).toBeInTheDocument();
  });

  it('shows a phone agenda of the day with cards instead of the grid', async () => {
    setPhone(true);
    renderRoute(<SchedulePage />, { path: '/clinic/schedule' });
    const cards = await screen.findAllByTestId('appointment-item');
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveAttribute('data-appointment-id', mine[0]!.id);
    expect(cards[0]).toHaveTextContent('Rex (dog)');
    expect(cards[0]).toHaveTextContent('Mia Owner');
    expect(cards[0]).toHaveTextContent('Dr Ann Vet');
    expect(within(cards[0]!).getByTestId('appointment-urgency')).toHaveTextContent('urgent');
    expect(screen.getAllByTestId('day-view')).toHaveLength(1);
  });

  it('lists only the days with visits, and today, in a week on a phone', async () => {
    setPhone(true);
    renderRoute(<SchedulePage />, { path: '/clinic/schedule', route: '/clinic/schedule?view=week' });
    await screen.findAllByTestId('appointment-item');
    const days = screen.getAllByTestId('day-view');
    expect(days.length).toBeLessThan(7);
    for (const day of days)
      expect(
        within(day).queryAllByTestId('appointment-item').length > 0 ||
          within(day).queryByText('No appointments'),
      ).toBeTruthy();
    expect(screen.queryAllByText('No appointments').length).toBeLessThanOrEqual(1);
  });

  it('shows an empty agenda when the phone day has nothing', async () => {
    setPhone(true);
    renderRoute(<SchedulePage />, { path: '/clinic/schedule', route: '/clinic/schedule?date=2026-06-19' });
    expect(await screen.findByTestId('schedule-empty')).toBeInTheDocument();
  });

  it('offers a retry when the schedule fails to load', async () => {
    server.use(handleListAppointments(() => problem(500, 'down')));
    renderRoute(<SchedulePage />, { path: '/clinic/schedule' });
    expect(await screen.findByText('The schedule could not be loaded.')).toBeInTheDocument();
    expect(screen.getByTestId('retry-button')).toBeInTheDocument();
  });
});
