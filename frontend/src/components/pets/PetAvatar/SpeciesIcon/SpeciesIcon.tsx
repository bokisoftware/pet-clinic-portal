import './SpeciesIcon.css';
import PetsIcon from '@mui/icons-material/Pets';
import SvgIcon from '@mui/material/SvgIcon';
import clsx from 'clsx';
import { PetSpecies } from '../../../../api/generated';
import { oneOf } from '../../../../utils/oneOf';
import type { SvgIconProps } from '@mui/material/SvgIcon';
import { mdiDog, mdiCat, mdiRabbitVariant, mdiBird, mdiTurtle } from '@mdi/js';

const MDI_GLYPH: Partial<Record<PetSpecies, string>> = {
  dog: mdiDog,
  cat: mdiCat,
  rabbit: mdiRabbitVariant,
  bird: mdiBird,
  reptile: mdiTurtle,
};

export type Props = Omit<SvgIconProps, 'children'> & { species: string };

export function SpeciesIcon({ species, className, ...rest }: Props) {
  const known = oneOf(Object.values(PetSpecies), species);
  const path = known ? MDI_GLYPH[known] : undefined;
  if (!path) {
    return <PetsIcon className={clsx('species-icon', className)} data-glyph="paw" {...rest} />;
  }
  return (
    <SvgIcon className={clsx('species-icon', className)} data-glyph={species} {...rest}>
      <path d={path} />
    </SvgIcon>
  );
}
