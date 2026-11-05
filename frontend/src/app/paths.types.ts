export type SearchValue = string | number | null | undefined;

export type Search = Record<string, SearchValue>;

export type BookingSearch = { petId?: string; duration?: number; reason?: string };
