import type { Pet } from '../../../api/generated';

export type Props = { pet: Pet; canUpload: boolean; onError: (message: string | null) => void };
