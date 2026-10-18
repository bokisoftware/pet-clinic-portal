import './PetCard.css'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import { Link, useParams } from 'react-router'
import type { Pet } from '../../../../../api/types'
import { toShortId } from '../../../../../lib/ids'
import { PetAvatar } from '../../../../../components/PetAvatar'

type Props = { pet: Pet }

export function PetCard({ pet }: Props) {
  const { clinicSlug = '' } = useParams()
  return (
    <Card className="pet-card" data-testid="pet-item">
      <CardActionArea
        className="action"
        component={Link}
        to={`/portal/${clinicSlug}/pets/${toShortId(pet.id)}`}
        data-testid="pet-link"
      >
        <PetAvatar pet={pet} size="md" />
        <div className="text">
          <Typography className="name" variant="h6" component="h3">
            {pet.name}
          </Typography>
          <div className="meta">
            <Chip className="species" label={pet.species} size="small" />
            {pet.breed && (
              <Typography className="breed" variant="body2">
                {pet.breed}
              </Typography>
            )}
          </div>
        </div>
      </CardActionArea>
    </Card>
  )
}
