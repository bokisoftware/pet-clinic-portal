import './VaccinationList.css';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link as RouterLink, useParams } from 'react-router';
import type { Pet } from '../../../../api/generated/portal';
import { PetAvatar } from '../../../../components/PetAvatar';
import { StatusDot } from '../../../../components/StatusDot';
import type { Tone } from '../../../../lib/status';
import { toShortId } from '../../../../lib/ids';
import { formatCalendarDate } from '../../../../lib/format';
import type { VaccinationDue, VaccinationState } from '../../lib/vaccinations';

type Props = { vaccinations: VaccinationDue[]; pets?: Pet[]; bookable?: boolean };

const STATE_LABEL: Record<VaccinationState, string> = {
  overdue: 'Overdue',
  due: 'Due soon',
  current: 'Up to date',
};

const STATE_TONE: Record<VaccinationState, Tone> = { overdue: 'error', due: 'warning', current: 'success' };

export function VaccinationList({ vaccinations, pets, bookable = false }: Props) {
  const { clinicSlug = '' } = useParams();
  const petsById = new Map((pets ?? []).map((pet) => [pet.id, pet]));
  return (
    <List
      className={clsx('vaccination-list', pets && 'with-pets', bookable && 'bookable')}
      disablePadding
      data-testid="vaccination-list"
    >
      {vaccinations.map((vaccination) => {
        const pet = petsById.get(vaccination.petId);
        const bookUrl = `/portal/${clinicSlug}/appointments/new?petId=${toShortId(vaccination.petId)}&reason=${encodeURIComponent(`${vaccination.vaccine} vaccination`)}`;
        return (
          <ListItem
            key={`${vaccination.petId}-${vaccination.vaccine}`}
            className="item"
            data-testid="vaccination-item"
            data-state={vaccination.state}
          >
            {pet && <PetAvatar pet={pet} size="sm" className="avatar" />}
            <Stack className="text">
              <Typography variant="body1" className="name">
                {pet ? `${pet.name} · ${vaccination.vaccine}` : vaccination.vaccine}
              </Typography>
              <Typography variant="body2" className="date">
                {formatCalendarDate(vaccination.nextDueAt)}
              </Typography>
            </Stack>
            <StatusDot
              className="state"
              label={STATE_LABEL[vaccination.state]}
              tone={STATE_TONE[vaccination.state]}
            />
            <Stack direction="row" className="side">
              {bookable && vaccination.state !== 'current' && (
                <Button
                  size="small"
                  variant="outlined"
                  component={RouterLink}
                  to={bookUrl}
                  data-testid="book-vaccination-button"
                >
                  Book
                </Button>
              )}
            </Stack>
          </ListItem>
        );
      })}
    </List>
  );
}
