import type { Clinic } from '../../../../../../api/generated';

export type Props = { clinic: Clinic };

export type TextFieldName = 'name' | 'address';

export type GeneralValues = { name: string; slug: string; address: string; timezone: string };
