import { Building2, Check, Info, Sparkles } from 'lucide-react';
import { useState } from 'react';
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

function OfferImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div className="flex aspect-[4/3] w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-100 to-zinc-200 text-zinc-500">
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
      className="aspect-[4/3] w-full object-cover"
    />
  );
}

function OfferCard({
  offer,
  nights,
}: {
  offer: HotelOffer;
  nights: number;
}) {
  return (
    <article className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
      <div className="grid grid-cols-1 md:grid-cols-[240px_1fr]">
        <div className="bg-zinc-100">
          <OfferImage
            src={offer.imageUrl}
            alt={`${offer.propertyName} — ${offer.roomName}`}
          />
        </div>

        <div className="flex flex-col justify-between gap-4 p-4 sm:p-5">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-zinc-500">
                  {offer.city}, {offer.country} · {offer.neighborhood} ·{' '}
                  <span className="capitalize">{offer.propertyType}</span>
                </p>
                <h3 className="font-display mt-0.5 text-base font-semibold text-zinc-950">
                  {offer.propertyName}
                </h3>
              </div>

              <div className="text-right">
                <p className="font-mono-nums text-sm font-semibold text-zinc-950">
                  {offer.rating.toFixed(1)} / 10
                </p>
                <p className="font-mono-nums text-[11px] text-zinc-500">
                  {offer.reviewCount} reviews
                </p>
              </div>
            </div>

            {/* Matched Room + Rate Offer Chain */}
            <div className="mt-3 border-t border-zinc-100 pt-3">
              <p className="text-sm font-medium text-zinc-900">
                {offer.roomName}{' '}
                <span className="font-normal text-zinc-500">
                  · {offer.rateName}
                </span>
              </p>
              <p className="font-mono-nums mt-1 text-xs text-zinc-600">
                {offer.roomAreaSqm} m² · {offer.bedConfiguration} bed ·{' '}
                {offer.separateTwinBeds ? 'joined twins' : 'single continuous mattress'} ·{' '}
                {offer.distanceToCenterKm} km to center
              </p>

              <p className="mt-2 text-xs text-zinc-600">
                {offer.highlights.join(' · ')}
              </p>

              {(offer.matchedPreferences.length > 0 ||
                offer.missedPreferences.length > 0) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
                  {offer.matchedPreferences.length > 0 && (
                    <span className="inline-flex items-center gap-1 font-medium text-[#0F4C5C]">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Matched {offer.matchedPreferences.length} of{' '}
                      {offer.matchedPreferences.length +
                        offer.missedPreferences.length}{' '}
                      preferences
                    </span>
                  )}
                  {offer.missedPreferences.length > 0 && (
                    <span className="text-zinc-500">
                      Missing:{' '}
                      {offer.missedPreferences.map((m) => m.label).join(', ')}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-3 border-t border-zinc-100 pt-3">
            <span className="text-[11px] font-medium text-zinc-500">
              {offer.demoLabel}
            </span>

            <div className="text-right">
              <p className="font-mono-nums text-lg font-bold text-zinc-950">
                €{offer.totalPriceEur}{' '}
                <span className="text-xs font-normal text-zinc-500">
                  total ({nights} {nights === 1 ? 'night' : 'nights'})
                </span>
              </p>
              <p className="font-mono-nums text-xs text-zinc-500">
                €{offer.nightlyPriceEur} / night ·{' '}
                {offer.freeCancellation ? 'Free cancellation' : 'Non-refundable'}
              </p>
            </div>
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

  return (
    <section aria-label="Search results" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-base font-semibold text-zinc-950">
              <span className="font-mono-nums">{result.matchedProperties}</span>{' '}
              {result.matchedProperties === 1 ? 'property' : 'properties'} ·{' '}
              <span className="font-mono-nums">{result.matchedOffers}</span>{' '}
              {result.matchedOffers === 1 ? 'room offer' : 'room offers'} in demo
              inventory
            </h2>
            {isStale && (
              <span className="text-xs font-medium text-amber-700">
                · Criteria modified since this search (click Apply to refresh)
              </span>
            )}
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-500">
            <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Demo inventory · Counts come from the deterministic backend evaluator,
            not the language model.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-zinc-500">
          {feedbackSent ? (
            <span className="font-medium text-[#0F4C5C]">Feedback recorded</span>
          ) : (
            <>
              <span>Helpful results?</span>
              <button
                type="button"
                onClick={async () => {
                  setFeedbackSent('helpful');
                  await onSendFeedback('helpful');
                }}
                className="rounded border border-zinc-200 px-2 py-1 text-zinc-700 hover:bg-zinc-50 cursor-pointer"
              >
                Yes
              </button>
              <button
                type="button"
                onClick={async () => {
                  setFeedbackSent('needs_work');
                  await onSendFeedback('needs_work');
                }}
                className="rounded border border-zinc-200 px-2 py-1 text-zinc-700 hover:bg-zinc-50 cursor-pointer"
              >
                Needs work
              </button>
            </>
          )}
        </div>
      </div>

      {result.offers.length === 0 ? (
        <div className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6">
          <div>
            <h3 className="font-display text-base font-semibold text-zinc-950">
              No matching offers in the demo inventory
            </h3>
            <p className="mt-1 text-sm text-zinc-600">
              Your original criteria have been preserved untouched. Approve one of
              these counterfactual relaxations below, then click Apply again to
              re-run the search.
            </p>
          </div>

          {result.noResultSuggestions.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {result.noResultSuggestions.map((sug) => (
                <div
                  key={sug.id}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4"
                >
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
                      <Sparkles
                        className="h-3.5 w-3.5 text-[#0F4C5C]"
                        aria-hidden="true"
                      />
                      {sug.title}
                    </p>
                    <p className="mt-1 text-xs text-zinc-600">{sug.description}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => void onApplySuggestion(sug.operations)}
                    className="self-start rounded-md border border-[#0F4C5C] bg-white px-3 py-1.5 text-xs font-medium text-[#0F4C5C] hover:bg-[#0F4C5C] hover:text-white transition-colors cursor-pointer"
                  >
                    Approve &amp; stage change
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500">
              Try clearing one or more mandatory filters or switching destination to
              Worldwide.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {result.offers.map((offer) => (
            <OfferCard
              key={offer.offerId}
              offer={offer}
              nights={result.nights}
            />
          ))}
        </div>
      )}
    </section>
  );
}
