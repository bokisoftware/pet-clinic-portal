import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type CampaignResponse,
  type CreateCampaignRequest,
  type UpdateCampaignRequest,
  type SendCampaignRequest,
  type DraftCampaignBody,
} from '../../../../api/generated';
import { clearSession, setSession } from '../../../../auth/store';
import { toShortId } from '../../../../utils/ids';
import { northPaws } from '../../../../testing/admin-fixtures';
import {
  adminClinicList,
  CAMPAIGN_ID,
  draftCampaign,
  preview,
  sentCampaign,
} from '../../../../testing/campaign-fixtures';
import { adminUser, clinic, managerUser } from '../../../../testing/fixtures';
import { setPhone } from '../../../../testing/media';
import { server } from '../../../../testing/msw';
import { LocationProbe, renderRoute } from '../../../../testing/router';
import { CampaignEditorPage } from './CampaignEditorPage';
import {
  handleDraftCampaign,
  handleGetClinic,
  handleListAllClinics,
  handleCancelCampaign,
  handleCreateCampaign,
  handleGetCampaign,
  handlePreviewAudience,
  handlePreviewCampaignAudience,
  handleSendCampaign,
  handleSendCampaignTest,
  handleUpdateCampaign,
} from '../../../../api/generated/msw.gen';
import { problem } from '../../../../testing/problems';
import type { AudienceFilter } from '../../../../api/generated';

function flag(value: string | null): boolean | undefined {
  return value === null ? undefined : value === 'true';
}

export function previewRequestOf(params: URLSearchParams): PreviewRequest {
  const audience: AudienceFilter = {};
  const species = params.getAll('species');
  if (species.length > 0) audience.species = species;
  const vaccinationDue = flag(params.get('vaccinationDue'));
  if (vaccinationDue !== undefined) audience.vaccinationDue = vaccinationDue;
  const months = params.get('noVisitForMonths');
  if (months !== null) audience.noVisitForMonths = Number(months);
  const upcoming = flag(params.get('upcomingAppointment'));
  if (upcoming !== undefined) audience.upcomingAppointment = upcoming;
  return { clinicId: params.get('clinicId'), audience };
}

export type PreviewRequest = { clinicId: string | null; audience: AudienceFilter };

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

describe('CampaignEditorPage', () => {
  let stored: CampaignResponse;
  let created: CreateCampaignRequest[] = [];
  let patched: UpdateCampaignRequest[] = [];
  let sent: SendCampaignRequest[] = [];
  let drafts: DraftCampaignBody[] = [];
  let previews = 0;
  let newPreviews: PreviewRequest[] = [];
  let tests = 0;
  let cancelled = 0;

  beforeAll(() => {
    server.listen({ onUnhandledRequest: 'error' });
    Element.prototype.scrollIntoView = vi.fn();
  });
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
      handleGetClinic(() => HttpResponse.json(clinic)),
      handleListAllClinics(() => HttpResponse.json(adminClinicList)),
      handleGetCampaign(() => HttpResponse.json(stored)),
      handleCreateCampaign(async ({ request }) => {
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
      handleUpdateCampaign(async ({ request }) => {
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
      handlePreviewCampaignAudience(() => {
        previews++;
        return HttpResponse.json(preview);
      }),
      handlePreviewAudience(({ request }) => {
        const counted = previewRequestOf(new URL(request.url).searchParams);
        newPreviews.push(counted);
        return HttpResponse.json(
          counted.audience.vaccinationDue ? { count: 2, sample: preview.sample } : preview,
        );
      }),
      handleSendCampaign(async ({ request }) => {
        const body = await request.json();
        if (!body) return HttpResponse.json({}, { status: 400 });
        sent.push(body);
        stored = body.scheduledAt
          ? { ...stored, status: 'scheduled', scheduledAt: body.scheduledAt }
          : { ...stored, status: 'sending' };
        return HttpResponse.json(stored);
      }),
      handleSendCampaignTest(() => {
        tests++;
        return HttpResponse.json({ email: 'boss@test.com', inApp: true });
      }),
      handleCancelCampaign(() => {
        cancelled++;
        stored = { ...stored, status: 'cancelled' };
        return HttpResponse.json(stored);
      }),
      handleDraftCampaign(async ({ request }) => {
        const body = await request.json();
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
    expect(await screen.findAllByText('Required')).toHaveLength(3);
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
    expect(screen.queryByText('Susan Davis')).not.toBeInTheDocument();
    expect(await screen.findByText('Draft saved')).toBeInTheDocument();
  });

  it('asks before an AI draft replaces text and explains a failed draft', async () => {
    server.use(handleDraftCampaign(() => problem(503, 'The AI is busy.')));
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
    server.use(handlePreviewAudience(() => problem(502, 'A service this needs is not available.')));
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
    fireEvent.change(at, { target: { value: '01/01/2020 10:00' } });
    await user.click(screen.getByTestId('send-campaign-button'));
    expect(await screen.findByText('Pick a time in the future.')).toBeInTheDocument();
    const later = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const value = `${later.getFullYear()}-${pad(later.getMonth() + 1)}-${pad(later.getDate())}T09:00`;
    const typed = `${pad(later.getMonth() + 1)}/${pad(later.getDate())}/${later.getFullYear()} 09:00`;
    fireEvent.change(at, { target: { value: typed } });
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
    server.use(handleSendCampaign(() => problem(status, 'Problem')));
    const { user } = renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    await user.click(await screen.findByTestId('send-campaign-button'));
    await user.click(within(await screen.findByTestId('confirm-dialog')).getByTestId('confirm-button'));
    expect(await screen.findByTestId('campaign-error')).toHaveTextContent(message);
    expect(screen.getByTestId('location')).toHaveTextContent('/edit');
  });

  it('puts a server field error next to its field', async () => {
    server.use(
      handleUpdateCampaign(() =>
        problem(400, 'Use an absolute https link.', [
          { path: 'ctaUrl', message: 'Use an absolute https link.' },
        ]),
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
    server.use(handleGetCampaign(() => problem(404, 'Not found')));
    renderEditor(`/clinic/campaigns/${SHORT}/edit`);
    expect(
      await screen.findByText(/This campaign doesn't exist or isn't in your clinic/),
    ).toBeInTheDocument();
  });

  it('lets an admin choose one of the real clinics and drafts for it', async () => {
    setSession('tok', adminUser);
    const { user } = renderEditor('/admin/campaigns/new', '/admin/campaigns');
    const select = await screen.findByTestId('campaign-clinic-select');
    await waitFor(() => expect(within(select).getAllByRole('option')).toHaveLength(3));
    expect(screen.getByTestId('recipients-hint')).toHaveTextContent(
      'Choose a clinic to count the recipients.',
    );
    expect(within(select).queryByText('Bridge Street Vets')).not.toBeInTheDocument();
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
