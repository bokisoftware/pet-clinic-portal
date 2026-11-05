import type { PetSpecies } from '../../../../api/generated';
import { mdiDog, mdiCat, mdiRabbitVariant, mdiBird, mdiTurtle } from '@mdi/js';

export const MDI_GLYPH: Partial<Record<PetSpecies, string>> = {
  dog: mdiDog,
  cat: mdiCat,
  rabbit: mdiRabbitVariant,
  bird: mdiBird,
  reptile: mdiTurtle,
};
