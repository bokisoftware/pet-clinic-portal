import type { Pet } from '../../../api/generated';

export type Props = { pet: Pet; scope: 'pets' | 'patients'; onError: (message: string | null) => void };
