import './CampaignEditorPage.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { Navigate, useBlocker, useNavigate, useParams, useSearchParams } from 'react-router';
import { ApiError, errorMessage } from '../../../../api/client';
import type { AudienceFilter, CampaignResponse, TestSendResult } from '../../../../api/generated/campaigns';
import { formatDateTime } from '../../../../lib/format';
import { useAuth } from '../../../../auth/useAuth';
import { ConfirmDialog } from '../../../../components/ConfirmDialog';
import { ErrorState } from '../../../../components/ErrorState';
import { FormSheet } from '../../../../components/FormSheet';
import { LoadingState } from '../../../../components/LoadingState';
import { PageHeader } from '../../../../components/PageHeader';
import { campaignErrorMessage, campaignsBase, isEditable } from '../../../../lib/campaigns';
import { toShortId, toUuid } from '../../../../lib/ids';
import { usePhone } from '../../../../lib/usePhone';
import { AiDraftPanel } from './AiDraftPanel';
import { AudienceFields } from './AudienceFields';
import {
  audienceInput,
  audienceKey,
  audienceOf,
  audienceValues,
  changed,
  createInput,
  defaultScheduleInput,
  emptyValues,
  fieldErrorsFrom,
  localInput,
  scheduleBounds,
  scheduleError,
  updateInput,
  validate,
  valuesOf,
} from './campaignForm';
import type { CampaignFormValues, FieldErrors } from './campaignForm.types';
import { CampaignPreview } from './CampaignPreview';
import { EditorSection } from './EditorSection';
import { RecipientsCard } from './RecipientsCard';
import { SendPanel } from './SendPanel';
import type { SendMode } from './SendPanel/SendPanel.types';
import { useQuery, keepPreviousData, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  listAllClinicsOptions,
  draftCampaignMutation,
  getClinicOptions,
} from '../../../../api/generated/portal/@tanstack/react-query.gen';
import {
  cancelCampaignMutation,
  createCampaignMutation,
  getCampaignOptions,
  sendCampaignMutation,
  sendCampaignTestMutation,
  updateCampaignMutation,
  getCampaignQueryKey,
} from '../../../../api/generated/campaigns/@tanstack/react-query.gen';
import { previewAudience, previewCampaignAudience } from '../../../../api/generated/campaigns';
import { NO_REFRESH } from '../../../../api/queryClient';

export const AUDIENCE_SYNC_MS = 500;

const EVERYONE_KEY = audienceKey({});

function testNotice(result: TestSendResult): string {
  if (result.email && result.inApp) return `Test sent to ${result.email} and to your notifications`;
  if (result.email) return `Test sent to ${result.email}`;
  if (result.inApp) return 'Test sent to your notifications';
  return 'Nothing was sent: your account has no email address.';
}

function sendMessage(count: number, when: string | null): string {
  const owners = `${count} ${count === 1 ? 'pet owner' : 'pet owners'}`;
  const at = when ? new Date(when) : null;
  return at && !Number.isNaN(at.getTime())
    ? `It goes to ${owners} on ${formatDateTime(at.toISOString())}.`
    : `It goes to ${owners}.`;
}

