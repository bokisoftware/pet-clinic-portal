import './ClinicStaffPicker.css';
import Avatar from '@mui/material/Avatar';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/CheckCircle';
import clsx from 'clsx';
import type { StaffMember } from '../../../../../api/generated/portal';

type Props = { staff: StaffMember[]; value: string | undefined; onChange: (vetUserId: string) => void };

function initialsOf(name: string): string {
  return name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function ClinicStaffPicker({ staff, value, onChange }: Props) {
  return (
    <Stack className="clinic-staff-picker" role="radiogroup" aria-label="Vet" data-testid="staff-picker">
      {staff.map((vet) => (
        <Card key={vet.id} className={clsx('option', vet.id === value && 'selected')}>
          <CardActionArea
            className="action"
            onClick={() => onChange(vet.id)}
            role="radio"
            aria-checked={vet.id === value}
            data-testid="staff-item"
            data-vet-id={vet.id}
          >
            <Avatar className="avatar">{initialsOf(vet.displayName)}</Avatar>
            <Stack className="text">
              <Typography variant="subtitle1" noWrap>
                {vet.displayName}
              </Typography>
              {vet.specialties.length > 0 && (
                <Typography variant="body2" className="muted">
                  {vet.specialties.join(', ').replace(/^./, (letter) => letter.toUpperCase())}
                </Typography>
              )}
            </Stack>
            {vet.id === value && <CheckIcon className="check" />}
          </CardActionArea>
        </Card>
      ))}
    </Stack>
  );
}
