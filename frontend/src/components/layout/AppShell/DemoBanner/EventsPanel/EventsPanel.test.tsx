import { cleanup, screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { server } from '../../../../../test-utils/msw';
import { renderWithProviders } from '../../../../../test-utils/render';
import { EventsPanel } from './EventsPanel';
import { handleListDemoEvents } from '../../../../../api/generated/msw.gen';
import { type SandboxEvent } from '../../../../../api/generated';

const event = (over: Partial<SandboxEvent>): SandboxEvent => ({
  id: '00000000-0000-4000-8000-0000000000e1',
  type: 'petportal.appointment.booked.v1',
  topic: 'petportal.appointments',
  createdAt: '2026-06-15T10:00:00.000Z',
  status: 'published',
  traceId: null,
  ...over,
});

describe('EventsPanel', () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  afterEach(() => {
    cleanup();
    server.resetHandlers();
  });

  it('lists the sandbox events with their delivery state and trace id', async () => {
    server.use(
      handleListDemoEvents(() =>
        HttpResponse.json({
          items: [
            event({ id: '00000000-0000-4000-8000-0000000000e2', status: 'pending', traceId: 'abc123' }),
            event({}),
          ],
        }),
      ),
    );
    renderWithProviders(<EventsPanel open onClose={() => undefined} />);
    const rows = await screen.findAllByTestId('event-row');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByTestId('event-status')).toHaveTextContent('Waiting for Kafka');
    expect(within(rows[0]!).getByTestId('event-trace')).toHaveTextContent('trace abc123');
    expect(within(rows[1]!).getByTestId('event-status')).toHaveTextContent('Published');
    expect(within(rows[1]!).queryByTestId('event-trace')).not.toBeInTheDocument();
    expect(rows[1]).toHaveTextContent('petportal.appointments');
  });

  it('says when there is nothing yet and does not ask while closed', async () => {
    let asked = 0;
    server.use(
      handleListDemoEvents(() => {
        asked++;
        return HttpResponse.json({ items: [] });
      }),
    );
    const { rerender } = renderWithProviders(<EventsPanel open={false} onClose={() => undefined} />);
    expect(asked).toBe(0);
    rerender(<EventsPanel open onClose={() => undefined} />);
    expect(await screen.findByTestId('events-empty')).toBeInTheDocument();
    expect(asked).toBe(1);
  });
});
