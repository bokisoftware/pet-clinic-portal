import './PetAbout.css';
import { useState } from 'react';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import CopyIcon from '@mui/icons-material/ContentCopy';
import { SettingsSection } from '../../../../../components/ui/SettingsSection';
import { copyText } from '../../../../../lib/copyText';
import { formatCalendarDate } from '../../../../../lib/format';
import { describeAge, sexLabel, speciesLabel } from '../../../../../lib/pets';
import type { Props } from './PetAbout.types';

export function PetAbout({ pet, onEdit }: Props) {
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
        <Button variant="outlined" size="small" onClick={onEdit} data-testid="edit-pet-button">
          Edit
        </Button>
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
      </dl>
    </SettingsSection>
  );
}
