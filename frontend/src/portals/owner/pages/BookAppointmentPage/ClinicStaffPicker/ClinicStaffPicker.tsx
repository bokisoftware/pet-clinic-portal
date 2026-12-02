import { specialtyLabel } from '../../../../../utils/specialties';
import './ClinicStaffPicker.css';
import Avatar from '@mui/material/Avatar';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckIcon from '@mui/icons-material/CheckCircle';
import AnyIcon from '@mui/icons-material/GroupsOutlined';
import clsx from 'clsx';
import type { StaffMember } from '../../../../../api/generated';

function initialsOf(name: string): string {
  return name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export type Props = {
  staff: StaffMember[];
  value: string | undefined;
  onChange: (vetUserId: string) => void;
};

export function ClinicStaffPicker({ staff, value, onChange }: Props) {
  return (
    <Stack className="clinic-staff-picker" role="radiogroup" aria-label="Vet" data-testid="staff-picker">
      <Card className={clsx('option', !value && 'selected')}>
        <CardActionArea
          className="action"
          onClick={() => onChange('')}
          role="radio"
          aria-checked={!value}
          data-testid="staff-any"
        >
          <Avatar className="avatar">
            <AnyIcon fontSize="small" />
          </Avatar>
          <Stack className="text">
            <Typography variant="subtitle1" noWrap>
              Any vet
            </Typography>
            <Typography variant="body2" className="muted">
              Earliest time
            </Typography>
          </Stack>
          {!value && <CheckIcon className="check" />}
        </CardActionArea>
      </Card>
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
                  {vet.specialties.map(specialtyLabel).join(', ')}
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
