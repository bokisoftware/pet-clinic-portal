import './PatientsTable.css'
import { useState } from 'react'
import Table from '@mui/material/Table'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableBody from '@mui/material/TableBody'
import TableRow from '@mui/material/TableRow'
import TableCell from '@mui/material/TableCell'
import Typography from '@mui/material/Typography'
import FormControlLabel from '@mui/material/FormControlLabel'
import Switch from '@mui/material/Switch'
import Chip from '@mui/material/Chip'
import { usePatients } from '../../../../../api/hooks/usePatients'
import { ErrorState } from '../../../../../components/ErrorState'
import { LoadingState } from '../../../../../components/LoadingState'

type Props = { clinicId: string }

export function PatientsTable({ clinicId }: Props) {
  const [includeArchived, setIncludeArchived] = useState(false)
  const patients = usePatients(clinicId, includeArchived)

  return (
    <section className="patients-table" data-testid="patients-table">
      <div className="header">
        <Typography variant="h5" component="h3">
          Patients
        </Typography>
        <FormControlLabel
          label="Include archived"
          control={
            <Switch
              checked={includeArchived}
              onChange={(e) => setIncludeArchived(e.target.checked)}
              data-testid="include-archived-switch"
            />
          }
        />
      </div>
      {patients.isPending && <LoadingState label="Loading patients" />}
      {patients.isError && (
        <ErrorState message="Patients could not be loaded." onRetry={() => void patients.refetch()} />
      )}
      {patients.isSuccess && (
        <TableContainer className="table-scroll">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Pet</TableCell>
                <TableCell>Species</TableCell>
                <TableCell>Owner</TableCell>
                <TableCell>Contact</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {patients.data.map((r) => (
                <TableRow key={r.pet.id} hover data-testid="patient-item">
                  <TableCell>
                    {r.pet.name} {r.pet.archivedAt && <Chip label="archived" size="small" />}
                  </TableCell>
                  <TableCell>{r.pet.species}</TableCell>
                  <TableCell>{r.owner.displayName}</TableCell>
                  <TableCell className="contact">
                    {r.owner.email} · {r.owner.phone}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </section>
  )
}
