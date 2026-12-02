import './FilePicker.css';
import { useRef } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import UploadFileIcon from '@mui/icons-material/UploadFileOutlined';
import { ACCEPT } from '../RecordImportSheet';

export type Props = {
  file: File | null;
  busy: boolean;
  offerSample: boolean;
  onPick: (file: File | undefined) => void;
  onSample: () => void;
};

export function FilePicker({ file, busy, offerSample, onPick, onSample }: Props) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="file-picker">
      <input
        ref={input}
        className="file"
        type="file"
        accept={ACCEPT}
        onChange={(event) => onPick(event.target.files?.[0])}
        data-testid="import-file-input"
        aria-label="Document"
      />
      <Stack direction="row" className="picker">
        <Button
          variant="outlined"
          startIcon={<UploadFileIcon />}
          disabled={busy}
          onClick={() => input.current?.click()}
          data-testid="choose-import-file-button"
        >
          {file ? 'Choose another file' : 'Choose file'}
        </Button>
        {offerSample && !file && (
          <Button disabled={busy} onClick={onSample} data-testid="use-sample-letter-button">
            Use the sample referral letter
          </Button>
        )}
        {file && (
          <Typography variant="body2" className="file-name" noWrap data-testid="import-file-name">
            {file.name}
          </Typography>
        )}
      </Stack>
    </div>
  );
}
