import './PetAbout.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Tooltip from '@mui/material/Tooltip';
import CopyIcon from '@mui/icons-material/ContentCopy';
import { SettingsSection } from '../../ui/SettingsSection';
import { copyText } from '../../../utils/copyText';
import { formatCalendarDate } from '../../../utils/format';
import { describeAge, sexLabel, speciesLabel } from '../../../utils/pets';
import type { Pet } from '../../../api/generated';

type AboutPet = Pick<Pet, 'species' | 'breed' | 'sex' | 'neutered' | 'birthDate' | 'microchip'>;

type AboutOwner = { displayName: string; phone: string; email: string };

export type Props = {
  pet: AboutPet;
  owner?: AboutOwner | undefined;
  onEdit?: (() => void) | undefined;
  editLabel?: string;
};

export function PetAbout({ pet, owner, onEdit, editLabel = 'Edit' }: Props) {
  const [copied, setCopied] = useState(false);
  const sex = sexLabel(pet.sex);
  const age = describeAge(pet.birthDate);
  const rows: [string, string | null][] = [
    ['Species', speciesLabel(pet.species)],
    ['Breed', pet.breed],
    ['Sex', sex && pet.neutered ? `${sex}, neutered` : (sex ?? (pet.neutered ? 'Neutered' : null))],
    ['Born', pet.birthDate ? `${formatCalendarDate(pet.birthDate)}${age ? ` (${age})` : ''}` : null],
  ];
  return (
    <SettingsSection
      id="about"
      title="About"
      className="pet-about"
      actions={
        onEdit && (
          <Button variant="outlined" size="small" onClick={onEdit} data-testid="edit-pet-button">
            {editLabel}
          </Button>
        )
      }
    >
      <dl className="facts" data-testid="pet-about">
        {rows.map(
          ([label, value]) =>
            value && (
              <div key={label} className="row">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ),
        )}
        {pet.microchip && (
          <div className="row">
            <dt>Microchip</dt>
            <dd>
              <span className="mono" data-testid="pet-microchip">
                {pet.microchip}
              </span>
              <Tooltip title={copied ? 'Copied' : 'Copy'}>
                <IconButton
                  size="small"
                  aria-label="Copy microchip"
                  onClick={() => void copyText(pet.microchip ?? '').then(setCopied)}
                  data-testid="copy-microchip-button"
                >
                  <CopyIcon fontSize="inherit" />
                </IconButton>
              </Tooltip>
            </dd>
          </div>
        )}
        {owner && (
          <>
            <div className="row">
              <dt>Owner</dt>
              <dd>{owner.displayName}</dd>
            </div>
            <div className="row">
              <dt>Phone</dt>
              <dd>
                <Link href={`tel:${owner.phone.replace(/\s+/g, '')}`}>{owner.phone}</Link>
              </dd>
            </div>
            <div className="row">
              <dt>Email</dt>
              <dd>
                <Link href={`mailto:${owner.email}`} className="email">
                  {owner.email}
                </Link>
              </dd>
            </div>
          </>
        )}
      </dl>
    </SettingsSection>
  );
}
