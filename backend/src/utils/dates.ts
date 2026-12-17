export const dateInTimezone = (date: Date, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
};

export const isValidTimeZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch {
    return false;
  }
};

export const parseMonth = (month: string): string => {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error('Month must be YYYY-MM');
  }
  return `${month}-01`;
};

const localMidnightToUtc = (date: string, timeZone: string): Date => {
  const [year, month, day] = date.split('-').map(Number);
  const utcGuess = Date.UTC(year, month - 1, day);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(utcGuess));
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour),
    Number(values.minute),
    Number(values.second),
  );
  return new Date(utcGuess - (asUtc - utcGuess));
};

export const monthBounds = (month: string, timeZone: string) => {
  const startDate = parseMonth(month);
  const [year, monthNumber] = month.split('-').map(Number);
  const endDate = `${monthNumber === 12 ? year + 1 : year}-${String(
    monthNumber === 12 ? 1 : monthNumber + 1,
  ).padStart(2, '0')}-01`;
  return {
    start: localMidnightToUtc(startDate, timeZone),
    end: localMidnightToUtc(endDate, timeZone),
  };
};

export const dayBounds = (date: string, timeZone: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('Date must be YYYY-MM-DD');
  }
  const [year, month, day] = date.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const nextDate = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`;
  return {
    start: localMidnightToUtc(date, timeZone),
    end: localMidnightToUtc(nextDate, timeZone),
  };
};

export const weekBounds = (date: string, timeZone: string) => {
  const [year, month, day] = date.split('-').map(Number);
  const local = new Date(Date.UTC(year, month - 1, day));
  const mondayOffset = (local.getUTCDay() + 6) % 7;
  const monday = new Date(local);
  monday.setUTCDate(local.getUTCDate() - mondayOffset);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const format = (value: Date) =>
    `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, '0')}-${String(value.getUTCDate()).padStart(2, '0')}`;
  const startDate = format(monday);
  const endDate = format(sunday);
  const start = localMidnightToUtc(startDate, timeZone);
  const following = new Date(sunday);
  following.setUTCDate(sunday.getUTCDate() + 1);
  return {
    start,
    end: localMidnightToUtc(format(following), timeZone),
    startDate,
    endDate,
  };
};

export const currentMonthInTimezone = (timeZone: string): string =>
  dateInTimezone(new Date(), timeZone).slice(0, 7);
