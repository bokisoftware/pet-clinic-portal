import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateAppointmentBody } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { clinic, managerUser, vetUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import { renderRoute } from '../../../../test-utils/router';
import { appointment, patient, team } from '../../../../test-utils/vet-fixtures';
import { VetBookingDialog } from './VetBookingDialog';
import {
  handleCreateAppointment,
  handleGetAvailability,
  handleGetClinic,
  handleListClinicStaff,
  handleListPatients,
} from '../../../../api/generated/portal/msw.gen';

const rex = patient('d0000000-0000-4000-8000-000000000001', { name: 'Rex' });
const bella = patient(
  'd0000000-0000-4000-8000-000000000002',
  { name: 'Bella' },
  { displayName: 'Linda Parker' },
);
const archived = patient('d0000000-0000-4000-8000-000000000003', {
  name: 'Ghost',
  archivedAt: '2026-01-01T00:00:00.000Z',
});

describe('VetBookingDialog', { timeout: 20_000 }, () => {
  let posted: CreateAppointmentBody[];
  let availability: URLSearchParams[];
  let bookingStatus: number;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-06-15T06:00:00.000Z'));
    setSession('tok', vetUser);
    posted = [];
    availability = [];
    bookingStatus = 201;
    server.use(
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleListClinicStaff(() => HttpResponse.json(team.filter((m) => m.isActive))),
      handleListPatients(() => HttpResponse.json([rex, bella, archived])),
      handleGetAvailability(({ request }) => {
        const params = new URL(request.url).searchParams;
        availability.push(params);
        const date = params.get('date') ?? '';
        return HttpResponse.json({
          date,
          timezone: clinic.timezone,
          vetUserId: params.get('vetUserId') ?? '',
          durationMinutes: Number(params.get('durationMinutes')),
          slots: [
            { startsAt: `${date}T08:00:00.000Z`, endsAt: `${date}T08:30:00.000Z` },
            { startsAt: `${date}T12:00:00.000Z`, endsAt: `${date}T12:30:00.000Z` },
          ],
        });
      }),
      handleCreateAppointment(async ({ request }) => {
        const body = (await request.json()) as CreateAppointmentBody;
        posted.push(body);
        if (bookingStatus !== 201)
          return HttpResponse.json(
            { error: { code: 'CONFLICT', message: 'The vet is already booked at this time' } },
            { status: bookingStatus },
          );
        return HttpResponse.json(appointment('a0000000-0000-4000-8000-000000000001', body), { status: 201 });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
  });

  function renderDialog(props: Partial<Parameters<typeof VetBookingDialog>[0]> = {}) {
    const onBooked = vi.fn();
    const onClose = vi.fn();
    const view = renderRoute(<VetBookingDialog open onClose={onClose} onBooked={onBooked} {...props} />);
    return { ...view, onBooked, onClose };
  }

  it('books the given patient with me as the vet on a free slot', async () => {
    const { user, onBooked } = renderDialog({ patient: rex });
    expect(screen.getByRole('heading', { name: 'Book Rex' })).toBeInTheDocument();
    expect(screen.queryByTestId('booking-patient-input')).not.toBeInTheDocument();
    const slots = await screen.findAllByTestId('slot-item');
    expect(availability[0]?.get('vetUserId')).toBe(vetUser.id);
    expect(availability[0]?.get('date')).toBe('2026-06-15');
    await user.click(slots[1]!);
    await user.type(screen.getByTestId('booking-reason-input'), '  Called about a limp  ');
    await user.click(screen.getByTestId('book-appointment-submit'));
    await waitFor(() => expect(onBooked).toHaveBeenCalledTimes(1));
    expect(posted).toEqual([
      {
        petId: rex.pet.id,
        vetUserId: vetUser.id,
        startsAt: '2026-06-15T12:00:00.000Z',
        durationMinutes: 30,
        reason: 'Called about a limp',
      },
    ]);
  });

  it('asks for a patient, a time and a reason before booking', async () => {
    const { user } = renderDialog();
    await screen.findAllByTestId('slot-item');
    await user.click(screen.getByTestId('book-appointment-submit'));
    expect(screen.getByText('Choose a patient')).toBeInTheDocument();
    expect(screen.getByTestId('booking-slot-error')).toHaveTextContent('Choose a free time');
    expect(screen.getByText('Reason is required')).toBeInTheDocument();
    expect(posted).toEqual([]);
  });

  it('picks a patient by name or owner, another vet and day, and starts from the given date', async () => {
    const { user } = renderDialog({ date: '2026-06-17' });
    await screen.findAllByTestId('slot-item');
    expect(availability.at(-1)?.get('date')).toBe('2026-06-17');
    await user.type(screen.getByTestId('booking-patient-input'), 'Linda');
    const options = within(await screen.findByRole('listbox')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual(['Bella · Linda Parker']);
    await user.click(options[0]!);
    await user.selectOptions(screen.getByTestId('booking-vet-select'), managerUser.id);
    await waitFor(() => expect(availability.at(-1)?.get('vetUserId')).toBe(managerUser.id));
    await user.click(screen.getByTestId('next-day-button'));
    await waitFor(() => expect(availability.at(-1)?.get('date')).toBe('2026-06-18'));
    await user.selectOptions(screen.getByTestId('duration-select'), '60');
    await waitFor(() => expect(availability.at(-1)?.get('durationMinutes')).toBe('60'));
    await user.click((await screen.findAllByTestId('slot-item'))[0]!);
    await user.type(screen.getByTestId('booking-reason-input'), 'Vaccines');
    await user.click(screen.getByTestId('book-appointment-submit'));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]).toMatchObject({
      petId: bella.pet.id,
      vetUserId: managerUser.id,
      startsAt: '2026-06-18T08:00:00.000Z',
      durationMinutes: 60,
    });
  });

  it('shows why a booking failed and clears the taken time', async () => {
    bookingStatus = 409;
    const { user, onBooked } = renderDialog({ patient: rex });
    await user.click((await screen.findAllByTestId('slot-item'))[0]!);
    await user.type(screen.getByTestId('booking-reason-input'), 'Check');
    await user.click(screen.getByTestId('book-appointment-submit'));
    expect(await screen.findByTestId('booking-error')).toHaveTextContent('already booked');
    expect(onBooked).not.toHaveBeenCalled();
    for (const slot of screen.getAllByTestId('slot-item'))
      expect(slot).toHaveAttribute('aria-checked', 'false');
  });
});
