import { vaccineName } from '../../../../utils/records';
import './VaccinationList.css';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import clsx from 'clsx';
import { Link as RouterLink, useParams } from 'react-router';
import { PetAvatar } from '../../../../components/pets/PetAvatar';
import { StatusDot } from '../../../../components/ui/StatusDot';
import { formatCalendarDate } from '../../../../utils/format';
import { ownerPath } from '../../../../app/paths';
import type { Pet } from '../../../../api/generated';
import type { VaccinationDue } from '../../lib/vaccinations';
import type { VaccinationState } from '../../lib/vaccinations';
import type { Tone } from '../../../../utils/status';

const STATE_LABEL: Record<VaccinationState, string> = {
  overdue: 'Overdue',
  due: 'Due soon',
  current: 'Up to date',
};

const STATE_TONE: Record<VaccinationState, Tone> = {
  overdue: 'error',
  due: 'warning',
  current: 'success',
};

export type Props = { vaccinations: VaccinationDue[]; pets?: Pet[]; bookable?: boolean };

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
        const bookUrl = ownerPath.book(clinicSlug, {
          petId: vaccination.petId,
          reason: `${vaccination.vaccine} vaccination`,
        });
        return (
          <ListItem
            key={`${vaccination.petId}-${vaccination.vaccine}`}
            className="item"
            data-testid="vaccination-item"
            data-state={vaccination.state}
          >
            {pet && <PetAvatar pet={pet} size="sm" className="avatar" />}
            <Stack className="text">
              {pet && (
                <Typography variant="body2" className="pet">
                  {pet.name}
                </Typography>
              )}
              <Typography variant="body1" className="name">
                {vaccineName(vaccination.vaccine)}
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
                  aria-label={`Book ${vaccination.vaccine}${pet ? ` for ${pet.name}` : ''}`}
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
