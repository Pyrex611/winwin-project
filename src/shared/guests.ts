import type { GuestSelection } from './types';

export function validateGuests(guests: GuestSelection | null): {
  valid: boolean;
  error?: string;
} {
  if (!guests) {
    return { valid: false, error: 'Guest count is required.' };
  }
  if (!guests.adults || guests.adults < 1) {
    return { valid: false, error: 'At least 1 adult guest is required.' };
  }
  if (!guests.rooms || guests.rooms < 1) {
    return { valid: false, error: 'At least 1 room is required.' };
  }
  for (const child of guests.children) {
    if (
      child.ageAtCheckIn !== undefined &&
      child.ageAtCheckIn !== null &&
      (child.ageAtCheckIn < 0 || child.ageAtCheckIn > 17)
    ) {
      return { valid: false, error: 'Child age at check-in must be between 0 and 17.' };
    }
  }
  return { valid: true };
}

export function parseGuestsPhrase(text: string): GuestSelection | null {
  const lower = text.toLowerCase();

  if (/\b(solo|alone|just me|myself|1 adult|one adult)\b/i.test(lower)) {
    const roomMatch = lower.match(/\b(\d+)\s*rooms?\b/);
    return {
      adults: 1,
      children: [],
      rooms: roomMatch ? Math.max(1, Number(roomMatch[1])) : 1,
      rawText: 'solo (1 adult, 1 room)',
    };
  }

  const adultsMatch = lower.match(/\b(\d+|two|three|four)\s*adults?\b/i);
  const childrenMatch = lower.match(/\b(\d+|one|two|three)\s*(?:child|children|kids?)\b/i);
  const roomsMatch = lower.match(/\b(\d+|one|two|three)\s*rooms?\b/i);
  const guestsMatch = lower.match(/\b(\d+)\s*(?:guests?|travelers?|travellers?|people)\b/i);

  const wordToNum = (v: string): number => {
    const map: Record<string, number> = { one: 1, two: 2, three: 3, four: 4 };
    return map[v.toLowerCase()] ?? Number(v);
  };

  if (adultsMatch || childrenMatch || guestsMatch) {
    const adults = adultsMatch
      ? wordToNum(adultsMatch[1])
      : guestsMatch
        ? wordToNum(guestsMatch[1])
        : 1;
    const childCount = childrenMatch ? wordToNum(childrenMatch[1]) : 0;
    const rooms = roomsMatch ? wordToNum(roomsMatch[1]) : 1;
    return {
      adults: Math.max(1, adults),
      children: Array.from({ length: childCount }, () => ({ ageAtCheckIn: null })),
      rooms: Math.max(1, rooms),
      rawText: text.slice(0, 120),
    };
  }

  return null;
}
