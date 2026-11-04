import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { clearSession, getAuthState, setSession } from '../../auth/store';
import { ownerUser } from '../../test-utils/fixtures';
import { server } from '../../test-utils/msw';
import { renderRoute } from '../../test-utils/router';
import { SaveBar } from '../SaveBar';
import { RegionalSection } from './RegionalSection';
import { handleUpdateMe } from '../../api/generated/portal/msw.gen';

describe('RegionalSection', () => {
  let patches: unknown[];

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    patches = [];
    setSession('tok', ownerUser);
    server.use(
      handleUpdateMe(async ({ request }) => {
        const body = (await request.json()) as { preferences: object };
        patches.push(body);
        return HttpResponse.json({
          ...ownerUser,
          preferences: { timeZone: null, dateOrder: null, hourCycle: null, ...body.preferences },
        });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
  });

  it('saves a time zone, a date format and a clock through the save bar', async () => {
    const { user } = renderRoute(
      <SaveBar>
        <RegionalSection preferences={ownerUser.preferences} defaultTimeZone="Europe/Belgrade" />
      </SaveBar>,
    );
    const zone = screen.getByTestId('regional-timezone-input');
    expect(zone).toHaveValue('Clinic time (Europe/Belgrade)');
    await user.clear(zone);
    await user.type(zone, 'America/New_Y');
    await user.click(await screen.findByRole('option', { name: 'America/New_York' }));
    await user.click(within(screen.getByTestId('regional-date-select')).getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: '2026-11-02' }));
    await user.click(within(screen.getByTestId('regional-clock-select')).getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: '24-hour (14:30)' }));
    await user.click(await screen.findByTestId('save-bar-save'));
    await waitFor(() => expect(patches).toHaveLength(1));
    expect(patches[0]).toEqual({
      preferences: { timeZone: 'America/New_York', dateOrder: 'ymd', hourCycle: 'h23' },
    });
    await waitFor(() => expect(getAuthState().user?.preferences.dateOrder).toBe('ymd'));
  });

  it('leaves the time zone out for staff, who follow the clinic', async () => {
    const { user } = renderRoute(
      <SaveBar>
        <RegionalSection preferences={{ timeZone: null, dateOrder: 'dmy', hourCycle: null }} />
      </SaveBar>,
    );
    expect(screen.queryByTestId('regional-timezone-input')).not.toBeInTheDocument();
    await user.click(within(screen.getByTestId('regional-date-select')).getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: 'Browser default' }));
    await user.click(await screen.findByTestId('save-bar-save'));
    await waitFor(() => expect(patches).toEqual([{ preferences: { dateOrder: null, hourCycle: null } }]));
  });
});
