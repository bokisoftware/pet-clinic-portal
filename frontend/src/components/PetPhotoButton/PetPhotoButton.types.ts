import type { Pet } from '../../api/generated/portal';

export type Props = { pet: Pet; scope: 'pets' | 'patients'; onError: (message: string | null) => void };
