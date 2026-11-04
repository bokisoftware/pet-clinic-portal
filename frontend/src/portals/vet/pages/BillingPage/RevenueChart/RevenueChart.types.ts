export type RevenueMonth = { month: string; issuedCents: number; paidCents: number };

export type Props = { months: RevenueMonth[]; currency: string };
