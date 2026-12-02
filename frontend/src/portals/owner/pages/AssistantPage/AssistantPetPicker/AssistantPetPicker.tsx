import './AssistantPetPicker.css';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { PetAvatar } from '../../../../../components/pets/PetAvatar';
import type { Pet } from '../../../../../api/generated';

const GENERAL = 'general';

export type Props = {
  pets: Pet[];
  chosenId: string | null;
  disabled: boolean;
  onPick: (petId: string | null) => void;
};

export function AssistantPetPicker({ pets, chosenId, disabled, onPick }: Props) {
  return (
    <ToggleButtonGroup
      className="assistant-pet-picker"
      exclusive
      size="small"
      value={chosenId ?? GENERAL}
      disabled={disabled}
      onChange={(_, value: string | null) => {
        if (value === null || value === (chosenId ?? GENERAL)) return;
        onPick(value === GENERAL ? null : value);
      }}
      aria-label="Pet"
      data-testid="assistant-pet-select"
    >
      <ToggleButton value={GENERAL} className="pet-option general" data-testid="assistant-general-option">
        General
      </ToggleButton>
      {pets.map((pet) => (
        <ToggleButton key={pet.id} value={pet.id} className="pet-option" data-testid="assistant-pet-option">
          <PetAvatar pet={pet} size="sm" />
          {pet.name}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
