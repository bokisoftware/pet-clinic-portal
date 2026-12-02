import './CampaignEditor.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { Navigate, useNavigate } from 'react-router';
import { FormSheet } from '../../../../../components/ui/FormSheet';
import { PageHeader } from '../../../../../components/ui/PageHeader';
import { isEditable } from '../../../../../utils/campaigns';
import { toShortId } from '../../../../../utils/ids';
import { usePhone } from '../../../../../hooks/usePhone';
import { CampaignDialogs } from './CampaignDialogs';
import { CampaignMain } from './CampaignMain';
import { CampaignSide } from './CampaignSide';
import { useCampaignEditor } from './CampaignEditor.hooks';
import { saveLabelOf, titleOf } from './CampaignEditor.helpers';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { AdminClinic, CampaignResponse, PreviewAudienceData } from '../../../../../api/generated';
import type { CampaignFormValues, FieldErrors } from '../CampaignEditorPage';
import { audienceKey } from '../CampaignEditorPage.helpers';

export const AUDIENCE_SYNC_MS = 500;

export const EVERYONE_KEY = audienceKey({});

export const AUDIENCE_FIELDS = [
  'species',
  'vaccinationDue',
  'noVisitForMonths',
  'upcomingAppointment',
  'ownerUserIds',
];

export type Props = { campaign?: CampaignResponse | undefined };

export type TextFieldName = 'name' | 'subject' | 'ctaLabel' | 'ctaUrl';

export type PreviewAudienceQuery = NonNullable<PreviewAudienceData['query']>;

export type ClinicNameSource = {
  admin: boolean;
  clinics: AdminClinic[] | undefined;
  clinicId: string;
  campaignClinic: string | null | undefined;
  ownClinic: string | undefined;
};

export type LeaveOptions = { replace: boolean; state: { notice: string } };

export type CampaignForm = {
  values: CampaignFormValues;
  errors: FieldErrors;
  setErrors: Dispatch<SetStateAction<FieldErrors>>;
  set: (patch: Partial<CampaignFormValues>) => void;
  setText: (key: TextFieldName, value: string) => void;
};

export type CampaignSave = {
  save: (then?: (current: CampaignResponse) => void) => void;
  fail: (fallback: string) => (error: unknown) => void;
  leave: (to: string, options?: LeaveOptions) => void;
  leaving: RefObject<boolean>;
  pageError: string | null;
  clearPageError: () => void;
  notice: string | null;
  setNotice: (notice: string | null) => void;
  pending: boolean;
  updating: boolean;
};

export type SaveDeps = {
  data: CampaignResponse | undefined;
  form: CampaignForm;
  admin: boolean;
  base: string;
};

export type SendDeps = {
  data: CampaignResponse | undefined;
  form: CampaignForm;
  saving: CampaignSave;
  base: string;
};

export type DraftDeps = { form: CampaignForm; formKey: string };

export type CampaignEditorState = ReturnType<typeof useCampaignEditor>;

export type EditorPartProps = { editor: CampaignEditorState; flat: boolean };

export function CampaignEditor({ campaign }: Props) {
  const editor = useCampaignEditor(campaign);
  const phone = usePhone();
  const navigate = useNavigate();
  const { isNew, base, busy, saving } = editor;

  if (campaign && !isEditable(campaign)) return <Navigate to={`${base}/${toShortId(campaign.id)}`} replace />;

  const saveLabel = saveLabelOf(isNew, saving.updating);
  const content = (
    <Stack className="layout">
      <CampaignMain editor={editor} flat={phone} />
      <CampaignSide editor={editor} flat={phone} />
    </Stack>
  );

  if (phone) {
    return (
      <Stack className="campaign-editor" data-testid="campaign-editor-page">
        <FormSheet
          open
          title={isNew ? 'New campaign' : 'Campaign'}
          onClose={() => void navigate(base)}
          onSubmit={(event) => {
            event.preventDefault();
            saving.save();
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
        <CampaignDialogs editor={editor} />
      </Stack>
    );
  }

  return (
    <Stack component="section" className="campaign-editor" data-testid="campaign-editor-page">
      <PageHeader
        back={{ to: base, label: 'Campaigns', testId: 'back-to-campaigns' }}
        title={titleOf(editor.form.values, campaign)}
        actions={
          <Button
            variant={isNew ? 'contained' : 'text'}
            onClick={() => saving.save()}
            disabled={busy || (!isNew && !editor.dirty)}
            data-testid="save-campaign-button"
          >
            {saveLabel}
          </Button>
        }
      />
      {content}
      <CampaignDialogs editor={editor} />
    </Stack>
  );
}
