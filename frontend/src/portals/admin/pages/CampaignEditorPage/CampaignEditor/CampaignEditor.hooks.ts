import { useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import type { AudienceFilter, CampaignResponse } from '../../../../../api/generated';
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
import { campaignErrorMessage, campaignsBase, isEditable } from '../../../../../lib/campaigns';
import { toShortId } from '../../../../../lib/ids';
import { noticeOf } from '../../../../../lib/navigationNotice';
import { useDebouncedValue } from '../../../../../lib/useDebouncedValue';
import { useLeaveGuard } from '../../../../../lib/useLeaveGuard';
import { markScenarioStep } from '../../../../../lib/scenarios';
import { shownClinic, useDemoClinic } from '../../../scope';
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
  scheduleError,
  updateInput,
  validate,
  valuesOf,
} from '../CampaignEditorPage.helpers';
import type { CampaignFormValues, FieldErrors } from '../CampaignEditorPage.types';
import type { SendMode } from '../SendPanel/SendPanel.types';
import { AUDIENCE_FIELDS, AUDIENCE_SYNC_MS, EVERYONE_KEY } from './CampaignEditor.constants';
import {
  audienceQuery,
  clinicNameOf,
  errorKeyOf,
  initialClinicOf,
  testNotice,
} from './CampaignEditor.helpers';
import type {
  CampaignForm,
  CampaignSave,
  DraftDeps,
  LeaveOptions,
  SaveDeps,
  SendDeps,
  TextFieldName,
} from './CampaignEditor.types';

export function useAudienceSync(data: CampaignResponse | undefined) {
  const queryClient = useQueryClient();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sync = useMutation({
    ...updateCampaignMutation(),
    meta: NO_REFRESH,
    onSuccess: (saved) => {
      queryClient.setQueryData(getCampaignQueryKey({ path: { id: saved.id } }), saved);
      void queryClient.invalidateQueries({
        queryKey: previewCampaignAudienceQueryKey({ path: { id: saved.id } }),
      });
    },
  });

  function schedule(audience: AudienceFilter) {
    if (!data || !isEditable(data)) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => sync.mutate({ path: { id: data.id }, body: audienceInput(audience) }),
      AUDIENCE_SYNC_MS,
    );
  }

  const error = sync.isError
    ? campaignErrorMessage(sync.error, 'The audience could not be saved.')
    : undefined;
  return { schedule, error };
}

export function useCampaignValues(
  data: CampaignResponse | undefined,
  initialClinic: string,
  onAudience: (audience: AudienceFilter) => void,
): CampaignForm {
  const [values, setValues] = useState<CampaignFormValues>(() =>
    data ? valuesOf(data) : emptyValues(initialClinic),
  );
  const [errors, setErrors] = useState<FieldErrors>({});

  function set(patch: Partial<CampaignFormValues>) {
    setValues((current) => ({ ...current, ...patch }));
    const keys = Object.keys(patch);
    if (keys.some((key) => AUDIENCE_FIELDS.includes(key))) onAudience(audienceOf({ ...values, ...patch }));
    const cleared = keys.map((key) => errorKeyOf(key));
    setErrors((current) => {
      const next = { ...current };
      for (const key of cleared) if (key) delete next[key];
      return next;
    });
  }

  function setText(key: TextFieldName, value: string) {
    const patch: Partial<CampaignFormValues> = {};
    patch[key] = value;
    set(patch);
  }

  return { values, errors, setErrors, set, setText };
}

export function useAudiencePreview(data: CampaignResponse | undefined, values: CampaignFormValues) {
  const formAudience = audienceOf(values);
  const formKey = audienceKey(formAudience);
  const counted = useDebouncedValue(formAudience, formKey, AUDIENCE_SYNC_MS);
  const synced = data ? formKey === audienceKey(data.audience) : formKey === audienceKey(counted);
  const savedPreview = useQuery({
    ...previewCampaignAudienceOptions({ path: { id: data?.id ?? '' } }),
    enabled: data !== undefined && isEditable(data),
    placeholderData: keepPreviousData,
  });
  const newPreview = useQuery({
    ...previewAudienceOptions({ query: audienceQuery(values.clinicId, counted) }),
    enabled: data === undefined && values.clinicId !== '',
    placeholderData: keepPreviousData,
  });
  return { formKey, synced, preview: data ? savedPreview : newPreview };
}

