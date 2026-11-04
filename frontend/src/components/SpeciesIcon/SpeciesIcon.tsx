import './SpeciesIcon.css';
import { mdiBird, mdiCat, mdiDog, mdiRabbitVariant, mdiTurtle } from '@mdi/js';
import PetsIcon from '@mui/icons-material/Pets';
import SvgIcon from '@mui/material/SvgIcon';
import clsx from 'clsx';
import type { PetSpecies } from '../../api/generated/portal';
import type { Props } from './SpeciesIcon.types';

const MDI_GLYPH: Partial<Record<PetSpecies, string>> = {
  dog: mdiDog,
  cat: mdiCat,
  rabbit: mdiRabbitVariant,
  bird: mdiBird,
  reptile: mdiTurtle,
};

export function SpeciesIcon({ species, className, ...rest }: Props) {
  const path = Object.hasOwn(MDI_GLYPH, species) ? MDI_GLYPH[species as PetSpecies] : undefined;
  if (!path) {
    return <PetsIcon className={clsx('species-icon', className)} data-glyph="paw" {...rest} />;
  }
  return (
    <SvgIcon className={clsx('species-icon', className)} data-glyph={species} {...rest}>
      <path d={path} />
    </SvgIcon>
  );
}
