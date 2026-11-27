import './PetBadges.css';
import Chip from '@mui/material/Chip';
import { StatusDot } from '../../ui/StatusDot';
import { speciesLabel } from '../../../lib/pets';
import { allergiesOf } from '../../../lib/records';
import type { Props } from './PetBadges.types';

export function PetBadges({ pet, records, archivedTestId, showSpecies = true }: Props) {
  return (
    <div className="pet-badges">
      {showSpecies && <Chip label={speciesLabel(pet.species)} size="small" variant="outlined" />}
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
