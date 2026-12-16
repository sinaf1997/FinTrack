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

export const currentMonthInTimezone = (timeZone: string): string =>
  dateInTimezone(new Date(), timeZone).slice(0, 7);
