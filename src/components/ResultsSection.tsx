import { Building2, Check, Info, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import type {
  HotelOffer,
  HotelSearchResult,
  PatchOperation,
} from '../shared/types';

interface ResultsSectionProps {
  result: HotelSearchResult;
  isStale: boolean;
  onApplySuggestion: (operations: PatchOperation[]) => Promise<void>;
  onSendFeedback: (rating: 'helpful' | 'needs_work') => Promise<void>;
  isUpdating: boolean;
}

interface PropertyGroup {
  propertyId: string;
  propertyName: string;
  city: string;
  country: string;
  neighborhood: string;
  propertyType: string;
  distanceToCenterKm: number;
  rating: number;
  reviewCount: number;
  imageUrl: string;
  highlights: string[];
  demoLabel: string;
  offers: HotelOffer[];
}

function OfferImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="flex aspect-[4/3] h-full w-full flex-col items-center justify-center bg-gradient-to-br from-stone-100 to-stone-200 text-stone-500">
        <Building2 className="h-8 w-8 stroke-[1.5]" aria-hidden="true" />
        <span className="mt-1.5 text-xs font-medium">Demo Property</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="aspect-[4/3] h-full w-full object-cover"
    />
  );
}

function PropertyGroupCard({
  group,
  nights,
}: {
  group: PropertyGroup;
  nights: number;
}) {
  const lead = group.offers[0];

  return (
    <article className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      <div className="grid grid-cols-1 md:grid-cols-[260px_1fr]">
        <div className="bg-stone-100">
          <OfferImage src={group.imageUrl} alt={group.propertyName} />
        </div>

        <div className="flex flex-col justify-between gap-3.5 p-4 sm:p-5">
          <div>
            {/* Property Header */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-stone-500">
                  {group.city}, {group.country} · {group.neighborhood} ·{' '}
                  <span className="capitalize">{group.propertyType}</span> ·{' '}
                  <span className="font-mono-nums">
                    {group.distanceToCenterKm} km to center
                  </span>
                </p>
                <h3 className="font-display mt-0.5 text-base font-semibold text-stone-950">
                  {group.propertyName}
                </h3>
              </div>

              <div className="text-right">
                <p className="font-mono-nums text-sm font-bold text-stone-950">
                  {group.rating.toFixed(1)}{' '}
                  <span className="text-xs font-normal text-stone-400">/ 10</span>
                </p>
                <p className="font-mono-nums text-[11px] text-stone-500">
                  {group.reviewCount} reviews
                </p>
              </div>
            </div>

            {/* Property Highlights */}
            <p className="mt-2 text-xs text-stone-600">
              {group.highlights.join(' · ')}
            </p>

            {/* Preference Summary from Top Qualifying Offer */}
            {(lead.matchedPreferences.length > 0 ||
              lead.missedPreferences.length > 0) && (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                {lead.matchedPreferences.length > 0 && (
                  <span className="inline-flex items-center gap-1 font-medium text-[#C4381C]">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Matched {lead.matchedPreferences.length} of{' '}
                    {lead.matchedPreferences.length + lead.missedPreferences.length}{' '}
                    preferences
                  </span>
                )}
                {lead.missedPreferences.length > 0 && (
                  <span className="text-stone-500">
                    Missing: {lead.missedPreferences.map((m) => m.label).join(', ')}
                  </span>
                )}
              </div>
            )}

            {/* Qualifying Room & Rate Options (Grouped cleanly inside the property card) */}
            <div className="mt-3.5 divide-y divide-stone-100 rounded-lg border border-stone-200 bg-[#FAF8F5]">
              {group.offers.map((offer) => (
                <div
                  key={offer.offerId}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-stone-900 sm:text-sm">
                      {offer.roomName}{' '}
                      <span className="font-normal text-stone-500">
                        · {offer.rateName}
                      </span>
                    </p>
                    <p className="font-mono-nums mt-0.5 text-[11px] text-stone-500">
                      {offer.roomAreaSqm} m² · {offer.bedConfiguration} bed ·{' '}
                      {offer.separateTwinBeds
                        ? 'joined twins'
                        : 'single continuous mattress'}{' '}
                      ·{' '}
                      {offer.freeCancellation ? 'Free cancellation' : 'Non-refundable'}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="font-mono-nums text-sm font-bold text-stone-950 sm:text-base">
                      €{offer.totalPriceEur}{' '}
                      <span className="text-[11px] font-normal text-stone-500">
                        ({nights} {nights === 1 ? 'night' : 'nights'})
                      </span>
                    </p>
                    <p className="font-mono-nums text-[11px] text-stone-500">
                      €{offer.nightlyPriceEur} / night
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-stone-400">
            <span>{group.demoLabel}</span>
            <span className="font-mono-nums">
              {group.offers.length}{' '}
              {group.offers.length === 1 ? 'qualifying rate' : 'qualifying rates'}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function ResultsSection({
  result,
  isStale,
  onApplySuggestion,
  onSendFeedback,
  isUpdating,
}: ResultsSectionProps) {
  const [feedbackSent, setFeedbackSent] = useState<'helpful' | 'needs_work' | null>(
    null,
  );

  const groupedProperties = useMemo<PropertyGroup[]>(() => {
    const map = new Map<string, PropertyGroup>();
    for (const offer of result.offers) {
      const existing = map.get(offer.propertyId);
      if (existing) {
        existing.offers.push(offer);
      } else {
        map.set(offer.propertyId, {
          propertyId: offer.propertyId,
          propertyName: offer.propertyName,
          city: offer.city,
          country: offer.country,
          neighborhood: offer.neighborhood,
          propertyType: offer.propertyType,
          distanceToCenterKm: offer.distanceToCenterKm,
          rating: offer.rating,
          reviewCount: offer.reviewCount,
          imageUrl: offer.imageUrl,
          highlights: offer.highlights,
          demoLabel: offer.demoLabel,
          offers: [offer],
        });
      }
    }
    return Array.from(map.values());
  }, [result.offers]);

  return (
    <section aria-label="Search results" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold text-stone-950">
              <span className="font-mono-nums">{result.matchedProperties}</span>{' '}
              {result.matchedProperties === 1 ? 'property' : 'properties'} ·{' '}
              <span className="font-mono-nums">{result.matchedOffers}</span>{' '}
              {result.matchedOffers === 1 ? 'room offer' : 'room offers'} in demo
              inventory
            </h2>
            {isStale && (
              <span className="text-xs font-medium text-amber-700">
                · Criteria modified since this search (click Apply search to refresh)
              </span>
            )}
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Demo inventory · Counts come from the deterministic backend evaluator,
            not the language model.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-stone-500">
          {feedbackSent ? (
            <span className="font-medium text-[#C4381C]">Feedback recorded</span>
          ) : (
            <>
              <span>Helpful results?</span>
              <button
                type="button"
                onClick={async () => {
                  setFeedbackSent('helpful');
                  await onSendFeedback('helpful');
                }}
                className="rounded border border-stone-200 bg-white px-2 py-1 text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={async () => {
                  setFeedbackSent('needs_work');
                  await onSendFeedback('needs_work');
                }}
                className="rounded border border-stone-200 bg-white px-2 py-1 text-stone-700 hover:bg-stone-50 cursor-pointer"
              >
                Needs work
              </button>
            </>
          )}
        </div>
      </div>

      {groupedProperties.length === 0 ? (
        <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-6">
          <div>
            <h3 className="font-display text-base font-semibold text-stone-950">
              No matching offers in the demo inventory
            </h3>
            <p className="mt-1 text-sm text-stone-600">
              Your original criteria have been preserved untouched. Approve one of
              these counterfactual relaxations below, then click Apply search again.
            </p>
          </div>

          {result.noResultSuggestions.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {result.noResultSuggestions.map((sug) => (
                <div
                  key={sug.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-stone-200 bg-[#FAF8F5] p-4"
                >
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-stone-900">
                      <Sparkles
                        className="h-3.5 w-3.5 text-[#C4381C]"
                        aria-hidden="true"
                      />
                      {sug.title}
                    </p>
                    <p className="mt-1 text-xs text-stone-600">{sug.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void onApplySuggestion(sug.operations)}
                    className="self-start rounded-md border border-[#C4381C] bg-white px-3 py-1.5 text-xs font-semibold text-[#C4381C] transition-colors hover:bg-[#C4381C] hover:text-white cursor-pointer"
                  >
                    Approve &amp; stage change
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-500">
              Try clearing one or more mandatory filters or switching destination to
              Worldwide.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {groupedProperties.map((group) => (
            <PropertyGroupCard
              key={group.propertyId}
              group={group}
              nights={result.nights}
            />
          ))}
        </div>
      )}
    </section>
  );
}
