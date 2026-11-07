import './AssistantPetPicker.css';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import { PetAvatar } from '../../../../../components/pets/PetAvatar';
import type { Props } from './AssistantPetPicker.types';

export function AssistantPetPicker({ pets, chosenId, disabled, onPick }: Props) {
  if (pets.length < 2) return null;
  return (
    <ToggleButtonGroup
      className="assistant-pet-picker"
      exclusive
      size="small"
      value={chosenId}
      disabled={disabled}
      onChange={(_, value: string | null) => value && value !== chosenId && onPick(value)}
      aria-label="Pet"
      data-testid="assistant-pet-select"
    >
      {pets.map((pet) => (
        <ToggleButton key={pet.id} value={pet.id} className="pet-option" data-testid="assistant-pet-option">
          <PetAvatar pet={pet} size="sm" />
          {pet.name}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}
