import './PatientsPage.css'
import { useState } from 'react'
import Typography from '@mui/material/Typography'
import TextField from '@mui/material/TextField'
import Table from '@mui/material/Table'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableBody from '@mui/material/TableBody'
import TableRow from '@mui/material/TableRow'
import TableCell from '@mui/material/TableCell'
import Link from '@mui/material/Link'
import { Link as RouterLink } from 'react-router'
import { usePatients } from '../../../../api/hooks/usePatients'
import { ErrorState } from '../../../../components/ErrorState'
import { LoadingState } from '../../../../components/LoadingState'
import { toShortId } from '../../../../lib/ids'
import { PetAvatar } from '../../../../components/PetAvatar'

export function PatientsPage() {
  const patients = usePatients()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  const rows = (patients.data ?? []).filter(
    (r) =>
      !q ||
      r.pet.name.toLowerCase().includes(q) ||
      r.owner.displayName.toLowerCase().includes(q) ||
      (r.pet.microchip ?? '').includes(q),
  )

  return (
    <section className="patients-page" data-testid="patients-page">
      <div className="header">
        <Typography variant="h4" component="h2">
          Patients
        </Typography>
        <TextField
          size="small"
          label="Search pet, owner or microchip"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          slotProps={{ htmlInput: { 'data-testid': 'patient-search-input' } }}
        />
      </div>
      {patients.isPending && <LoadingState label="Loading patients" />}
      {patients.isError && (
        <ErrorState message="Patients could not be loaded." onRetry={() => void patients.refetch()} />
      )}
      {patients.isSuccess && (
        <TableContainer className="table-scroll">
          <Table className="table" size="small" data-testid="patients-table">
            <TableHead>
              <TableRow>
                <TableCell>Pet</TableCell>
                <TableCell>Species</TableCell>
                <TableCell>Owner</TableCell>
                <TableCell>Contact</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.pet.id} hover data-testid="patient-item">
                  <TableCell>
                    <div className="pet-cell">
                      <PetAvatar pet={r.pet} size="sm" />
                      <Link
                        component={RouterLink}
                        to={`/clinic/patients/${toShortId(r.pet.id)}`}
                        data-testid="patient-link"
                      >
                        {r.pet.name}
                      </Link>
                    </div>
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
