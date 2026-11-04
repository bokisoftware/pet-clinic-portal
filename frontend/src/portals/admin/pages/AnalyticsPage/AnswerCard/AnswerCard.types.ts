import type { AnalyticsEntry } from '../AnalyticsPage.types';

export type Props = { entry: AnalyticsEntry; clinicName: (id: string) => string | undefined };
