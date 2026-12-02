import './AudienceFields.css';
import { useState } from 'react';
import Chip from '@mui/material/Chip';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { NO_VISIT_MONTHS, SPECIES, TRI_STATES } from '../CampaignEditorPage';
import { oneOf } from '../../../../../utils/oneOf';
import { OwnerPicker } from './OwnerPicker';
import type { TriState, AudienceValues } from '../CampaignEditorPage';

const VACCINATION: TriStateOption[] = [
  { value: 'any', label: 'Any' },
  { value: 'yes', label: 'Due or overdue' },
  { value: 'no', label: 'Up to date' },
];

const UPCOMING: TriStateOption[] = [
  { value: 'any', label: 'Any' },
  { value: 'yes', label: 'Booked' },
  { value: 'no', label: 'Not booked' },
];

export type Props = {
  values: AudienceValues;
  clinicId: string;
  onChange: (patch: Partial<AudienceValues>) => void;
  error?: string | undefined;
};

type TriStateOption = { value: TriState; label: string };

export function AudienceFields({ values, clinicId, onChange, error }: Props) {
  const [choosing, setChoosing] = useState(values.ownerUserIds.length > 0);
  const months =
    NO_VISIT_MONTHS.includes(values.noVisitForMonths) || values.noVisitForMonths === ''
      ? NO_VISIT_MONTHS
      : [...NO_VISIT_MONTHS, values.noVisitForMonths];

  function toggle(species: string) {
    onChange({
      species: values.species.includes(species)
        ? values.species.filter((value) => value !== species)
        : [...values.species, species],
    });
  }

  return (
    <Stack className="audience-fields">
      <ToggleButtonGroup
        exclusive
        size="small"
        className="mode"
        value={choosing ? 'chosen' : 'matching'}
        onChange={(_, mode: string | null) => {
          if (mode === null) return;
          setChoosing(mode === 'chosen');
          if (mode === 'matching') onChange({ ownerUserIds: [] });
        }}
        aria-label="Who gets it"
        data-testid="audience-mode"
      >
        <ToggleButton value="matching" data-testid="audience-mode-matching">
          Everyone who matches
        </ToggleButton>
        <ToggleButton value="chosen" data-testid="audience-mode-chosen">
          Pet owners I choose
        </ToggleButton>
      </ToggleButtonGroup>
      {choosing && (
        <OwnerPicker
          clinicId={clinicId}
          value={values.ownerUserIds}
          onChange={(ownerUserIds) => onChange({ ownerUserIds })}
        />
      )}
      {!choosing && (
        <>
          <Stack className="species">
            <Typography variant="body2" component="p" className="caption" id="audience-species-label">
              Pets
            </Typography>
            <Stack direction="row" className="chips" role="group" aria-labelledby="audience-species-label">
              {SPECIES.map((species) => {
                const on = values.species.includes(species.value);
                return (
                  <Chip
                    key={species.value}
                    label={species.label}
                    clickable
                    color={on ? 'primary' : 'default'}
                    variant={on ? 'filled' : 'outlined'}
                    aria-pressed={on}
                    onClick={() => toggle(species.value)}
                    data-testid={`audience-species-${species.value}`}
                  />
                );
              })}
            </Stack>
          </Stack>
          <Stack direction="row" className="selects">
            <TextField
              select
              label="Vaccination"
              value={values.vaccinationDue}
              onChange={(event) =>
                onChange({ vaccinationDue: oneOf(TRI_STATES, event.target.value) ?? 'any' })
              }
              slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'audience-vaccination' } }}
            >
              {VACCINATION.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </TextField>
            <TextField
              select
              label="No visit for"
              value={values.noVisitForMonths}
              onChange={(event) => onChange({ noVisitForMonths: event.target.value })}
              slotProps={{
                select: { native: true },
                inputLabel: { shrink: true },
                htmlInput: { 'data-testid': 'audience-no-visit' },
              }}
            >
              <option value="">Any time</option>
              {months.map((value) => (
                <option key={value} value={value}>
                  {value} months
                </option>
              ))}
            </TextField>
            <TextField
              select
              label="Upcoming appointment"
              value={values.upcomingAppointment}
              onChange={(event) =>
                onChange({ upcomingAppointment: oneOf(TRI_STATES, event.target.value) ?? 'any' })
              }
              slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'audience-upcoming' } }}
            >
              {UPCOMING.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </TextField>
          </Stack>
        </>
      )}
      {error && <FormHelperText error>{error}</FormHelperText>}
    </Stack>
  );
}
