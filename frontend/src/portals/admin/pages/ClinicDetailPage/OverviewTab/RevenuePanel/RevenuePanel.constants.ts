export const MONTH_FORMAT = new Intl.DateTimeFormat(undefined, { month: 'short', timeZone: 'UTC' });

export const MONTH_YEAR_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
