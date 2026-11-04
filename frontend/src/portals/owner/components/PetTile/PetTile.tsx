import './PetTile.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Link, useParams } from 'react-router';
import type { Pet } from '../../../../api/generated/portal';
import { PetAvatar } from '../../../../components/PetAvatar';
import { toShortId } from '../../../../lib/ids';
import { describeAge } from '../../../../lib/pets';
import { speciesLabel } from '../../../../lib/pets';

type Props = { pet: Pet };

export function PetTile({ pet }: Props) {
  const { clinicSlug = '' } = useParams();
  const line = [pet.breed ?? speciesLabel(pet.species), describeAge(pet.birthDate)]
    .filter(Boolean)
    .join(' · ');
  return (
    <Card className="pet-tile" data-testid="home-pet-item">
      <CardActionArea
        className="action"
        component={Link}
        to={`/portal/${clinicSlug}/pets/${toShortId(pet.id)}`}
      >
        <PetAvatar pet={pet} size="md" className="avatar" />
        <Stack className="text">
          <Typography variant="subtitle1" noWrap>
            {pet.name}
          </Typography>
          <Typography variant="body2" className="line">
            {line}
          </Typography>
        </Stack>
        <ChevronRightIcon className="chevron" />
      </CardActionArea>
    </Card>
  );
}
