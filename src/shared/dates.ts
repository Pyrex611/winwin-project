import type { StaySelection } from './types';

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

export const MONTH_NAMES = [
  '',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function isValidIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function formatIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function computeNights(checkIn: string, checkOut: string): number | null {
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut)) return null;
  const start = Date.parse(`${checkIn}T00:00:00Z`);
  const end = Date.parse(`${checkOut}T00:00:00Z`);
  const diffDays = Math.round((end - start) / 86_400_000);
  return diffDays > 0 ? diffDays : null;
}

export function nextValidFutureYear(
  month: number,
  day: number,
  nowIso: string,
): number {
  const todayStr = nowIso.slice(0, 10);
  const nowYear = Number(todayStr.slice(0, 4));
  const candidateThisYear = formatIsoDate(nowYear, month, day);
  if (isValidIsoDate(candidateThisYear) && candidateThisYear >= todayStr) {
    return nowYear;
  }
  return nowYear + 1;
}

export function nextValidFutureMonthYear(month: number, nowIso: string): number {
  const nowYear = Number(nowIso.slice(0, 4));
  const nowMonth = Number(nowIso.slice(5, 7));
  return month >= nowMonth ? nowYear : nowYear + 1;
}

export function normalizeStaySelection(
  raw: {
    mode: 'EXACT' | 'FLEXIBLE_MONTH';
    checkIn?: string | null;
    checkOut?: string | null;
    month?: number | null;
    year?: number | null;
    yearExplicitlyProvided?: boolean;
    rawText?: string;
  },
  nowIso: string,
): StaySelection {
  if (raw.mode === 'FLEXIBLE_MONTH') {
    const month = raw.month ?? null;
    const yearExplicit = Boolean(raw.yearExplicitlyProvided && raw.year);
    const resolvedYear =
      raw.year ?? (month ? nextValidFutureMonthYear(month, nowIso) : null);

    return {
      mode: 'FLEXIBLE_MONTH',
      checkIn: null,
      checkOut: null,
      nights: null,
      month,
      year: resolvedYear,
      yearStatus: yearExplicit ? 'CONFIRMED' : 'INFERRED_UNCONFIRMED',
      rawText: raw.rawText,
    };
  }

  let checkIn = raw.checkIn ?? null;
  let checkOut = raw.checkOut ?? null;
  const yearExplicit = Boolean(raw.yearExplicitlyProvided);

  if (checkIn && isValidIsoDate(checkIn) && !yearExplicit) {
    const m = Number(checkIn.slice(5, 7));
    const d = Number(checkIn.slice(8, 10));
    const inferredYear = nextValidFutureYear(m, d, nowIso);
    checkIn = formatIsoDate(inferredYear, m, d);
    if (checkOut && isValidIsoDate(checkOut)) {
      const coM = Number(checkOut.slice(5, 7));
      const coD = Number(checkOut.slice(8, 10));
      const coYear = coM < m ? inferredYear + 1 : inferredYear;
      checkOut = formatIsoDate(coYear, coM, coD);
    }
  }

  const nights =
    checkIn && checkOut ? computeNights(checkIn, checkOut) : null;
  const year = checkIn ? Number(checkIn.slice(0, 4)) : raw.year ?? null;

  return {
    mode: 'EXACT',
    checkIn,
    checkOut,
    nights,
    month: checkIn ? Number(checkIn.slice(5, 7)) : raw.month ?? null,
    year,
    yearStatus: yearExplicit ? 'EXPLICIT' : 'INFERRED_UNCONFIRMED',
    rawText: raw.rawText,
  };
}

