import './PetBadges.css';
import Typography from '@mui/material/Typography';
import { StatusDot } from '../../ui/StatusDot';
import { speciesLabel } from '../../../lib/pets';
import { allergiesOf } from '../../../lib/records';
import type { Props } from './PetBadges.types';

export function PetBadges({ pet, records, archivedTestId, showSpecies = true }: Props) {
  return (
    <div className="pet-badges">
      {showSpecies && (
        <Typography variant="body2" component="span" className="species">
          {speciesLabel(pet.species)}
        </Typography>
      )}
      {pet.archivedAt && <StatusDot label="Archived" tone="neutral" testId={archivedTestId} />}
      {allergiesOf(records ?? []).map((allergy) => (
        <StatusDot
          key={allergy.substance}
          label={`Allergic to ${allergy.substance}`}
          tone="error"
          testId="allergy-alert"
        />
      ))}
    </div>
  );
}
