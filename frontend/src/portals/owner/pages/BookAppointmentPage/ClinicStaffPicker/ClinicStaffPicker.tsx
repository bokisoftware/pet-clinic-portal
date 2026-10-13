import './ClinicStaffPicker.css'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import clsx from 'clsx'
import type { StaffMember } from '../../../../../api/types'

type Props = { staff: StaffMember[]; value: string | undefined; onChange: (vetUserId: string) => void }

export function ClinicStaffPicker({ staff, value, onChange }: Props) {
  return (
    <div className="clinic-staff-picker" role="radiogroup" aria-label="Vet" data-testid="staff-picker">
      {staff.map((vet) => (
        <Card key={vet.id} className={clsx('vet', vet.id === value && 'selected')}>
          <CardActionArea
            className="action"
            onClick={() => onChange(vet.id)}
            role="radio"
            aria-checked={vet.id === value}
            data-testid="staff-item"
            data-vet-id={vet.id}
          >
            <Typography className="name" variant="subtitle1">
              {vet.displayName}
            </Typography>
            <div className="specialties">
              {vet.specialties.map((s) => (
                <Chip key={s} label={s} size="small" />
              ))}
            </div>
          </CardActionArea>
        </Card>
      ))}
    </div>
  )
}