export function useCampaignSave({ data, form, admin, base }: SaveDeps): CampaignSave {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const create = useMutation(createCampaignMutation());
  const update = useMutation(updateCampaignMutation());
  const leaving = useRef(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [notice, setNotice] = useState(() => noticeOf(location.state));
  const { values, setErrors } = form;

  function fail(fallback: string) {
    return (error: unknown) => {
      const fields = fieldErrorsFrom(fieldErrorsOf(error));
      if (Object.keys(fields).length > 0) setErrors((current) => ({ ...current, ...fields }));
      else setPageError(campaignErrorMessage(error, fallback));
    };
  }

  function leave(to: string, options?: LeaveOptions) {
    leaving.current = true;
    void navigate(to, options);
  }

  function created(campaign: CampaignResponse) {
    markScenarioStep('admin.campaign.drafted');
    queryClient.setQueryData(getCampaignQueryKey({ path: { id: campaign.id } }), campaign);
    leave(`${base}/${toShortId(campaign.id)}/edit`, { replace: true, state: { notice: 'Draft saved' } });
  }

  function save(then?: (current: CampaignResponse) => void) {
    setPageError(null);
    const found = validate(values, admin && data === undefined);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const onError = fail('Saving failed. Try again.');
    if (!data) {
      create.mutate({ body: createInput(values, admin) }, { onSuccess: created, onError });
      return;
    }
    if (!changed(values, valuesOf(data))) {
      then?.(data);
      return;
    }
    const onSuccess = (updated: CampaignResponse) => {
      setNotice('Saved');
      then?.(updated);
    };
    update.mutate({ path: { id: data.id }, body: updateInput(values) }, { onSuccess, onError });
  }

  return {
    save,
    fail,
    leave,
    leaving,
    pageError,
    clearPageError: () => setPageError(null),
    notice,
    setNotice,
    pending: create.isPending || update.isPending,
    updating: update.isPending,
  };
}

export function useSchedule(data: CampaignResponse | undefined, form: CampaignForm) {
  const [mode, setMode] = useState<SendMode>(data?.scheduledAt ? 'later' : 'now');
  const [when, setWhen] = useState(() =>
    data?.scheduledAt ? localInput(new Date(data.scheduledAt)) : defaultScheduleInput(new Date()),
  );

  function changeWhen(next: string) {
    setWhen(next);
    form.setErrors(({ scheduledAt: _cleared, ...rest }) => rest);
  }

  return { mode, setMode, when, changeWhen, later: mode === 'later' };
}

export function useCampaignSend({ data, form, saving, base }: SendDeps) {
  const admin = useAuth().user?.role === 'admin';
  const sendCampaign = useMutation({
    ...sendCampaignMutation(),
    onSuccess: () => {
      if (admin) markScenarioStep('admin.campaign.drafted', 'admin.campaign.sent');
    },
  });
  const cancel = useMutation(cancelCampaignMutation());
  const test = useMutation({ ...sendCampaignTestMutation(), meta: NO_REFRESH });
  const schedule = useSchedule(data, form);
  const [confirmSend, setConfirmSend] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  function requestSend() {
    const found = validate(form.values, false);
    const whenProblem = schedule.later ? scheduleError(schedule.when, new Date()) : null;
    if (whenProblem) found.scheduledAt = whenProblem;
    form.setErrors(found);
    if (Object.keys(found).length === 0) setConfirmSend(true);
  }

  function send() {
    setConfirmSend(false);
    const scheduledAt = schedule.later ? new Date(schedule.when).toISOString() : null;
    saving.save((current) =>
      sendCampaign.mutate(
        { path: { id: current.id }, body: { scheduledAt } },
        {
          onSuccess: (result) => {
            saving.leave(`${base}/${toShortId(result.id)}`);
          },
          onError: saving.fail('Sending failed. Try again.'),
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
        onSuccess: () => saving.leave(`${base}/${toShortId(data.id)}`),
        onError: saving.fail('The campaign could not be cancelled. Try again.'),
      },
    );
  }

  function sendTest() {
    saving.save((current) =>
      test.mutate(
        { path: { id: current.id } },
        {
          onSuccess: (result) => saving.setNotice(testNotice(result)),
          onError: saving.fail('The test could not be sent. Try again.'),
        },
      ),
    );
  }

  return {
    schedule,
    confirmSend,
    setConfirmSend,
    confirmCancel,
    setConfirmCancel,
    requestSend,
    send,
    cancelCampaign,
    sendTest,
    testing: test.isPending,
    pending: sendCampaign.isPending || cancel.isPending || test.isPending,
  };
}

export function useAiDraft({ form, formKey }: DraftDeps) {
  const draft = useMutation({ ...draftCampaignMutation(), meta: NO_REFRESH });
  const [goal, setGoal] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { values } = form;

  function writeDraft() {
    setConfirming(false);
    if (!values.clinicId) {
      form.setErrors((current) => ({ ...current, clinicId: 'Choose a clinic.' }));
      return;
    }
    draft.mutate(
      { body: { clinicId: values.clinicId, goal: goal.trim() } },
      {
        onSuccess: (result) =>
          form.set({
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

  function requestDraft() {
    if (!goal.trim()) return;
    if (values.subject.trim() || values.body.trim() || formKey !== EVERYONE_KEY) setConfirming(true);
    else writeDraft();
  }

  return {
    goal,
    setGoal,
    requestDraft,
    writeDraft,
    confirming,
    closeConfirm: () => setConfirming(false),
    drafting: draft.isPending,
    error: draft.isError ? errorMessage(draft.error, 'The draft could not be written. Try again.') : null,
  };
}

export function useCampaignEditor(data: CampaignResponse | undefined) {
  const { user } = useAuth();
  const admin = user?.role === 'admin';
  const base = campaignsBase(user);
  const [params] = useSearchParams();
  const clinics = useQuery({ ...listAllClinicsOptions(), enabled: admin });
  const demoClinic = useDemoClinic();
  const ownClinic = useQuery({
    ...getClinicOptions({ path: { slug: user?.clinicSlug ?? '' } }),
    enabled: !admin && Boolean(user?.clinicSlug),
  });
  const sync = useAudienceSync(data);
  const form = useCampaignValues(
    data,
    initialClinicOf(
      admin,
      params.get('clinic') ?? (demoClinic ? toShortId(demoClinic) : null),
      user?.clinicId,
    ),
    sync.schedule,
  );
  const audience = useAudiencePreview(data, form.values);
  const saving = useCampaignSave({ data, form, admin, base });
  const sending = useCampaignSend({ data, form, saving, base });
  const draft = useAiDraft({ form, formKey: audience.formKey });
  const dirty = changed(form.values, data ? valuesOf(data) : emptyValues(form.values.clinicId));
  const blocker = useLeaveGuard(dirty, saving.leaving);
  const clinicName = clinicNameOf({
    admin,
    clinics: clinics.data,
    clinicId: form.values.clinicId,
    campaignClinic: data?.clinicName,
    ownClinic: ownClinic.data?.name,
  });

  return {
    data,
    isNew: data === undefined,
    admin,
    base,
    clinics: (clinics.data ?? []).filter((clinic) => shownClinic(demoClinic)(clinic) && clinic.isActive),
    clinicName,
    form,
    audienceError: sync.error,
    audience,
    saving,
    sending,
    draft,
    dirty,
    blocker,
    busy: saving.pending || sending.pending,
  };
}
