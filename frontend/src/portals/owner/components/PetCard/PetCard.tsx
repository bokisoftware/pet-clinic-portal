import './PetCard.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link, useParams } from 'react-router';
import { PetAvatar } from '../../../../components/pets/PetAvatar';
import { ownerPath } from '../../../../app/paths';
import type { Pet } from '../../../../api/generated';

export type Props = { pet: Pet };

export function PetCard({ pet }: Props) {
  const { clinicSlug = '' } = useParams();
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
        </Stack>
      </CardActionArea>
    </Card>
  );
}