export function CampaignEditorPage() {
  const { campaignId: param } = useParams();
  const isNew = param === undefined;
  const id = isNew ? undefined : toUuid(param);
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const base = campaignsBase(user);
  const phone = usePhone();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const campaign = useQuery({ ...getCampaignOptions({ path: { id: id ?? '' } }), enabled: id !== undefined });
  const clinics = useQuery({ ...listAllClinicsOptions(), enabled: admin });
  const ownClinic = useQuery({
    ...getClinicOptions({ path: { slug: user?.clinicSlug ?? '' } }),
    enabled: !admin && Boolean(user?.clinicSlug),
  });
  const create = useMutation(createCampaignMutation());
  const update = useMutation(updateCampaignMutation());
  const syncAudience = useMutation({
    ...updateCampaignMutation(),
    meta: NO_REFRESH,
    onSuccess: (saved) => queryClient.setQueryData(getCampaignQueryKey({ path: { id: saved.id } }), saved),
  });
  const cancel = useMutation(cancelCampaignMutation());
  const sendCampaign = useMutation(sendCampaignMutation());
  const test = useMutation({ ...sendCampaignTestMutation(), meta: NO_REFRESH });
  const draft = useMutation({ ...draftCampaignMutation(), meta: NO_REFRESH });

  const clinicParam = params.get('clinic');
  const initialClinic = admin ? (clinicParam ? toUuid(clinicParam) : '') : (user?.clinicId ?? '');
  const [values, setValues] = useState<CampaignFormValues>(() => emptyValues(initialClinic));
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [goal, setGoal] = useState('');
  const [draftError, setDraftError] = useState<string | null>(null);
  const [confirmDraft, setConfirmDraft] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [mode, setMode] = useState<SendMode>('now');
  const [when, setWhen] = useState(() => defaultScheduleInput(new Date()));
  const [audienceError, setAudienceError] = useState<string | null>(null);
  const leaving = useRef(false);

  const data = campaign.data;
  const saved = data ? valuesOf(data) : emptyValues(values.clinicId);
  const dirty = changed(values, saved);
  const editable = data ? isEditable(data) : isNew;
  const formAudience = audienceOf(values);
  const formKey = audienceKey(formAudience);
  const savedKey = data ? audienceKey(data.audience) : null;
  const audienceRef = useRef(formAudience);
  audienceRef.current = formAudience;
  const [counted, setCounted] = useState<{ audience: AudienceFilter; key: string }>(() => ({
    audience: formAudience,
    key: formKey,
  }));
  const synced = isNew ? formKey === counted.key : data !== undefined && formKey === savedKey;
  const savedPreview = useQuery({
    queryKey: ['previewCampaignAudience', data?.id, savedKey],
    queryFn: async () => (await previewCampaignAudience({ path: { id: data?.id ?? '' } })).data,
    enabled: data !== undefined && editable,
    placeholderData: keepPreviousData,
  });
  const newPreview = useQuery({
    queryKey: ['previewAudience', values.clinicId, counted.key],
    queryFn: async () =>
      (await previewAudience({ body: { clinicId: values.clinicId, audience: counted.audience } })).data,
    enabled: isNew && values.clinicId !== '',
    placeholderData: keepPreviousData,
  });
  const preview = isNew ? newPreview : savedPreview;
  const syncMutate = syncAudience.mutate;
  const busy =
    create.isPending || update.isPending || sendCampaign.isPending || cancel.isPending || test.isPending;

  useEffect(() => {
    if (!data || loadedId === data.id) return;
    setValues(valuesOf(data));
    setLoadedId(data.id);
    if (data.scheduledAt) {
      setMode('later');
      setWhen(localInput(new Date(data.scheduledAt)));
    }
    leaving.current = false;
  }, [data, loadedId]);

  useEffect(() => {
    if (!data || !editable || loadedId !== data.id || formKey === savedKey) return;
    const timer = setTimeout(() => {
      setAudienceError(null);
      syncMutate(
        { path: { id: data.id }, body: audienceInput(audienceRef.current) },
        {
          onError: (error) =>
            setAudienceError(campaignErrorMessage(error, 'The audience could not be saved.')),
        },
      );
    }, AUDIENCE_SYNC_MS);
    return () => clearTimeout(timer);
  }, [data, editable, loadedId, formKey, savedKey, syncMutate]);

  useEffect(() => {
    if (!isNew || formKey === counted.key) return;
    const timer = setTimeout(
      () => setCounted({ audience: audienceRef.current, key: formKey }),
      AUDIENCE_SYNC_MS,
    );
    return () => clearTimeout(timer);
  }, [isNew, formKey, counted.key]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !leaving.current && currentLocation.pathname !== nextLocation.pathname,
  );

  function set(patch: Partial<CampaignFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    const cleared = Object.keys(patch).map((key) => (key === 'inApp' || key === 'email' ? 'channels' : key));
    setErrors((current) => {
      const next = { ...current };
      for (const key of cleared) delete next[key as keyof FieldErrors];
      return next;
    });
  }

  function fail(error: unknown, fallback: string) {
    if (error instanceof ApiError && Array.isArray(error.details)) {
      const fields = fieldErrorsFrom(
        error.details.filter(
          (d): d is { path: string; message: string } =>
            typeof d === 'object' && d !== null && 'path' in d && 'message' in d,
        ),
      );
      if (Object.keys(fields).length > 0) {
        setErrors((current) => ({ ...current, ...fields }));
        return;
      }
    }
    setPageError(campaignErrorMessage(error, fallback));
  }

  async function save(): Promise<CampaignResponse | null> {
    setPageError(null);
    const found = validate(values, admin && isNew);
    setErrors(found);
    if (Object.keys(found).length > 0) return null;
    try {
      if (!data) {
        const created = await create.mutateAsync({ body: createInput(values, admin) });
        leaving.current = true;
        setNotice('Draft saved');
        void navigate(`${base}/${toShortId(created.id)}/edit`, { replace: true });
        return created;
      }
      if (!changed(values, valuesOf(data))) return data;
      const updated = await update.mutateAsync({ path: { id: data.id }, body: updateInput(values) });
      setNotice('Saved');
      return updated;
    } catch (error) {
      fail(error, 'Saving failed. Try again.');
      return null;
    }
  }

  function requestSend() {
    const found = validate(values, false);
    const whenProblem = mode === 'later' ? scheduleError(when, new Date()) : null;
    if (whenProblem) found.scheduledAt = whenProblem;
    setErrors(found);
    if (Object.keys(found).length === 0) setConfirmSend(true);
  }

  async function send() {
    setConfirmSend(false);
    const current = await save();
    if (!current) return;
    try {
      const result = await sendCampaign.mutateAsync({
        path: { id: current.id },
        body: { scheduledAt: mode === 'later' ? new Date(when).toISOString() : null },
      });
      leaving.current = true;
      void navigate(`${base}/${toShortId(result.id)}`);
    } catch (error) {
      fail(error, 'Sending failed. Try again.');
    }
  }

  async function cancelCampaign() {
    setConfirmCancel(false);
    if (!data) return;
    try {
      await cancel.mutateAsync({ path: { id: data.id } });
      leaving.current = true;
      void navigate(`${base}/${toShortId(data.id)}`);
    } catch (error) {
      fail(error, 'The campaign could not be cancelled. Try again.');
    }
  }

  async function sendTest() {
    const current = await save();
    if (!current) return;
    try {
      setNotice(testNotice(await test.mutateAsync({ path: { id: current.id } })));
    } catch (error) {
      fail(error, 'The test could not be sent. Try again.');
    }
  }

  function requestDraft() {
    if (!goal.trim()) return;
    if (values.subject.trim() || values.body.trim() || formKey !== EVERYONE_KEY) setConfirmDraft(true);
    else void writeDraft();
  }

  async function writeDraft() {
    setConfirmDraft(false);
    setDraftError(null);
    if (!values.clinicId) {
      setErrors((current) => ({ ...current, clinicId: 'Choose a clinic.' }));
      return;
    }
    try {
      const result = await draft.mutateAsync({ body: { clinicId: values.clinicId, goal: goal.trim() } });
      set({
        name: result.name,
        subject: result.subject,
        body: result.body,
        ctaLabel: result.ctaLabel,
        ctaUrl: result.ctaPath,
        ...audienceValues(result.audience),
      });
    } catch (error) {
      setDraftError(errorMessage(error, 'The draft could not be written. Try again.'));
    }
  }

  const realClinics = (clinics.data ?? []).filter((c) => !c.demoSandbox && c.isActive);
  const clinicName = admin
    ? (clinics.data?.find((c) => c.id === values.clinicId)?.name ?? data?.clinicName ?? 'Your clinic')
    : (ownClinic.data?.name ?? 'Your clinic');
  const title = isNew ? 'New campaign' : values.name.trim() || data?.name || 'Campaign';
  const count = preview.data ? Number(preview.data.count) : null;

  if (!isNew && campaign.isPending) {
    return (
      <Stack className="campaign-editor-page" data-testid="campaign-editor-page">
        <LoadingState label="Loading campaign" />
      </Stack>
    );
  }
  if (!isNew && (campaign.isError || !data)) {
    return (
      <Stack className="campaign-editor-page" data-testid="campaign-editor-page">
        <PageHeader back={{ to: base, label: 'Campaigns', testId: 'back-to-campaigns' }} title="Campaign" />
        <ErrorState
          message={campaignErrorMessage(campaign.error, 'The campaign could not be loaded.')}
          onRetry={() => void campaign.refetch()}
        />
      </Stack>
    );
  }
  if (data && !isEditable(data) && !busy && !leaving.current) {
    return <Navigate to={`${base}/${toShortId(data.id)}`} replace />;
  }

  function setText(key: 'name' | 'subject' | 'ctaLabel' | 'ctaUrl', value: string) {
    const patch: Partial<CampaignFormValues> = {};
    patch[key] = value;
    set(patch);
  }

  const field = (
    key: 'name' | 'subject' | 'ctaLabel' | 'ctaUrl',
    label: string,
    maxLength: number,
    placeholder?: string,
  ) => (
    <TextField
      label={label}
      value={values[key]}
      onChange={(event) => setText(key, event.target.value)}
      error={errors[key] !== undefined}
      helperText={errors[key]}
      {...(placeholder ? { placeholder } : {})}
      fullWidth
      slotProps={{
        inputLabel: placeholder ? { shrink: true } : {},
        htmlInput: { maxLength, 'data-testid': `campaign-${key}-input` },
      }}
    />
  );

  const content: ReactNode = (
    <Stack className="layout">
      <Stack className="main">
        {pageError && (
          <Alert severity="error" onClose={() => setPageError(null)} data-testid="campaign-error">
            {pageError}
          </Alert>
        )}
        <EditorSection flat={phone} id="campaign-ai" title="Draft with AI">
          <AiDraftPanel
            goal={goal}
            onGoal={setGoal}
            onDraft={requestDraft}
            drafting={draft.isPending}
            error={draftError}
          />
        </EditorSection>
        <EditorSection flat={phone} id="campaign-audience" title="Audience">
          {admin && isNew && (
            <TextField
              select
              label="Clinic"
              value={values.clinicId}
              onChange={(event) => set({ clinicId: event.target.value })}
              error={errors.clinicId !== undefined}
              helperText={errors.clinicId}
              slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'campaign-clinic-select' } }}
            >
              <option value="">Choose a clinic</option>
              {realClinics.map((clinic) => (
                <option key={clinic.id} value={clinic.id}>
                  {clinic.name}
                </option>
              ))}
            </TextField>
          )}
          {admin && !isNew && (
            <Typography variant="body2" className="muted" data-testid="campaign-clinic">
              {clinicName}
            </Typography>
          )}
          <AudienceFields
            values={values}
            onChange={set}
            error={errors.audience ?? audienceError ?? undefined}
          />
        </EditorSection>
        <EditorSection flat={phone} id="campaign-message" title="Message">
          {field('name', 'Name', 120)}
          <Stack className="channels">
            <Stack direction="row" className="switches">
              <FormControlLabel
                control={
                  <Switch
                    checked={values.inApp}
                    onChange={(event) => set({ inApp: event.target.checked })}
                    slotProps={{ input: { 'aria-label': 'In-app message' } }}
                    data-testid="campaign-in-app-switch"
                  />
                }
                label="In-app message"
              />
              <FormControlLabel
                control={
                  <Switch
                    checked={values.email}
                    onChange={(event) => set({ email: event.target.checked })}
                    slotProps={{ input: { 'aria-label': 'Email' } }}
                    data-testid="campaign-email-switch"
                  />
                }
                label="Email"
              />
            </Stack>
            {errors.channels && <FormHelperText error>{errors.channels}</FormHelperText>}
          </Stack>
          {field('subject', 'Subject', 200)}
          <TextField
            label="Message"
            value={values.body}
            onChange={(event) => set({ body: event.target.value })}
            error={errors.body !== undefined}
            helperText={errors.body}
            multiline
            minRows={6}
            maxRows={16}
            fullWidth
            slotProps={{ htmlInput: { maxLength: 5000, 'data-testid': 'campaign-body-input' } }}
          />
          <Stack direction="row" className="cta">
            {field('ctaLabel', 'Button label', 40)}
            {field('ctaUrl', 'Button link', 2000, '/portal/… or https://…')}
          </Stack>
        </EditorSection>
      </Stack>
      <Stack className="side">
        <EditorSection flat={phone} id="campaign-recipients" title="Recipients">
          <RecipientsCard
            preview={preview.data}
            hint={values.clinicId ? null : 'Choose a clinic to count the recipients.'}
            loading={preview.isFetching}
            stale={!synced || preview.isPlaceholderData}
            error={
              preview.isError
                ? campaignErrorMessage(preview.error, 'The recipients could not be counted.')
                : null
            }
          />
        </EditorSection>
        <EditorSection
          flat={phone}
          id="campaign-preview"
          title="Preview"
          actions={
            data && (
              <Button onClick={() => void sendTest()} disabled={busy} data-testid="send-test-button">
                {test.isPending ? 'Sending' : 'Send a test'}
              </Button>
            )
          }
        >
          <CampaignPreview
            clinicName={clinicName}
            subject={values.subject}
            body={values.body}
            ctaLabel={values.ctaLabel}
            inApp={values.inApp}
            email={values.email}
          />
        </EditorSection>
        {data && (
          <EditorSection flat={phone} id="campaign-send" title="Send">
            <SendPanel
              scheduledAt={data.scheduledAt}
              mode={mode}
              onMode={setMode}
              when={when}
              onWhen={(next) => {
                setWhen(next);
                setErrors(({ scheduledAt: _cleared, ...rest }) => rest);
              }}
              bounds={scheduleBounds(new Date())}
              whenError={errors.scheduledAt}
              busy={busy}
              onSend={requestSend}
              onCancel={() => setConfirmCancel(true)}
            />
          </EditorSection>
        )}
      </Stack>
    </Stack>
  );

  const dialogs = (
    <>
      <ConfirmDialog
        open={confirmDraft}
        title="Replace what you wrote with an AI draft?"
        message="The draft replaces the name, subject, message, button and audience."
        confirmLabel="Replace"
        onConfirm={writeDraft}
        onClose={() => setConfirmDraft(false)}
      />
      <ConfirmDialog
        open={confirmSend}
        title={mode === 'later' ? 'Schedule this campaign?' : 'Send this campaign now?'}
        {...(count === null ? {} : { message: sendMessage(count, mode === 'later' ? when : null) })}
        confirmLabel={mode === 'later' ? 'Schedule campaign' : 'Send campaign'}
        tone="primary"
        onConfirm={send}
        onClose={() => setConfirmSend(false)}
      />
      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this campaign?"
        message="It will not be sent. A cancelled campaign cannot be sent again."
        confirmLabel="Cancel campaign"
        onConfirm={cancelCampaign}
        onClose={() => setConfirmCancel(false)}
      />
      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        confirmLabel="Leave"
        onConfirm={() => blocker.proceed?.()}
        onClose={() => blocker.reset?.()}
      />
      <Snackbar
        open={notice !== null}
        autoHideDuration={4000}
        onClose={() => setNotice(null)}
        message={notice}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        data-testid="campaign-notice"
      />
    </>
  );

  const saveLabel = isNew ? 'Save draft' : update.isPending ? 'Saving' : 'Save';

  if (phone) {
    return (
      <Stack className="campaign-editor-page" data-testid="campaign-editor-page">
        <FormSheet
          open
          title={isNew ? 'New campaign' : 'Campaign'}
          onClose={() => void navigate(base)}
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
          submitLabel={saveLabel}
          submitting={busy}
          submitTestId="save-campaign-button"
          className="campaign-editor-sheet"
          testId="campaign-editor-sheet"
          maxWidth="md"
        >
          {content}
        </FormSheet>
        {dialogs}
      </Stack>
    );
  }

  return (
    <Stack component="section" className="campaign-editor-page" data-testid="campaign-editor-page">
      <PageHeader
        back={{ to: base, label: 'Campaigns', testId: 'back-to-campaigns' }}
        title={title}
        actions={
          <Button
            variant={isNew ? 'contained' : 'text'}
            onClick={() => void save()}
            disabled={busy || (!isNew && !dirty)}
            data-testid="save-campaign-button"
          >
            {saveLabel}
          </Button>
        }
      />
      {content}
      {dialogs}
    </Stack>
  );
}
