import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { AdminClinic, CampaignResponse, PreviewAudienceData } from '../../../../../api/generated';
import type { CampaignFormValues, FieldErrors } from '../CampaignEditorPage.types';
import type { useCampaignEditor } from './CampaignEditor.hooks';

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
