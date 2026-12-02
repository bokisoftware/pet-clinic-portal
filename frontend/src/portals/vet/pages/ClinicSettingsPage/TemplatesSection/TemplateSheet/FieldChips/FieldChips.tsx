import './FieldChips.css';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import { FIELDS } from '../TemplateSheet';

export type Props = { onInsert: (code: string) => void };

export function FieldChips({ onInsert }: Props) {
  return (
    <Stack direction="row" className="field-chips" aria-label="Insert a field into the opening text">
      {FIELDS.map((item) => (
        <Chip
          key={item.code}
          size="small"
          variant="outlined"
          label={item.label}
          onClick={() => onInsert(item.code)}
          data-testid="template-field-chip"
        />
      ))}
    </Stack>
  );
}
