import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AudienceFilter,
  CampaignResponse,
  CreateCampaignRequest,
  UpdateCampaignRequest,
} from '../../../../api/generated/campaigns';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../lib/ids';
import { northPaws } from '../../../../test-utils/admin-fixtures';
import {
  adminClinicList,
  CAMPAIGN_ID,
  draftCampaign,
  preview,
  sentCampaign,
} from '../../../../test-utils/campaign-fixtures';
import { adminUser, clinic, managerUser } from '../../../../test-utils/fixtures';
import { setPhone } from '../../../../test-utils/media';
import { server } from '../../../../test-utils/msw';
import { LocationProbe, renderRoute } from '../../../../test-utils/router';
import { CampaignEditorPage } from './CampaignEditorPage';

const SHORT = toShortId(CAMPAIGN_ID);

function page(base: string) {
  const element = (
    <>
      <CampaignEditorPage />
      <LocationProbe />
    </>
  );
  return [
    { path: `${base}/new`, element },
    { path: `${base}/:campaignId/edit`, element },
    { path: '*', element: <LocationProbe /> },
  ];
}

function renderEditor(route: string, base = '/clinic/campaigns') {
  return renderRoute(null, { route, routes: page(base), userOptions: { delay: null } });
}

function problem(status: number, title: string) {
  return HttpResponse.json({ title, status, detail: 'detail from the server' }, { status });
}

