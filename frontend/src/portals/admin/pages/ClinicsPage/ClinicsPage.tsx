import './ClinicsPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Table from '@mui/material/Table'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableBody from '@mui/material/TableBody'
import TableRow from '@mui/material/TableRow'
import TableCell from '@mui/material/TableCell'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import { Link as RouterLink } from 'react-router'
import { toShortId } from '../../../../lib/ids'
import { useAdminClinics, useCreateClinic } from '../../../../api/hooks/useAdmin'
import { ClinicFormDialog } from '../../../../components/ClinicFormDialog'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'

export function ClinicsPage() {
  const clinics = useAdminClinics()
  const create = useCreateClinic()
  const [creating, setCreating] = useState(false)

  return (
    <section className="clinics-page" data-testid="clinics-page">
      <div className="header">
        <Typography variant="h4" component="h2">
          Clinics
        </Typography>
        <Button variant="contained" onClick={() => setCreating(true)} data-testid="create-clinic-button">
          New clinic
        </Button>
      </div>
      {clinics.isPending && <LoadingState label="Loading clinics" />}
      {clinics.isError && (
        <ErrorState message="Clinics could not be loaded." onRetry={() => void clinics.refetch()} />
      )}
      {clinics.isSuccess && (
        <TableContainer className="table-scroll">
          <Table size="small" data-testid="clinics-table">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Slug</TableCell>
                <TableCell>Time zone</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {clinics.data.map((c) => (
                <TableRow key={c.id} hover data-testid="clinic-item" data-slug={c.slug}>
                  <TableCell>
                    <Link
                      component={RouterLink}
                      to={`/admin/clinics/${toShortId(c.id)}`}
                      data-testid="clinic-link"
                    >
                      {c.name}
                    </Link>
                  </TableCell>
                  <TableCell>{c.slug}</TableCell>
                  <TableCell>{c.timezone}</TableCell>
                  <TableCell>
                    <Chip
                      label={c.isActive ? 'active' : 'inactive'}
                      size="small"
                      color={c.isActive ? 'success' : 'default'}
                      data-testid="clinic-status"
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <ClinicFormDialog
        open={creating}
        onClose={() => setCreating(false)}
        onSubmit={async (body) => {
          await create.mutateAsync(body)
        }}
      />
    </section>
  )
}
