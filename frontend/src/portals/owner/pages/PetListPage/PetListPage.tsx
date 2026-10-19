import './PetListPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import ButtonBase from '@mui/material/ButtonBase'
import AddIcon from '@mui/icons-material/Add'
import { useCreatePet, usePets } from '../../../../api/hooks/usePets'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { PetFormDialog } from '../../../../components/PetFormDialog'
import { PetCard } from './PetCard'

export function PetListPage() {
  const pets = usePets()
  const createPet = useCreatePet()
  const [adding, setAdding] = useState(false)

  return (
    <section className="pet-list-page" data-testid="pet-list-page">
      <div className="header">
        <div>
          <Typography variant="h4" component="h2">
            Your pets
          </Typography>
          {pets.isSuccess && (
            <Typography className="count" variant="body2">
              {pets.data.length === 0
                ? 'Nothing here yet'
                : `${pets.data.length} ${pets.data.length === 1 ? 'pet' : 'pets'} registered with the clinic`}
            </Typography>
          )}
        </div>
        <Button variant="contained" onClick={() => setAdding(true)} data-testid="add-pet-button">
          Add pet
        </Button>
      </div>

      {pets.isPending && <LoadingState label="Loading pets" />}
      {pets.isError && (
        <ErrorState message="Your pets could not be loaded." onRetry={() => void pets.refetch()} />
      )}
      {pets.isSuccess && (
        <div className="grid">
          {pets.data.map((pet) => (
            <PetCard key={pet.id} pet={pet} />
          ))}
          <ButtonBase
            className="add-tile"
            focusRipple
            onClick={() => setAdding(true)}
            data-testid={pets.data.length === 0 ? 'pet-list-empty' : 'add-pet-tile'}
          >
            <span className="plus">
              <AddIcon />
            </span>
            <span className="label">
              {pets.data.length === 0 ? 'No pets yet. Add the first one' : 'Add another pet'}
            </span>
          </ButtonBase>
        </div>
      )}

      <PetFormDialog
        open={adding}
        onClose={() => setAdding(false)}
        onSubmit={async (values) => {
          await createPet.mutateAsync(values)
        }}
      />
    </section>
  )
}
