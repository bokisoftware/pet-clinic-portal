import './PdfButton.css';
import { useCallback, useState } from 'react';
import Button from '@mui/material/Button';
import PdfIcon from '@mui/icons-material/PictureAsPdfOutlined';
import { FileViewerDialog } from '../FileViewerDialog';

type Props = {
  label: string;
  title: string;
  filename: string;
  load: () => Promise<Blob>;
  testId: string;
  variant?: 'outlined' | 'text' | undefined;
};

export function PdfButton({ label, title, filename, load, testId, variant = 'outlined' }: Props) {
  const [open, setOpen] = useState(false);
  const loadUrl = useCallback(async () => URL.createObjectURL(await load()), [load]);
  return (
    <>
      <Button
        className="pdf-button"
        variant={variant}
        startIcon={<PdfIcon />}
        onClick={() => setOpen(true)}
        data-testid={testId}
      >
        {label}
      </Button>
      <FileViewerDialog
        open={open}
        title={title}
        kind="pdf"
        load={loadUrl}
        filename={filename}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
