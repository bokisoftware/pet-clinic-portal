import './ImportCandidates.css';
import Checkbox from '@mui/material/Checkbox';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { formatDate } from '../../../../../../utils/format';
import { RECORD_KIND_LABEL } from '../../../../../../utils/records';
import { describeData } from '../../../../lib/patientRecords';
import { skippedText } from '../RecordImportSheet.helpers';
import type { Extraction } from '../RecordImportSheet';

export type Props = {
  extraction: Extraction;
  selected: Set<number>;
  saved: Set<number>;
  disabled: boolean;
  onToggle: (index: number) => void;
};

export function ImportCandidates({ extraction, selected, saved, disabled, onToggle }: Props) {
  return (
    <div className="import-candidates">
      {extraction.candidates.length === 0 ? (
        <Typography variant="body2" className="muted" data-testid="import-no-records">
          No records found
        </Typography>
      ) : (
        <List disablePadding className="candidates" data-testid="import-candidates">
          {extraction.candidates.map((candidate, index) => (
            <ListItemButton
              key={`${candidate.kind}-${candidate.occurredAt}-${index}`}
              className="candidate"
              onClick={() => onToggle(index)}
              disabled={disabled || saved.has(index)}
              data-testid="import-candidate"
            >
              <ListItemIcon className="check">
                <Checkbox
                  edge="start"
                  checked={selected.has(index) || saved.has(index)}
                  tabIndex={-1}
                  disableRipple
                  slotProps={{ input: { 'aria-label': describeData(candidate.input) } }}
                />
              </ListItemIcon>
              <ListItemText
                primary={describeData(candidate.input)}
                secondary={`${RECORD_KIND_LABEL[candidate.kind]} · ${formatDate(candidate.occurredAt)}`}
              />
            </ListItemButton>
          ))}
        </List>
      )}
      {extraction.dropped > 0 && (
        <Typography variant="body2" className="muted" data-testid="import-dropped">
          {skippedText(extraction.dropped)}
        </Typography>
      )}
      {extraction.truncated && (
        <Typography variant="body2" className="muted" data-testid="import-truncated">
          Only the first part of the document was read
        </Typography>
      )}
    </div>
  );
}