export function validateStayDates(
  stay: StaySelection,
  nowIso: string,
): { valid: boolean; error?: string } {
  const todayStr = nowIso.slice(0, 10);

  if (stay.mode === 'FLEXIBLE_MONTH') {
    return {
      valid: false,
      error: 'Exact check-in and check-out dates are required before searching.',
    };
  }

  if (!stay.checkIn || !stay.checkOut) {
    return { valid: false, error: 'Check-in and check-out dates are required.' };
  }

  if (!isValidIsoDate(stay.checkIn) || !isValidIsoDate(stay.checkOut)) {
    return { valid: false, error: 'One or both stay dates are invalid calendar dates.' };
  }

  if (stay.checkIn < todayStr) {
    return {
      valid: false,
      error: `Check-in (${stay.checkIn}) cannot be in the past (today is ${todayStr}).`,
    };
  }

  if (stay.checkOut <= stay.checkIn) {
    return {
      valid: false,
      error: 'Check-out date must be at least one night after check-in.',
    };
  }

  return { valid: true };
}

export function parseStayPhrase(
  text: string,
  nowIso: string,
): StaySelection | null {
  // Pattern 1: "15-18 Aug" or "15 - 18 August 2027"
  const dayRangeMonth = text.match(
    /\b(\d{1,2})\s*(?:-|to|–|—)\s*(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{4}))?\b/i,
  );
  if (dayRangeMonth) {
    const d1 = Number(dayRangeMonth[1]);
    const d2 = Number(dayRangeMonth[2]);
    const month = MONTHS[dayRangeMonth[3].toLowerCase()];
    const explicitYear = dayRangeMonth[4] ? Number(dayRangeMonth[4]) : null;
    const year = explicitYear ?? nextValidFutureYear(month, d1, nowIso);
    const checkIn = formatIsoDate(year, month, d1);
    const checkOut = formatIsoDate(year, month, d2);
    return normalizeStaySelection(
      {
        mode: 'EXACT',
        checkIn,
        checkOut,
        year,
        yearExplicitlyProvided: Boolean(explicitYear),
        rawText: dayRangeMonth[0],
      },
      nowIso,
    );
  }

  // Pattern 2: "Aug 12-20" or "August 15 to 18, 2027"
  const monthDayRange = text.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})\s*(?:-|to|–|—)\s*(\d{1,2})(?:,?\s*(\d{4}))?\b/i,
  );
  if (monthDayRange) {
    const month = MONTHS[monthDayRange[1].toLowerCase()];
    const d1 = Number(monthDayRange[2]);
    const d2 = Number(monthDayRange[3]);
    const explicitYear = monthDayRange[4] ? Number(monthDayRange[4]) : null;
    const year = explicitYear ?? nextValidFutureYear(month, d1, nowIso);
    return normalizeStaySelection(
      {
        mode: 'EXACT',
        checkIn: formatIsoDate(year, month, d1),
        checkOut: formatIsoDate(year, month, d2),
        year,
        yearExplicitlyProvided: Boolean(explicitYear),
        rawText: monthDayRange[0],
      },
      nowIso,
    );
  }

  // Pattern 3: ISO dates "2027-08-15 to 2027-08-18"
  const isoPair = text.match(/\b(\d{4}-\d{2}-\d{2})\s*(?:to|-|–)\s*(\d{4}-\d{2}-\d{2})\b/);
  if (isoPair) {
    return normalizeStaySelection(
      {
        mode: 'EXACT',
        checkIn: isoPair[1],
        checkOut: isoPair[2],
        yearExplicitlyProvided: true,
        rawText: isoPair[0],
      },
      nowIso,
    );
  }

  // Pattern 4: Month-only "in May" / "for May 2027"
  const monthOnly = text.match(
    /\b(?:in|for|during)\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{4}))?\b/i,
  );
  if (monthOnly) {
    const month = MONTHS[monthOnly[1].toLowerCase()];
    const explicitYear = monthOnly[2] ? Number(monthOnly[2]) : null;
    return normalizeStaySelection(
      {
        mode: 'FLEXIBLE_MONTH',
        month,
        year: explicitYear,
        yearExplicitlyProvided: Boolean(explicitYear),
        rawText: monthOnly[0],
      },
      nowIso,
    );
  }

  return null;
}
