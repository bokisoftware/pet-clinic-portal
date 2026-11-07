import type { Pet } from '../../../../../api/generated';

export type Props = { pets: Pet[]; chosenId: string; disabled: boolean; onPick: (petId: string) => void };
