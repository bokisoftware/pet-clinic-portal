import './TemplatesSection.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import EditIcon from '@mui/icons-material/EditOutlined';
import type { TemplateResponse } from '../../../../../api/generated';
import { ConfirmDialog } from '../../../../../components/ui/ConfirmDialog';
import { EmptyState } from '../../../../../components/ui/EmptyState';
import { ErrorState } from '../../../../../components/ui/ErrorState';
import { LoadingState } from '../../../../../components/ui/LoadingState';
import { PdfButton } from '../../../../../components/files/PdfButton';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { StatusDot } from '../../../../../components/ui/StatusDot';
import { TemplateSheet } from './TemplateSheet';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  deleteTemplateMutation,
  listTemplatesOptions,
  previewTemplatePdfOptions,
} from '../../../../../api/generated/@tanstack/react-query.gen';
import type { Props } from './TemplatesSection.types';
import { KIND_LABEL } from './TemplatesSection.constants';
import { useSheetFor } from '../../../../../lib/useSheet';

export function TemplatesSection({ clinicId, canEdit }: Props) {
  const templates = useQuery(listTemplatesOptions({ path: { clinic_id: clinicId } }));
  const remove = useMutation(deleteTemplateMutation());
  const editing = useSheetFor<TemplateResponse | 'new'>();
  const [deleting, setDeleting] = useState<TemplateResponse | null>(null);

  function closeDelete() {
    setDeleting(null);
    remove.reset();
  }

  return (
    <SettingsSection
      id="templates"
      title="PDF templates"
      className="templates-section"
      actions={
        canEdit && (
          <Button
            startIcon={<AddIcon />}
            onClick={() => editing.show('new')}
            data-testid="new-template-button"
          >
            New template
          </Button>
        )
      }
    >
      {templates.isPending && <LoadingState label="Loading templates" />}
      {templates.isError && (
        <ErrorState message="Templates could not be loaded." onRetry={() => void templates.refetch()} />
      )}
      {templates.isSuccess && templates.data.length === 0 && (
        <EmptyState message="The built-in layouts are used" testId="templates-empty" />
      )}
      {templates.isSuccess && templates.data.length > 0 && (
        <List disablePadding className="list">
          {templates.data.map((template) => (
            <ListItem key={template.id} disableGutters className="row" data-testid="template-item">
              <Stack className="text">
                <Typography variant="body2" className="name">
                  {template.name}
                </Typography>
                <Stack direction="row" className="meta">
                  <Typography variant="caption" className="muted">
                    {KIND_LABEL[template.kind]}
                  </Typography>
                  {template.isDefault && <StatusDot label="Default" tone="success" />}
                </Stack>
              </Stack>
              <Stack direction="row" className="actions">
                <PdfButton
                  variant="text"
                  label="Preview"
                  title={`Preview: ${template.name}`}
                  filename={`${template.name}.pdf`}
                  pdf={previewTemplatePdfOptions({ path: { template_id: template.id } })}
                  testId="template-preview-button"
                />
                {canEdit && (
                  <>
                    <Tooltip title="Edit">
                      <IconButton
                        aria-label={`Edit ${template.name}`}
                        onClick={() => editing.show(template)}
                        data-testid="edit-template-button"
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton
                        aria-label={`Delete ${template.name}`}
                        onClick={() => setDeleting(template)}
                        data-testid="delete-template-button"
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </>
                )}
              </Stack>
            </ListItem>
          ))}
        </List>
      )}
      <TemplateSheet
        key={editing.key}
        open={editing.open}
        clinicId={clinicId}
        template={editing.value === 'new' ? null : editing.value}
        onClose={editing.hide}
      />
      <ConfirmDialog
        open={deleting !== null}
        title={`Delete ${deleting?.name ?? ''}?`}
        confirmLabel="Delete"
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => {
          if (deleting) remove.mutate({ path: { template_id: deleting.id } }, { onSuccess: closeDelete });
        }}
        onClose={closeDelete}
      />
    </SettingsSection>
  );
}
