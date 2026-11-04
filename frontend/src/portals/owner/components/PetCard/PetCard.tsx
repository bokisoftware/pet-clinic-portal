import './PetCard.css';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link, useParams } from 'react-router';
import type { Pet } from '../../../../api/generated/portal';
import { PetAvatar } from '../../../../components/PetAvatar';
import { toShortId } from '../../../../lib/ids';
import { describeAge, sexLabel } from '../../../../lib/pets';
import { speciesLabel } from '../../../../lib/pets';

type Props = { pet: Pet };

export function PetCard({ pet }: Props) {
  const { clinicSlug = '' } = useParams();
  const kind = [speciesLabel(pet.species), pet.breed].filter(Boolean).join(' · ');
  const facts = [sexLabel(pet.sex), describeAge(pet.birthDate)].filter(Boolean).join(' · ');
  return (
    <Card className="pet-card" data-testid="pet-item">
      <CardActionArea
        className="action"
        component={Link}
        to={`/portal/${clinicSlug}/pets/${toShortId(pet.id)}`}
        data-testid="pet-link"
      >
        <PetAvatar pet={pet} size="cover" className="photo" />
        <Stack className="body">
          <Typography className="name" variant="h6" component="h2" noWrap>
            {pet.name}
          </Typography>
          <Typography className="line kind" variant="body2">
            {kind}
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
