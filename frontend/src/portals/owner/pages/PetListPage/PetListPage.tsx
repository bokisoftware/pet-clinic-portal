import './PetListPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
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
        <Typography variant="h4" component="h2">
          Your pets
        </Typography>
        <Button variant="contained" onClick={() => setAdding(true)} data-testid="add-pet-button">
          Add pet
        </Button>
      </div>

      {pets.isPending && <LoadingState label="Loading pets" />}
      {pets.isError && (
        <ErrorState message="Your pets could not be loaded." onRetry={() => void pets.refetch()} />
      )}
      {pets.isSuccess && pets.data.length === 0 && (
        <Typography className="empty" variant="body1" data-testid="pet-list-empty">
          No pets yet. Add your first one.
        </Typography>
      )}
      {pets.isSuccess && pets.data.length > 0 && (
        <div className="grid">
          {pets.data.map((pet) => (
            <PetCard key={pet.id} pet={pet} />
          ))}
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
