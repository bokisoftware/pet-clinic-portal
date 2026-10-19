import './PetCard.css'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import { Link, useParams } from 'react-router'
import type { Pet } from '../../../../../api/types'
import { toShortId } from '../../../../../lib/ids'
import { describeAge, sexLabel } from '../../../../../lib/pets'
import { PetAvatar } from '../../../../../components/PetAvatar'

type Props = { pet: Pet }

/** Photo-first tile: the picture carries the card, the text answers "who, what, how old". */
export function PetCard({ pet }: Props) {
  const { clinicSlug = '' } = useParams()
  const facts = [sexLabel(pet.sex), describeAge(pet.birthDate)].filter(Boolean).join(' · ')
  return (
    <Card className="pet-card" data-testid="pet-item">
      <CardActionArea
        className="action"
        component={Link}
        to={`/portal/${clinicSlug}/pets/${toShortId(pet.id)}`}
        data-testid="pet-link"
      >
        <PetAvatar pet={pet} size="cover" className="photo" />
        <div className="body">
          <div className="headline">
            <Typography className="name" variant="h6" component="h3">
              {pet.name}
            </Typography>
            <Chip className="species" label={pet.species} size="small" />
          </div>
          <Typography className="breed" variant="body2">
            {pet.breed ?? ' '}
          </Typography>
          {facts && (
            <Typography className="facts" variant="body2">
              {facts}
            </Typography>
          )}
        </div>
      </CardActionArea>
    </Card>
  )
}
