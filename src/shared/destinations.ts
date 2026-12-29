import type { DestinationOption, DestinationSelection } from './types';

export interface CanonicalDestination {
  canonicalId: string;
  label: string;
  country: string;
  aliases: string[];
  timezone: string;
}

export const SEEDED_DESTINATIONS: CanonicalDestination[] = [
  {
    canonicalId: 'haarlem-nl',
    label: 'Haarlem',
    country: 'Netherlands',
    aliases: ['haarlem', 'haarlem, netherlands', 'haarlem nl'],
    timezone: 'Europe/Amsterdam',
  },
  {
    canonicalId: 'amsterdam-nl',
    label: 'Amsterdam',
    country: 'Netherlands',
    aliases: ['amsterdam', 'amsterdam, netherlands', 'amsterdam nl', 'ams'],
    timezone: 'Europe/Amsterdam',
  },
  {
    canonicalId: 'lisbon-pt',
    label: 'Lisbon',
    country: 'Portugal',
    aliases: ['lisbon', 'lisboa', 'lisbon, portugal'],
    timezone: 'Europe/Lisbon',
  },
  {
    canonicalId: 'paris-fr',
    label: 'Paris',
    country: 'France',
    aliases: ['paris', 'paris, france'],
    timezone: 'Europe/Paris',
  },
  {
    canonicalId: 'kyoto-jp',
    label: 'Kyoto',
    country: 'Japan',
    aliases: ['kyoto', 'kyoto, japan'],
    timezone: 'Asia/Tokyo',
  },
  {
    canonicalId: 'reykjavik-is',
    label: 'Reykjavik',
    country: 'Iceland',
    aliases: ['reykjavik', 'reykjavík', 'reykjavik, iceland'],
    timezone: 'Atlantic/Reykjavik',
  },
  {
    canonicalId: 'barcelona-es',
    label: 'Barcelona',
    country: 'Spain',
    aliases: ['barcelona', 'barcelona, spain'],
    timezone: 'Europe/Madrid',
  },
  {
    canonicalId: 'zurich-ch',
    label: 'Zurich',
    country: 'Switzerland',
    aliases: ['zurich', 'zürich', 'zurich, switzerland'],
    timezone: 'Europe/Zurich',
  },
];

const AMBIGUOUS_REGISTRY: Record<string, DestinationOption[]> = {
  cambridge: [
    { canonicalId: 'cambridge-gb', label: 'Cambridge', country: 'United Kingdom' },
    { canonicalId: 'cambridge-us', label: 'Cambridge, MA', country: 'United States' },
  ],
  harlem: [
    { canonicalId: 'haarlem-nl', label: 'Haarlem', country: 'Netherlands' },
    { canonicalId: 'new-york-us', label: 'Harlem, New York', country: 'United States' },
  ],
};

export function resolveDestination(
  rawQuery: string,
  scopeHint?: 'CITY' | 'WORLDWIDE',
): DestinationSelection {
  const trimmed = rawQuery.trim();
  const normalized = trimmed.toLowerCase();

  if (
    scopeHint === 'WORLDWIDE' ||
    /\b(worldwide|anywhere|global|everywhere|all destinations)\b/i.test(normalized)
  ) {
    return {
      rawQuery: trimmed || 'Worldwide',
      canonicalId: 'worldwide',
      label: 'Worldwide',
      country: null,
      scope: 'WORLDWIDE',
    };
  }

  if (AMBIGUOUS_REGISTRY[normalized]) {
    return {
      rawQuery: trimmed,
      canonicalId: null,
      label: trimmed,
      country: null,
      scope: 'CITY',
      ambiguousOptions: AMBIGUOUS_REGISTRY[normalized],
    };
  }

  const exact = SEEDED_DESTINATIONS.find(
    (d) =>
      d.canonicalId === normalized ||
      d.label.toLowerCase() === normalized ||
      d.aliases.includes(normalized),
  );

  if (exact) {
    return {
      rawQuery: trimmed,
      canonicalId: exact.canonicalId,
      label: exact.label,
      country: exact.country,
      scope: 'CITY',
    };
  }

  const partial = SEEDED_DESTINATIONS.find((d) =>
    normalized.includes(d.label.toLowerCase()),
  );

  if (partial) {
    return {
      rawQuery: trimmed,
      canonicalId: partial.canonicalId,
      label: partial.label,
      country: partial.country,
      scope: 'CITY',
    };
  }

  return {
    rawQuery: trimmed,
    canonicalId: null,
    label: trimmed,
    country: null,
    scope: 'CITY',
  };
}
