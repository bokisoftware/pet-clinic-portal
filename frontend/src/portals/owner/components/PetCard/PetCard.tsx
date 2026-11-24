import './PetCard.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link, useParams } from 'react-router';
import { PetAvatar } from '../../../../components/pets/PetAvatar';
import { describeAge, sexLabel, speciesLabel } from '../../../../lib/pets';
import type { Props } from './PetCard.types';
import { ownerPath } from '../../../../app/paths';

import { DotList } from '../../../../components/ui/DotList/DotList';
export function PetCard({ pet }: Props) {
  const { clinicSlug = '' } = useParams();
  const facts = [sexLabel(pet.sex), describeAge(pet.birthDate)].filter(Boolean).join(' · ');
  return (
    <Card className="pet-card" data-testid="pet-item">
      <CardActionArea
        className="action"
        component={Link}
        to={ownerPath.pet(clinicSlug, pet.id)}
        data-testid="pet-link"
      >
        <PetAvatar pet={pet} size="cover" className="photo" />
        <Stack className="body">
          <Typography className="name" variant="h6" component="h2" noWrap>
            {pet.name}
          </Typography>
          <Typography className="line kind" variant="body2">
            <DotList items={[speciesLabel(pet.species), pet.breed]} />
          </Typography>
          {facts && (
            <Typography className="line" variant="body2" noWrap>
              {facts}
            </Typography>
          )}
        </Stack>
      </CardActionArea>
    </Card>
  );
}
