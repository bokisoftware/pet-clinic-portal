import './AudienceFields.css';
import Chip from '@mui/material/Chip';
import FormHelperText from '@mui/material/FormHelperText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { NO_VISIT_MONTHS, SPECIES, type CampaignFormValues, type TriState } from '../campaignForm';

type AudienceValues = Pick<
  CampaignFormValues,
  'species' | 'vaccinationDue' | 'noVisitForMonths' | 'upcomingAppointment'
>;

type Props = {
  values: AudienceValues;
  onChange: (patch: Partial<AudienceValues>) => void;
  error?: string | undefined;
};

const VACCINATION: { value: TriState; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'yes', label: 'Due or overdue' },
  { value: 'no', label: 'Up to date' },
];

const UPCOMING: { value: TriState; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'yes', label: 'Booked' },
  { value: 'no', label: 'Not booked' },
];

export function AudienceFields({ values, onChange, error }: Props) {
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
          onChange={(event) => onChange({ vaccinationDue: event.target.value as TriState })}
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
          label="Upcoming visit"
          value={values.upcomingAppointment}
          onChange={(event) => onChange({ upcomingAppointment: event.target.value as TriState })}
          slotProps={{ select: { native: true }, htmlInput: { 'data-testid': 'audience-upcoming' } }}
        >
          {UPCOMING.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </TextField>
      </Stack>
      {error && <FormHelperText error>{error}</FormHelperText>}
    </Stack>
  );
}
