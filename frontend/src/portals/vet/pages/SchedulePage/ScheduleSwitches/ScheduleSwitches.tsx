import './ScheduleSwitches.css';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import AddIcon from '@mui/icons-material/Add';
import type { Scope, View } from '../SchedulePage';
import type { ScheduleChange } from '../SchedulePage';

export type Props = {
  scope: Scope;
  view: View;
  onNew: () => void;
  onChange: (changes: ScheduleChange) => void;
};

export function ScheduleSwitches({ scope, view, onNew, onChange }: Props) {
  return (
    <Stack direction="row" className="schedule-switches">
      <Button
        variant="contained"
        startIcon={<AddIcon />}
        onClick={onNew}
        data-testid="new-appointment-button"
      >
        New appointment
      </Button>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={scope}
        onChange={(_, value: Scope | null) => value && onChange({ scope: value === 'mine' ? null : value })}
        aria-label="Whose appointments"
      >
        <ToggleButton value="mine" data-testid="scope-mine-button">
          Mine
        </ToggleButton>
        <ToggleButton value="clinic" data-testid="scope-clinic-button">
          Clinic
        </ToggleButton>
      </ToggleButtonGroup>
      <ToggleButtonGroup
        exclusive
        size="small"
        value={view}
        onChange={(_, value: View | null) => value && onChange({ view: value })}
        aria-label="Calendar view"
      >
        <ToggleButton value="day" data-testid="view-day-button">
          Day
        </ToggleButton>
        <ToggleButton value="week" data-testid="view-week-button">
          Week
        </ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  );
}
