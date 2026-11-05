import './PdfButton.css';
import Button from '@mui/material/Button';
import PdfIcon from '@mui/icons-material/PictureAsPdfOutlined';
import { useQuery, type QueryKey } from '@tanstack/react-query';
import { MANUAL_REFRESH } from '../../../api/queryClient';
import { useSheet } from '../../../lib/useSheet';
import { FileViewerDialog } from '../FileViewerDialog';
import type { Props } from './PdfButton.types';

export function PdfButton<TError, TKey extends QueryKey>({
  label,
  title,
  filename,
  pdf,
  testId,
  variant = 'outlined',
}: Props<TError, TKey>) {
  const viewer = useSheet();
  const content = useQuery({ ...pdf, enabled: viewer.open, meta: MANUAL_REFRESH });
  return (
    <>
      <Button
        className="pdf-button"
        variant={variant}
        startIcon={<PdfIcon />}
        onClick={viewer.show}
        data-testid={testId}
      >
        {label}
      </Button>
      <FileViewerDialog
        key={viewer.key}
        open={viewer.open}
        title={title}
        kind="pdf"
        content={content}
        filename={filename}
        onClose={viewer.hide}
      />
    </>
  );
}
