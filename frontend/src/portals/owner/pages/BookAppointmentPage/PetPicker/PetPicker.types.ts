import type { Pet } from '../../../../../api/generated';

export type Props = { pets: Pet[]; value: string; onChange: (petId: string) => void };
