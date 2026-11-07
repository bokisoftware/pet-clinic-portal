import './CampaignEditor.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import { Navigate, useNavigate } from 'react-router';
import { FormSheet } from '../../../../../components/ui/FormSheet';
import { PageHeader } from '../../../../../components/ui/PageHeader';
import { isEditable } from '../../../../../lib/campaigns';
import { toShortId } from '../../../../../lib/ids';
import { usePhone } from '../../../../../lib/usePhone';
import { CampaignDialogs } from './CampaignDialogs';
import { CampaignMain } from './CampaignMain';
import { CampaignSide } from './CampaignSide';
import { useCampaignEditor } from './CampaignEditor.hooks';
import { saveLabelOf, titleOf } from './CampaignEditor.helpers';
import type { Props } from './CampaignEditor.types';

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
