import './PetPicker.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/CheckCircle';
import clsx from 'clsx';
import { PetAvatar } from '../../../../../components/pets/PetAvatar';
import type { Pet } from '../../../../../api/generated';

export type Props = { pets: Pet[]; value: string; onChange: (petId: string) => void };

export function PetPicker({ pets, value, onChange }: Props) {
  return (
    <Stack className="pet-picker" role="radiogroup" aria-label="Pet" data-testid="pet-picker">
      {pets.map((pet) => (
        <Card key={pet.id} className={clsx('option', pet.id === value && 'selected')}>
          <CardActionArea
            className="action"
            role="radio"
            aria-checked={pet.id === value}
            onClick={() => onChange(pet.id)}
            data-testid="pet-option"
            data-pet-id={pet.id}
          >
            <PetAvatar pet={pet} size="md" />
            <Stack className="text">
              <Typography variant="subtitle1" noWrap>
                {pet.name}
              </Typography>
            </Stack>
            {pet.id === value && <CheckIcon className="check" />}
          </CardActionArea>
        </Card>
      ))}
    </Stack>
  );
}
