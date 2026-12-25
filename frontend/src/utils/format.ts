import { format, parseISO } from 'date-fns';

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const formatMoney = (amount: number): string => currency.format(amount);

/** Formats a calendar day such as 2026-03-01, which has no time zone. */
export const formatDay = (day: string, pattern = 'EEE, MMM d, yyyy'): string =>
  format(parseISO(day), pattern);

/** Formats an instant in JFK local time, like the slot times next to it. */
export const formatInstant = (instant: string): string =>
  new Date(instant).toLocaleString('en-US', {
    timeZone: 'America/New_York',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
