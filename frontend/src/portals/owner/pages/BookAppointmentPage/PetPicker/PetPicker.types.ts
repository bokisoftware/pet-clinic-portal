import type { Pet } from '../../../../../api/generated/portal';

export type Props = { pets: Pet[]; value: string; onChange: (petId: string) => void };
