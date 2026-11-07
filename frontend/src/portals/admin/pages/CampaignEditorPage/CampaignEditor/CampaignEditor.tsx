import './CampaignEditor.css';
import { useRef, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import type { CampaignResponse } from '../../../../../api/generated';
import {
  cancelCampaignMutation,
  createCampaignMutation,
  draftCampaignMutation,
  getCampaignQueryKey,
  getClinicOptions,
  listAllClinicsOptions,
  previewAudienceOptions,
  previewCampaignAudienceOptions,
  previewCampaignAudienceQueryKey,
  sendCampaignMutation,
  sendCampaignTestMutation,
  updateCampaignMutation,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import { errorMessage, fieldErrorsOf } from '../../../../../api/problems';
import { NO_REFRESH } from '../../../../../api/queryClient';
import { useAuth } from '../../../../../auth/useAuth';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';
import { FormSheet } from '../../../../../components/ui/FormSheet';
import { PageHeader } from '../../../../../components/ui/PageHeader';
import { campaignErrorMessage, campaignsBase, isEditable } from '../../../../../lib/campaigns';
import { toShortId } from '../../../../../lib/ids';
import { useDebouncedValue } from '../../../../../lib/useDebouncedValue';
import { useLeaveGuard } from '../../../../../lib/useLeaveGuard';
import { usePhone } from '../../../../../lib/usePhone';
import { AiDraftPanel } from '../AiDraftPanel';
import { AudienceFields } from '../AudienceFields';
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
} from '../CampaignEditorPage.helpers';
import { MAX_LENGTH } from '../CampaignEditorPage.constants';
import type { AudienceFilter } from '../../../../../api/generated';
import type { CampaignFormValues, FieldErrors } from '../CampaignEditorPage.types';
import { CampaignPreview } from '../CampaignPreview';
import { EditorSection } from '../EditorSection';
import { RecipientsCard } from '../RecipientsCard';
import { SendPanel } from '../SendPanel';
import type { SendMode } from '../SendPanel/SendPanel.types';
import { AUDIENCE_FIELDS, AUDIENCE_SYNC_MS, EVERYONE_KEY } from './CampaignEditor.constants';
import {
  audienceQuery,
  errorKeyOf,
  initialClinicOf,
  saveLabelOf,
  sendMessage,
  testNotice,
} from './CampaignEditor.helpers';
import { noticeOf } from '../../../../../lib/navigationNotice';
import type { Props, TextFieldName } from './CampaignEditor.types';

export function CampaignEditor({ campaign: data }: Props) {
  const isNew = data === undefined;
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const base = campaignsBase(user);
  const phone = usePhone();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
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
    onSuccess: (saved) => {
      queryClient.setQueryData(getCampaignQueryKey({ path: { id: saved.id } }), saved);
      void queryClient.invalidateQueries({
        queryKey: previewCampaignAudienceQueryKey({ path: { id: saved.id } }),
      });
    },
  });
  const cancel = useMutation(cancelCampaignMutation());
  const sendCampaign = useMutation(sendCampaignMutation());
  const test = useMutation({ ...sendCampaignTestMutation(), meta: NO_REFRESH });
  const draft = useMutation({ ...draftCampaignMutation(), meta: NO_REFRESH });

  const clinicParam = params.get('clinic');
  const initialClinic = initialClinicOf(admin, clinicParam, user?.clinicId);
  const [values, setValues] = useState<CampaignFormValues>(() =>
    data ? valuesOf(data) : emptyValues(initialClinic),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState(() => noticeOf(location.state));
  const [goal, setGoal] = useState('');
  const [confirmDraft, setConfirmDraft] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [mode, setMode] = useState<SendMode>(data?.scheduledAt ? 'later' : 'now');
  const [when, setWhen] = useState(() =>
    data?.scheduledAt ? localInput(new Date(data.scheduledAt)) : defaultScheduleInput(new Date()),
  );
  const leaving = useRef(false);
  const syncTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const saved = data ? valuesOf(data) : emptyValues(values.clinicId);
  const dirty = changed(values, saved);
  const editable = data ? isEditable(data) : true;
  const formAudience = audienceOf(values);
  const formKey = audienceKey(formAudience);
  const counted = useDebouncedValue(formAudience, formKey, AUDIENCE_SYNC_MS);
  const synced = data ? formKey === audienceKey(data.audience) : formKey === audienceKey(counted);
  const savedPreview = useQuery({
    ...previewCampaignAudienceOptions({ path: { id: data?.id ?? '' } }),
    enabled: data !== undefined && editable,
    placeholderData: keepPreviousData,
  });
  const newPreview = useQuery({
    ...previewAudienceOptions({ query: audienceQuery(values.clinicId, counted) }),
    enabled: isNew && values.clinicId !== '',
    placeholderData: keepPreviousData,
  });
  const preview = isNew ? newPreview : savedPreview;
  const audienceError = syncAudience.isError
    ? campaignErrorMessage(syncAudience.error, 'The audience could not be saved.')
    : undefined;
  const busy =
    create.isPending || update.isPending || sendCampaign.isPending || cancel.isPending || test.isPending;
  const blocker = useLeaveGuard(dirty, leaving);

  function scheduleSync(audience: AudienceFilter) {
    if (!data || !editable) return;
    clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(
      () => syncAudience.mutate({ path: { id: data.id }, body: audienceInput(audience) }),
      AUDIENCE_SYNC_MS,
    );
  }

  function set(patch: Partial<CampaignFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    const keys = Object.keys(patch);
    if (keys.some((key) => AUDIENCE_FIELDS.includes(key))) scheduleSync(audienceOf({ ...values, ...patch }));
    const cleared = keys.map((key) => errorKeyOf(key));
    setErrors((current) => {
      const next = { ...current };
      for (const key of cleared) if (key) delete next[key];
      return next;
    });
  }

  function fail(fallback: string) {
    return (error: unknown) => {
      const fields = fieldErrorsFrom(fieldErrorsOf(error));
      if (Object.keys(fields).length > 0) setErrors((current) => ({ ...current, ...fields }));
      else setPageError(campaignErrorMessage(error, fallback));
    };
  }

  function save(then?: (current: CampaignResponse) => void) {
    setPageError(null);
    const found = validate(values, admin && isNew);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const onError = fail('Saving failed. Try again.');
    if (!data) {
      create.mutate(
        { body: createInput(values, admin) },
        {
          onSuccess: (created) => {
            queryClient.setQueryData(getCampaignQueryKey({ path: { id: created.id } }), created);
            leaving.current = true;
            void navigate(`${base}/${toShortId(created.id)}/edit`, {
              replace: true,
              state: { notice: 'Draft saved' },
            });
          },
          onError,
        },
      );
      return;
    }
    if (!changed(values, valuesOf(data))) {
      then?.(data);
      return;
    }
    update.mutate(
      { path: { id: data.id }, body: updateInput(values) },
      {
        onSuccess: (updated) => {
          setNotice('Saved');
          then?.(updated);
        },
        onError,
      },
    );
  }

  function requestSend() {
    const found = validate(values, false);
    const whenProblem = mode === 'later' ? scheduleError(when, new Date()) : null;
    if (whenProblem) found.scheduledAt = whenProblem;
    setErrors(found);
    if (Object.keys(found).length === 0) setConfirmSend(true);
  }

  function send() {
    setConfirmSend(false);
    save((current) =>
      sendCampaign.mutate(
        {
          path: { id: current.id },
          body: { scheduledAt: mode === 'later' ? new Date(when).toISOString() : null },
        },
        {
          onSuccess: (result) => {
            leaving.current = true;
            void navigate(`${base}/${toShortId(result.id)}`);
          },
          onError: fail('Sending failed. Try again.'),
        },
      ),
    );
  }

  function cancelCampaign() {
    setConfirmCancel(false);
    if (!data) return;
    cancel.mutate(
      { path: { id: data.id } },
      {
        onSuccess: () => {
          leaving.current = true;
          void navigate(`${base}/${toShortId(data.id)}`);
        },
        onError: fail('The campaign could not be cancelled. Try again.'),
      },
    );
  }

  function sendTest() {
    save((current) =>
      test.mutate(
        { path: { id: current.id } },
        {
          onSuccess: (result) => setNotice(testNotice(result)),
          onError: fail('The test could not be sent. Try again.'),
        },
      ),
    );
  }

  function requestDraft() {
    if (!goal.trim()) return;
    if (values.subject.trim() || values.body.trim() || formKey !== EVERYONE_KEY) setConfirmDraft(true);
    else writeDraft();
  }

  function writeDraft() {
    setConfirmDraft(false);
    if (!values.clinicId) {
      setErrors((current) => ({ ...current, clinicId: 'Choose a clinic.' }));
      return;
    }
    draft.mutate(
      { body: { clinicId: values.clinicId, goal: goal.trim() } },
      {
        onSuccess: (result) =>
          set({
            name: result.name,
            subject: result.subject,
            body: result.body,
            ctaLabel: result.ctaLabel,
            ctaUrl: result.ctaPath,
            ...audienceValues(result.audience),
          }),
      },
    );
  }

  const realClinics = (clinics.data ?? []).filter((clinic) => !clinic.demoSandbox && clinic.isActive);
  const clinicName = admin
    ? (clinics.data?.find((clinic) => clinic.id === values.clinicId)?.name ??
      data?.clinicName ??
      'Your clinic')
    : (ownClinic.data?.name ?? 'Your clinic');
  const title = isNew ? 'New campaign' : values.name.trim() || data?.name || 'Campaign';
  const count = preview.data ? preview.data.count : null;

  if (data && !isEditable(data)) return <Navigate to={`${base}/${toShortId(data.id)}`} replace />;

  function setText(key: TextFieldName, value: string) {
    const patch: Partial<CampaignFormValues> = {};
    patch[key] = value;
    set(patch);
  }

  const field = (key: TextFieldName, label: string, placeholder?: string) => (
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
        htmlInput: { maxLength: MAX_LENGTH[key], 'data-testid': `campaign-${key}-input` },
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
            error={
              draft.isError ? errorMessage(draft.error, 'The draft could not be written. Try again.') : null
            }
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
          <AudienceFields values={values} onChange={set} error={errors.audience ?? audienceError} />
        </EditorSection>
        <EditorSection flat={phone} id="campaign-message" title="Message">
          {field('name', 'Name')}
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
          {field('subject', 'Subject')}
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
            slotProps={{ htmlInput: { maxLength: MAX_LENGTH.body, 'data-testid': 'campaign-body-input' } }}
          />
          <Stack direction="row" className="cta">
            {field('ctaLabel', 'Button label')}
            {field('ctaUrl', 'Button link', '/portal/… or https://…')}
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
              <Button onClick={sendTest} disabled={busy} data-testid="send-test-button">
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

  const saveLabel = saveLabelOf(isNew, update.isPending);

  if (phone) {
    return (
      <Stack className="campaign-editor" data-testid="campaign-editor-page">
        <FormSheet
          open
          title={isNew ? 'New campaign' : 'Campaign'}
          onClose={() => void navigate(base)}
          onSubmit={(event) => {
            event.preventDefault();
            save();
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
    <Stack component="section" className="campaign-editor" data-testid="campaign-editor-page">
      <PageHeader
        back={{ to: base, label: 'Campaigns', testId: 'back-to-campaigns' }}
        title={title}
        actions={
          <Button
            variant={isNew ? 'contained' : 'text'}
            onClick={() => save()}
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
