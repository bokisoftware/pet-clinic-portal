import './PetBadges.css';
import Typography from '@mui/material/Typography';
import { StatusDot } from '../../ui/StatusDot';
import { speciesLabel } from '../../../utils/pets';
import { allergiesOf } from '../../../utils/records';
import type { Pet, PetRecord } from '../../../api/generated';

export type Props = {
  pet: Pet;
  records: PetRecord[] | undefined;
  archivedTestId: string;
  showSpecies?: boolean;
};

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
