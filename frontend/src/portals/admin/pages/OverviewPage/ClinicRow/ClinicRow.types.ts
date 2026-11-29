import type { Clinic } from '../../../../../api/generated';

export type Props = { clinic: Pick<Clinic, 'id' | 'name'>; withFigures: boolean; params: URLSearchParams };
