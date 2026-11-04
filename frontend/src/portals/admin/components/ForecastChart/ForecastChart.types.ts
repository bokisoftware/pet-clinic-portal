export type ActualPoint = { date: string; count: number };

export type ForecastPoint = { date: string; expected: number; lower: number; upper: number };

export type Props = { actuals: ActualPoint[]; forecast: ForecastPoint[]; testId: string };