describe('CampaignEditorPage', () => {
  let stored: CampaignResponse;
  let created: CreateCampaignRequest[] = [];
  let patched: UpdateCampaignRequest[] = [];
  let sent: { scheduledAt: string | null }[] = [];
  let drafts: { clinicId: string; goal: string }[] = [];
  let previews = 0;
  let newPreviews: { clinicId: string | null; audience: AudienceFilter | null }[] = [];
  let tests = 0;
  let cancelled = 0;

  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterAll(() => server.close());
  beforeEach(() => {
    stored = { ...draftCampaign };
    created = [];
    patched = [];
    sent = [];
    drafts = [];
    previews = 0;
    newPreviews = [];
    tests = 0;
    cancelled = 0;
    setSession('tok', managerUser);
    server.use(
      http.get('/api/v1/clinics/:slug', () => HttpResponse.json(clinic)),
      http.get('/api/v1/admin/clinics', () => HttpResponse.json(adminClinicList)),
      http.get('/api/campaigns/v1/campaigns/:id', () => HttpResponse.json(stored)),
      http.post('/api/campaigns/v1/campaigns', async ({ request }) => {
        const body = (await request.json()) as CreateCampaignRequest;
        created.push(body);
        stored = {
          ...draftCampaign,
          clinicId: body.clinicId ?? draftCampaign.clinicId,
          name: body.name ?? '',
          subject: body.subject ?? '',
          body: body.body ?? '',
          ctaLabel: body.ctaLabel,
          ctaUrl: body.ctaUrl,
          audience: body.audience ?? {},
        };
        return HttpResponse.json(stored, { status: 201 });
      }),
      http.patch('/api/campaigns/v1/campaigns/:id', async ({ request }) => {
        const body = (await request.json()) as UpdateCampaignRequest;
        patched.push(body);
        stored = {
          ...stored,
          ...(body.name !== null ? { name: body.name } : {}),
          ...(body.subject !== null ? { subject: body.subject } : {}),
          ...(body.body !== null ? { body: body.body } : {}),
          ...(body.audience !== null ? { audience: body.audience } : {}),
        };
        return HttpResponse.json(stored);
      }),
      http.post('/api/campaigns/v1/campaigns/:id/audience-preview', () => {
        previews++;
        return HttpResponse.json(preview);
      }),
      http.post('/api/campaigns/v1/audience-preview', async ({ request }) => {
        const body = (await request.json()) as { clinicId: string | null; audience: AudienceFilter | null };
        newPreviews.push(body);
        return HttpResponse.json(
          body.audience?.vaccinationDue ? { count: 2, sample: preview.sample } : preview,
        );
      }),
      http.post('/api/campaigns/v1/campaigns/:id/send', async ({ request }) => {
        const body = (await request.json()) as { scheduledAt: string | null };
        sent.push(body);
        stored = body.scheduledAt
          ? { ...stored, status: 'scheduled', scheduledAt: body.scheduledAt }
          : { ...stored, status: 'sending' };
        return HttpResponse.json(stored);
      }),
      http.post('/api/campaigns/v1/campaigns/:id/test', () => {
        tests++;
        return HttpResponse.json({ email: 'boss@test.com', inApp: true });
      }),
      http.delete('/api/campaigns/v1/campaigns/:id', () => {
        cancelled++;
        stored = { ...stored, status: 'cancelled' };
        return HttpResponse.json(stored);
      }),
      http.post('/api/v1/campaigns/draft', async ({ request }) => {
        const body = (await request.json()) as { clinicId: string; goal: string };
        drafts.push(body);
        return HttpResponse.json({
          name: 'Vaccination reminder',
          subject: 'Time for a vaccination check',
          body: 'A vaccination is due.\n\nBook a visit in the portal.',
          ctaLabel: 'Book a visit',
          ctaPath: '/portal/north-paws/appointments/new',
          audience: { vaccinationDue: true },
        });
      }),
    );
  });
  afterEach(() => {
    cleanup();
    server.resetHandlers();
    clearSession();
    vi.unstubAllGlobals();
  });

  it('asks for the name, subject and message before saving a new draft', async () => {
    const { user } = renderEditor('/clinic/campaigns/new');
    expect(await screen.findByRole('heading', { name: 'New campaign' })).toBeInTheDocument();
    expect(await screen.findByTestId('recipients-count')).toHaveTextContent('7');
    expect(screen.queryByTestId('section-campaign-send')).not.toBeInTheDocument();
    await user.click(screen.getByTestId('save-campaign-button'));
    expect(await screen.findByText('Give the campaign a name.')).toBeInTheDocument();
    expect(screen.getByText('Write a subject.')).toBeInTheDocument();
    expect(screen.getByText('Write the message.')).toBeInTheDocument();
    await user.click(screen.getByTestId('campaign-email-switch'));
    await user.click(screen.getByTestId('campaign-in-app-switch'));
    await user.click(screen.getByTestId('save-campaign-button'));
    expect(await screen.findByText('Choose in-app, email or both.')).toBeInTheDocument();
    expect(created).toEqual([]);
  });

  it('drafts the text with AI, previews it, saves the draft and counts the recipients', async () => {
    const { user } = renderEditor('/clinic/campaigns/new');
    await user.type(
      await screen.findByTestId('campaign-goal-input'),
      'remind owners whose vaccination is due',
    );
    await user.click(screen.getByTestId('campaign-draft-button'));
    await waitFor(() =>
      expect(screen.getByTestId('campaign-subject-input')).toHaveValue('Time for a vaccination check'),
    );
    expect(drafts).toEqual([
      { clinicId: managerUser.clinicId, goal: 'remind owners whose vaccination is due' },
    ]);
    expect(screen.getByTestId('campaign-name-input')).toHaveValue('Vaccination reminder');
    expect(screen.getByTestId('campaign-ctaUrl-input')).toHaveValue('/portal/north-paws/appointments/new');
    expect(screen.getByTestId('audience-vaccination')).toHaveValue('yes');
    expect(screen.getByTestId('audience-no-visit')).toHaveValue('');
    expect(screen.getByTestId('audience-upcoming')).toHaveValue('any');
    await waitFor(() => expect(screen.getByTestId('recipients-count')).toHaveTextContent('2'), {
      timeout: 3000,
    });
    const email = screen.getByTestId('preview-email');
    expect(within(email).getByText('North Paws')).toBeInTheDocument();
    expect(within(email).getByText('Book a visit in the portal.')).toBeInTheDocument();
    expect(within(email).getByTestId('preview-cta')).toHaveTextContent('Book a visit');
    expect(
      within(screen.getByTestId('preview-notification')).getByText('A vaccination is due.'),
    ).toBeInTheDocument();

    await user.click(screen.getByTestId('audience-species-dog'));
    await user.click(screen.getByTestId('save-campaign-button'));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(`/clinic/campaigns/${SHORT}/edit`),
    );
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({
      clinicId: null,
      name: 'Vaccination reminder',
      audience: { species: ['dog'], vaccinationDue: true },
      channels: { inApp: true, email: true },
      ctaLabel: 'Book a visit',
    });
    expect(await screen.findByTestId('recipients-count')).toHaveTextContent('7');
    expect(screen.getByText('Susan Davis')).toBeInTheDocument();
    expect(screen.getByText('and 5 more')).toBeInTheDocument();
    expect(await screen.findByText('Draft saved')).toBeInTheDocument();
  });

  it('asks before an AI draft replaces text and explains a failed draft', async () => {
    server.use(
      http.post('/api/v1/campaigns/draft', () =>
        HttpResponse.json({ error: { code: 'AI_UNAVAILABLE', message: 'The AI is busy.' } }, { status: 503 }),
      ),
    );
    const { user } = renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    await user.type(await screen.findByTestId('campaign-goal-input'), 'news{Enter}');
    expect(await screen.findByText('Replace what you wrote with an AI draft?')).toBeInTheDocument();
    await user.click(screen.getByTestId('confirm-button'));
    expect(await screen.findByTestId('campaign-draft-error')).toHaveTextContent('The AI is busy.');
  });

  it('asks before an AI draft replaces a chosen audience, and keeps it when told no', async () => {
    const { user } = renderEditor('/clinic/campaigns/new');
    await user.click(await screen.findByTestId('audience-species-cat'));
    await user.selectOptions(screen.getByTestId('audience-upcoming'), 'no');
    await user.type(screen.getByTestId('campaign-goal-input'), 'vaccines{Enter}');
    const dialog = await screen.findByTestId('confirm-dialog');
    expect(dialog).toHaveTextContent('The draft replaces the name, subject, message, button and audience.');
    await user.click(within(dialog).getByTestId('cancel-button'));
    expect(drafts).toEqual([]);
    expect(screen.getByTestId('audience-upcoming')).toHaveValue('no');
    await user.click(screen.getByTestId('campaign-draft-button'));
    await user.click(within(await screen.findByTestId('confirm-dialog')).getByTestId('confirm-button'));
    await waitFor(() => expect(screen.getByTestId('audience-vaccination')).toHaveValue('yes'));
    expect(screen.getByTestId('audience-upcoming')).toHaveValue('any');
    expect(screen.getByTestId('audience-species-cat')).toHaveAttribute('aria-pressed', 'false');
  });

  it('counts the recipients of a new campaign before it is saved, after the audience settles', async () => {
    const { user } = renderEditor('/clinic/campaigns/new');
    expect(await screen.findByTestId('recipients-count')).toHaveTextContent('7');
    expect(newPreviews).toEqual([{ clinicId: managerUser.clinicId, audience: {} }]);
    await user.click(screen.getByTestId('audience-species-dog'));
    await user.selectOptions(screen.getByTestId('audience-vaccination'), 'yes');
    expect(screen.getByTestId('recipients-card')).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(screen.getByTestId('recipients-count')).toHaveTextContent('2'), {
      timeout: 3000,
    });
    await waitFor(() => expect(screen.getByTestId('recipients-card')).toHaveAttribute('aria-busy', 'false'));
    expect(newPreviews).toEqual([
      { clinicId: managerUser.clinicId, audience: {} },
      { clinicId: managerUser.clinicId, audience: { species: ['dog'], vaccinationDue: true } },
    ]);
    expect(previews).toBe(0);
    expect(created).toEqual([]);
  });

  it('explains a failed count of a new campaign', async () => {
    server.use(
      http.post('/api/campaigns/v1/audience-preview', () =>
        problem(502, 'A service this needs is not available.'),
      ),
    );
    renderEditor('/clinic/campaigns/new');
    expect(await screen.findByTestId('recipients-error')).toHaveTextContent(/mail service is not answering/);
  });

  it('saves the audience on its own and recounts the recipients', async () => {
    const { user } = renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    expect(await screen.findByTestId('recipients-count')).toHaveTextContent('7');
    expect(previews).toBe(1);
    await user.click(screen.getByTestId('audience-species-cat'));
    await user.selectOptions(screen.getByTestId('audience-vaccination'), 'yes');
    await waitFor(() => expect(patched).toHaveLength(1), { timeout: 3000 });
    expect(patched[0]).toEqual({
      name: null,
      audience: { species: ['dog', 'cat'], vaccinationDue: true },
      channels: null,
      subject: null,
      body: null,
      ctaLabel: null,
      ctaUrl: null,
    });
    await waitFor(() => expect(previews).toBe(2));
    expect(screen.getByTestId('save-campaign-button')).toBeDisabled();
  });

  it('saves edits, sends a test to the manager and sends the campaign now', async () => {
    const { user } = renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    const subject = await screen.findByTestId('campaign-subject-input');
    await user.clear(subject);
    await user.type(subject, 'Vaccines are due');
    await user.click(screen.getByTestId('send-test-button'));
    expect(
      await screen.findByText('Test sent to boss@test.com and to your notifications'),
    ).toBeInTheDocument();
    expect(patched[0]).toMatchObject({ subject: 'Vaccines are due', ctaLabel: 'Book a visit' });
    expect(tests).toBe(1);

    await screen.findByTestId('recipients-count');
    await user.click(screen.getByTestId('send-campaign-button'));
    const dialog = await screen.findByTestId('confirm-dialog');
    expect(dialog).toHaveTextContent('Send this campaign now?');
    expect(dialog).toHaveTextContent('It goes to 7 pet owners.');
    await user.click(within(dialog).getByTestId('confirm-button'));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^/clinic/campaigns/${SHORT}$`)),
    );
    expect(sent).toEqual([{ scheduledAt: null }]);
  });

  it('schedules within 90 days and refuses a time in the past', async () => {
    const { user } = renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    await user.click(await screen.findByTestId('send-mode-later'));
    const at = screen.getByTestId('send-at-input');
    fireEvent.change(at, { target: { value: '2020-01-01T10:00' } });
    await user.click(screen.getByTestId('send-campaign-button'));
    expect(await screen.findByText('Pick a time in the future.')).toBeInTheDocument();
    const later = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const value = `${later.getFullYear()}-${pad(later.getMonth() + 1)}-${pad(later.getDate())}T09:00`;
    fireEvent.change(at, { target: { value } });
    expect(screen.getByTestId('send-campaign-button')).toHaveTextContent('Schedule');
    await user.click(screen.getByTestId('send-campaign-button'));
    await user.click(within(await screen.findByTestId('confirm-dialog')).getByTestId('confirm-button'));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]?.scheduledAt).toBe(new Date(value).toISOString());
  });

  it.each([
    [409, /already gone out/],
    [422, /No pet owners match this audience/],
    [429, /demo has sent as many campaigns/],
  ])('explains a %i from sending in plain words', async (status, message) => {
    server.use(http.post('/api/campaigns/v1/campaigns/:id/send', () => problem(status, 'Problem')));
    const { user } = renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    await user.click(await screen.findByTestId('send-campaign-button'));
    await user.click(within(await screen.findByTestId('confirm-dialog')).getByTestId('confirm-button'));
    expect(await screen.findByTestId('campaign-error')).toHaveTextContent(message);
    expect(screen.getByTestId('location')).toHaveTextContent('/edit');
  });

  it('puts a server field error next to its field', async () => {
    server.use(
      http.patch('/api/campaigns/v1/campaigns/:id', () =>
        HttpResponse.json(
          {
            title: 'The request is not valid.',
            status: 400,
            errors: { ctaUrl: ['Use an absolute https link.'] },
          },
          { status: 400 },
        ),
      ),
    );
    const { user } = renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    const link = await screen.findByTestId('campaign-ctaUrl-input');
    await user.clear(link);
    await user.type(link, 'http://x');
    await user.click(screen.getByTestId('save-campaign-button'));
    expect(await screen.findByText('Use an absolute https link.')).toBeInTheDocument();
  });

  it('cancels a campaign after asking and shows its page', async () => {
    const { user } = renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    await user.click(await screen.findByTestId('cancel-campaign-button'));
    const dialog = await screen.findByTestId('confirm-dialog');
    expect(dialog).toHaveTextContent('Cancel this campaign?');
    await user.click(within(dialog).getByTestId('confirm-button'));
    await waitFor(() => expect(cancelled).toBe(1));
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^/clinic/campaigns/${SHORT}$`)),
    );
  });

  it('opens a sent campaign on its page instead of the editor', async () => {
    stored = { ...sentCampaign, id: CAMPAIGN_ID };
    renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(new RegExp(`^/clinic/campaigns/${SHORT}$`)),
    );
  });

  it('shows a missing campaign in plain words', async () => {
    server.use(http.get('/api/campaigns/v1/campaigns/:id', () => problem(404, 'Not found')));
    renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    expect(await screen.findByText(/This campaign was not found/)).toBeInTheDocument();
  });

  it('lets an admin choose one of the real clinics and drafts for it', async () => {
    setSession('tok', adminUser);
    const { user } = renderEditor('/admin/campaigns/new', '/admin/campaigns');
    const select = await screen.findByTestId('campaign-clinic-select');
    await waitFor(() => expect(within(select).getAllByRole('option')).toHaveLength(3));
    expect(screen.getByTestId('recipients-hint')).toHaveTextContent(
      'Choose a clinic to count the recipients.',
    );
    expect(within(select).queryByText('Riverside Vets')).not.toBeInTheDocument();
    await user.type(screen.getByTestId('campaign-goal-input'), 'news');
    await user.click(screen.getByTestId('campaign-draft-button'));
    expect(await screen.findByText('Choose a clinic.')).toBeInTheDocument();
    await user.selectOptions(select, northPaws.id);
    await user.click(screen.getByTestId('campaign-draft-button'));
    await waitFor(() => expect(drafts).toEqual([{ clinicId: northPaws.id, goal: 'news' }]));
    await waitFor(() => expect(screen.getByTestId('recipients-count')).toHaveTextContent('2'), {
      timeout: 3000,
    });
    expect(newPreviews.at(-1)).toEqual({ clinicId: northPaws.id, audience: { vaccinationDue: true } });
    await user.click(screen.getByTestId('save-campaign-button'));
    await waitFor(() => expect(created).toHaveLength(1));
    expect(created[0]?.clinicId).toBe(northPaws.id);
    await waitFor(() =>
      expect(screen.getByTestId('location')).toHaveTextContent(`/admin/campaigns/${SHORT}/edit`),
    );
    expect(await screen.findByTestId('campaign-clinic')).toHaveTextContent(northPaws.name);
  });

  it('opens as a full-screen sheet on a phone and goes back to the list', async () => {
    setPhone(true);
    const { user } = renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    const sheet = await screen.findByTestId('campaign-editor-sheet');
    expect(await within(sheet).findByTestId('campaign-name-input')).toHaveValue('Vaccination reminder');
    expect(within(sheet).getByTestId('save-campaign-button')).toHaveTextContent('Save');
    await user.click(within(sheet).getByTestId('cancel-button'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/clinic\/campaigns$/));
  });
});
