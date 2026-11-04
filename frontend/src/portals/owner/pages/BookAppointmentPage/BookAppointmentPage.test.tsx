import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreateAppointmentBody } from '../../../../api/generated/portal';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { ownerUser } from '../../../../test-utils/fixtures';
import { server } from '../../../../test-utils/msw';
import {
  maxPet,
  NOW,
  ownerData,
  ownerHandlers,
  pepperPet,
  upcomingCheckup,
  vetBen,
} from '../../../../test-utils/owner-fixtures';
import type { OwnerData } from '../../../../test-utils/owner-fixtures.types';
import { LocationProbe, renderRoute } from '../../../../test-utils/router';
import { BookAppointmentPage } from './BookAppointmentPage';
import {
  handleCreateAppointment,
  handleGetAvailability,
  handleListClinicStaff,
} from '../../../../api/generated/portal/msw.gen';

function renderBooking(search = '') {
  return renderRoute(null, {
    route: `/portal/north-paws/appointments/new${search}`,
    routes: [
      { path: '/portal/:clinicSlug/appointments/new', element: <BookAppointmentPage /> },
      { path: '*', element: <LocationProbe /> },
    ],
  });
}

describe('owner BookAppointmentPage', { timeout: 20_000 }, () => {
  let data: OwnerData;
  let posted: CreateAppointmentBody[];
  let availabilityQueries: string[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    setSession('tok', ownerUser);
    data = ownerData();
    posted = [];
    availabilityQueries = [];
    server.use(
      handleGetAvailability(({ request }) => {
        const url = new URL(request.url);
        availabilityQueries.push(url.search);
        const date = url.searchParams.get('date') ?? '';
        return HttpResponse.json({
          date,
          timezone: 'UTC',
          vetUserId: url.searchParams.get('vetUserId') ?? '',
          durationMinutes: Number(url.searchParams.get('durationMinutes')),
          slots: [
            { startsAt: `${date}T08:00:00.000Z`, endsAt: `${date}T08:30:00.000Z` },
            { startsAt: `${date}T13:30:00.000Z`, endsAt: `${date}T14:00:00.000Z` },
            { startsAt: `${date}T17:30:00.000Z`, endsAt: `${date}T18:00:00.000Z` },
          ],
        });
      }),
      handleCreateAppointment(async ({ request }) => {
        const body = (await request.json()) as CreateAppointmentBody;
        posted.push(body);
        return HttpResponse.json({ ...upcomingCheckup, ...body }, { status: 201 });
      }),
      ...ownerHandlers(data),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.useRealTimers();
  });

  it('walks pet, vet, slot and reason, then books with the chosen values', async () => {
    const { user } = renderBooking();
    const picker = await screen.findByTestId('pet-picker');
    const options = within(picker).getAllByTestId('pet-option');
    expect(options[0]).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('booking-step-review')).toBeDisabled();
    await user.click(options[1]!);
    expect(options[1]).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByTestId('booking-next-button'));

    expect(screen.getByTestId('booking-next-button')).toBeDisabled();
    const vets = screen.getAllByTestId('staff-item');
    expect(vets[0]).toHaveTextContent('AJ');
    expect(vets[0]).toHaveTextContent('Surgery, dentistry');
    await user.click(vets[1]!);
    await user.click(screen.getByTestId('booking-next-button'));

    const slots = await screen.findAllByTestId('slot-item');
    expect(screen.getByText('Morning')).toBeInTheDocument();
    expect(screen.getByText('Afternoon')).toBeInTheDocument();
    expect(screen.getByText('Evening')).toBeInTheDocument();
    expect(availabilityQueries[0]).toContain(`vetUserId=${vetBen.id}`);
    expect(availabilityQueries[0]).toContain('date=2026-06-15');
    expect(availabilityQueries[0]).toContain('durationMinutes=30');
    expect(screen.getByTestId('booking-next-button')).toBeDisabled();
    await user.click(slots[1]!);
    expect(slots[1]).toHaveAttribute('aria-checked', 'true');
    await user.click(screen.getByTestId('booking-next-button'));

    await user.type(screen.getByTestId('reason-input'), '  Sneezing a lot  ');
    await user.click(screen.getByTestId('booking-next-button'));

    const review = screen.getByTestId('booking-review');
    expect(review).toHaveTextContent('Pepper');
    expect(review).toHaveTextContent(vetBen.displayName);
    expect(review).toHaveTextContent('30 min');
    expect(review).toHaveTextContent('Sneezing a lot');
    await user.click(screen.getByTestId('book-button'));

    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent('/portal/north-paws/appointments'),
    );
    expect(posted).toEqual([
      {
        petId: pepperPet.id,
        vetUserId: vetBen.id,
        startsAt: '2026-06-15T13:30:00.000Z',
        durationMinutes: 30,
        reason: 'Sneezing a lot',
      },
    ]);
  });

  it('starts at the vet step with pet, reason and length taken from the link', async () => {
    const { user } = renderBooking(`?petId=${toShortId(maxPet.id)}&reason=Rabies%20vaccination&duration=60`);
    await user.click((await screen.findAllByTestId('staff-item'))[0]!);
    await user.click(screen.getByTestId('booking-next-button'));
    expect(screen.getByTestId('duration-select')).toHaveValue('60');
    await user.click(screen.getByTestId('next-day-button'));
    expect(screen.getByTestId('date-input')).toHaveValue('2026-06-16');
    await user.click(screen.getByTestId('previous-day-button'));
    expect(screen.getByTestId('previous-day-button')).toBeDisabled();
    await user.selectOptions(screen.getByTestId('duration-select'), '15');
    await user.click((await screen.findAllByTestId('slot-item'))[2]!);
    await user.click(screen.getByTestId('booking-next-button'));
    expect(screen.getByTestId('reason-input')).toHaveValue('Rabies vaccination');
    await user.click(screen.getByTestId('booking-next-button'));
    await user.click(screen.getByTestId('book-button'));
    await waitFor(() => expect(posted).toHaveLength(1));
    expect(posted[0]).toMatchObject({
      petId: maxPet.id,
      durationMinutes: 15,
      startsAt: '2026-06-15T17:30:00.000Z',
      reason: 'Rabies vaccination',
    });
    expect(availabilityQueries.some((query) => query.includes('date=2026-06-16'))).toBe(true);
  });

  it('jumps back to a step from the review and clears the slot when the vet changes', async () => {
    const { user } = renderBooking(`?petId=${toShortId(maxPet.id)}&reason=Check`);
    await user.click((await screen.findAllByTestId('staff-item'))[0]!);
    await user.click(screen.getByTestId('booking-next-button'));
    await user.click((await screen.findAllByTestId('slot-item'))[0]!);
    await user.click(screen.getByTestId('booking-step-review'));
    await user.click(
      within(screen.getByTestId('booking-review')).getAllByRole('button', { name: 'Change' })[1]!,
    );
    await user.click(screen.getAllByTestId('staff-item')[1]!);
    expect(screen.getByTestId('booking-step-review')).toBeDisabled();
    await user.click(screen.getByTestId('booking-back-button'));
    expect(screen.getByTestId('pet-picker')).toBeInTheDocument();
  });

  it('shows the server message when the slot is taken and asks for a new time', async () => {
    server.use(
      handleCreateAppointment(() =>
        HttpResponse.json(
          { error: { code: 'SLOT_TAKEN', message: 'That time was just booked' } },
          { status: 409 },
        ),
      ),
    );
    const { user } = renderBooking(`?petId=${toShortId(maxPet.id)}&reason=Check`);
    await user.click((await screen.findAllByTestId('staff-item'))[0]!);
    await user.click(screen.getByTestId('booking-next-button'));
    await user.click((await screen.findAllByTestId('slot-item'))[0]!);
    await user.click(screen.getByTestId('booking-step-review'));
    await user.click(screen.getByTestId('book-button'));
    expect(await screen.findByTestId('booking-error')).toHaveTextContent('That time was just booked');
    expect(screen.getByTestId('book-button')).toBeDisabled();
  });

  it('shows an empty state for no free times and a retry when free times fail', async () => {
    let calls = 0;
    server.use(
      handleGetAvailability(({ request }) => {
        calls++;
        const date = new URL(request.url).searchParams.get('date') ?? '';
        return calls === 1
          ? HttpResponse.json({ error: { code: 'INTERNAL', message: 'boom' } }, { status: 500 })
          : HttpResponse.json({
              date,
              timezone: 'UTC',
              vetUserId: vetBen.id,
              durationMinutes: 30,
              slots: [],
            });
      }),
    );
    const { user } = renderBooking(`?petId=${toShortId(maxPet.id)}`);
    await user.click((await screen.findAllByTestId('staff-item'))[1]!);
    await user.click(screen.getByTestId('booking-next-button'));
    expect(await screen.findByText('Free times could not be loaded.')).toBeInTheDocument();
    await user.click(screen.getByTestId('retry-button'));
    expect(await screen.findByTestId('slot-picker-empty')).toBeInTheDocument();
  });

  it('asks to add a pet first when the owner has none', async () => {
    data.pets = [];
    renderBooking();
    expect(await screen.findByTestId('book-add-pet')).toHaveAttribute('href', '/portal/north-paws/pets');
  });

  it('shows a retryable error when the form data cannot load', async () => {
    server.use(
      handleListClinicStaff(() =>
        HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'nope' } }, { status: 404 }),
      ),
    );
    renderBooking();
    expect(await screen.findByText('The booking form could not be loaded.')).toBeInTheDocument();
  });
});
