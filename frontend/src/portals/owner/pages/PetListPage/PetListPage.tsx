import './PetListPage.css'
import Typography from '@mui/material/Typography'

export function PetListPage() {
  return (
    <section className="pet-list-page" data-testid="pet-list-page">
      <Typography variant="h4" component="h2">
        Your pets
      </Typography>
    </section>
  )
}
