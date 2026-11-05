import type { Me } from '../../../../../api/generated';

export type Props = { profile: Me };

export type Values = { displayName: string; phone: string };

export type Errors = Partial<Record<keyof Values, string>>;
