import './StaffTable.css'
import { useState } from 'react'
import Table from '@mui/material/Table'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableBody from '@mui/material/TableBody'
import TableRow from '@mui/material/TableRow'
import TableCell from '@mui/material/TableCell'
import Button from '@mui/material/Button'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import { useCreateStaff, useDeactivateStaff, useUpdateStaff } from '../../../../../api/hooks/useAdmin'
import { useClinicStaff } from '../../../../../api/hooks/useClinics'
import type { Clinic, StaffMember } from '../../../../../api/types'
import { ConfirmDialog } from '../../../../../components/ConfirmDialog'
import { ErrorState } from '../../../../../components/ErrorState'
import { LoadingState } from '../../../../../components/LoadingState'
import { StaffFormDialog } from '../../../../../components/StaffFormDialog'

type Props = { clinic: Clinic }

export function StaffTable({ clinic }: Props) {
  const staff = useClinicStaff(clinic.slug)
  const create = useCreateStaff()
  const update = useUpdateStaff()
  const deactivate = useDeactivateStaff()
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<StaffMember | null>(null)
  const [removing, setRemoving] = useState<StaffMember | null>(null)

  return (
    <section className="staff-table" data-testid="staff-table">
      <div className="header">
        <Typography variant="h5" component="h3">
          Staff
        </Typography>
        <Button
          variant="contained"
          size="small"
          disabled={!clinic.isActive}
          onClick={() => setCreating(true)}
          data-testid="create-staff-button"
        >
          Add vet
        </Button>
      </div>
      {staff.isPending && <LoadingState label="Loading staff" />}
      {staff.isError && (
        <ErrorState message="Staff could not be loaded." onRetry={() => void staff.refetch()} />
      )}
      {staff.isSuccess && (
        <TableContainer className="table-scroll">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Specialties</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {staff.data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="empty" data-testid="staff-empty">
                    No active vets.
                  </TableCell>
                </TableRow>
              )}
              {staff.data.map((s) => (
                <TableRow key={s.id} hover data-testid="staff-item" data-user-id={s.id}>
                  <TableCell data-testid="staff-name">{s.displayName}</TableCell>
                  <TableCell className="specialties">
                    <div className="chips">
                      {s.specialties.map((sp) => (
                        <Chip key={sp} label={sp} size="small" />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell align="right" className="actions">
                    <Button size="small" onClick={() => setEditing(s)} data-testid="edit-staff-button">
                      Edit
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      onClick={() => setRemoving(s)}
                      data-testid="deactivate-staff-button"
                    >
                      Deactivate
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <StaffFormDialog
        open={creating || editing !== null}
        staff={editing ?? undefined}
        onClose={() => {
          setCreating(false)
          setEditing(null)
        }}
        onCreate={async (body) => {
          await create.mutateAsync({ clinicId: clinic.id, body })
        }}
        onUpdate={async (body) => {
          if (editing) await update.mutateAsync({ clinicId: clinic.id, userId: editing.id, body })
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        title={`Deactivate ${removing?.displayName ?? ''}?`}
        confirmLabel="Deactivate"
        busy={deactivate.isPending}
        onConfirm={() => {
          if (removing)
            void deactivate
              .mutateAsync({ clinicId: clinic.id, userId: removing.id })
              .then(() => setRemoving(null))
        }}
        onClose={() => setRemoving(null)}
      />
    </section>
  )
}
