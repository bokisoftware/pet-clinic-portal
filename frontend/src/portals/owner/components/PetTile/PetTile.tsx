import './PetTile.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { Link, useParams } from 'react-router';
import { PetAvatar } from '../../../../components/pets/PetAvatar';
import { describeAge, speciesLabel } from '../../../../lib/pets';
import type { Props } from './PetTile.types';
import { ownerPath } from '../../../../app/paths';

import { DotList } from '../../../../components/ui/DotList/DotList';
export function PetTile({ pet }: Props) {
  const { clinicSlug = '' } = useParams();
  const parts = [pet.breed ?? speciesLabel(pet.species), describeAge(pet.birthDate)].filter(Boolean);
  return (
    <Card className="pet-tile" data-testid="home-pet-item">
      <CardActionArea className="action" component={Link} to={ownerPath.pet(clinicSlug, pet.id)}>
        <PetAvatar pet={pet} size="md" className="avatar" />
        <Stack className="text">
          <Typography variant="subtitle1" noWrap>
            {pet.name}
          </Typography>
          <Typography variant="body2" className="line">
            <DotList items={parts} />
          </Typography>
        </Stack>
        <ChevronRightIcon className="chevron" />
      </CardActionArea>
    </Card>
  );
}
