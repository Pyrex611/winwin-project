import { Calendar, Check, MapPin, SlidersHorizontal, Users } from 'lucide-react';
import { useState } from 'react';
import { MONTH_NAMES, normalizeStaySelection } from '../shared/dates';
import { resolveDestination, SEEDED_DESTINATIONS } from '../shared/destinations';
import type {
  PatchOperation,
  SearchState,
  SortPreference,
} from '../shared/types';

interface StaySummaryBarProps {
  state: SearchState;
  onPatch: (operations: PatchOperation[]) => Promise<void>;
  isUpdating: boolean;
}

export function StaySummaryBar({
  state,
  onPatch,
  isUpdating,
}: StaySummaryBarProps) {
  const [editingField, setEditingField] = useState<
    'destination' | 'stay' | 'guests' | null
  >(null);

  const [destSelect, setDestSelect] = useState(
    state.destination?.canonicalId ?? 'haarlem-nl',
  );
  const [checkInInput, setCheckInInput] = useState(
    state.stay?.checkIn ?? '2027-08-15',
  );
  const [checkOutInput, setCheckOutInput] = useState(
    state.stay?.checkOut ?? '2027-08-18',
  );
  const [adultsInput, setAdultsInput] = useState(state.guests?.adults ?? 1);
  const [childrenInput, setChildrenInput] = useState(
    state.guests?.children.length ?? 0,
  );
  const [roomsInput, setRoomsInput] = useState(state.guests?.rooms ?? 1);

  const stayLabel = (() => {
    if (!state.stay) return 'Dates needed';
    if (state.stay.mode === 'FLEXIBLE_MONTH') {
      const mName = state.stay.month ? MONTH_NAMES[state.stay.month] : 'Flexible';
      return `${mName} ${state.stay.year ?? ''} (flexible)`;
    }
    if (state.stay.checkIn && state.stay.checkOut) {
      return `${state.stay.checkIn} → ${state.stay.checkOut}`;
    }
    return 'Dates incomplete';
  })();

  const guestLabel = (() => {
    if (!state.guests || !state.guests.adults) return 'Guests needed';
    const parts = [
      `${state.guests.adults} ${state.guests.adults === 1 ? 'adult' : 'adults'}`,
    ];
    if (state.guests.children.length > 0) {
      parts.push(
        `${state.guests.children.length} ${
          state.guests.children.length === 1 ? 'child' : 'children'
        }`,
      );
    }
    parts.push(
      `${state.guests.rooms ?? 1} ${(state.guests.rooms ?? 1) === 1 ? 'room' : 'rooms'}`,
    );
    return parts.join(' · ');
  })();

  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* Destination */}
        <div className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Destination
            </span>
            <button
              type="button"
              onClick={() => {
                setDestSelect(state.destination?.canonicalId ?? 'haarlem-nl');
                setEditingField(editingField === 'destination' ? null : 'destination');
              }}
              className="text-xs font-medium text-[#0F4C5C] hover:underline cursor-pointer"
            >
              {editingField === 'destination' ? 'Close' : 'Edit'}
            </button>
          </div>
          <p className="mt-1.5 truncate text-sm font-semibold text-zinc-950">
            {state.destination
              ? state.destination.country
                ? `${state.destination.label}, ${state.destination.country}`
                : state.destination.label
              : 'Not specified'}
          </p>
        </div>

        {/* Stay dates */}
        <div className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              Check-in / Check-out
            </span>
            <button
              type="button"
              onClick={() => {
                setCheckInInput(state.stay?.checkIn ?? '2027-08-15');
                setCheckOutInput(state.stay?.checkOut ?? '2027-08-18');
                setEditingField(editingField === 'stay' ? null : 'stay');
              }}
              className="text-xs font-medium text-[#0F4C5C] hover:underline cursor-pointer"
            >
              {editingField === 'stay' ? 'Close' : 'Edit'}
            </button>
          </div>
          <p className="font-mono-nums mt-1.5 truncate text-xs font-medium text-zinc-950">
            {stayLabel}
          </p>
          {state.stay?.nights && (
            <p className="font-mono-nums text-[11px] text-zinc-500">
              {state.stay.nights} {state.stay.nights === 1 ? 'night' : 'nights'}
            </p>
          )}
        </div>

        {/* Guests */}
        <div className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Guests & rooms
            </span>
            <button
              type="button"
              onClick={() => {
                setAdultsInput(state.guests?.adults ?? 1);
                setChildrenInput(state.guests?.children.length ?? 0);
                setRoomsInput(state.guests?.rooms ?? 1);
                setEditingField(editingField === 'guests' ? null : 'guests');
              }}
              className="text-xs font-medium text-[#0F4C5C] hover:underline cursor-pointer"
            >
              {editingField === 'guests' ? 'Close' : 'Edit'}
            </button>
          </div>
          <p className="font-mono-nums mt-1.5 truncate text-xs font-medium text-zinc-950">
            {guestLabel}
          </p>
        </div>

        {/* Sort */}
        <div className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-zinc-50/70 p-3">
          <label
            htmlFor="sort-preference"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Sort ranking
          </label>
          <select
            id="sort-preference"
            value={state.sort}
            disabled={isUpdating}
            onChange={(e) => {
              void onPatch([
                { type: 'SET_SORT', sort: e.target.value as SortPreference },
              ]);
            }}
            className="mt-1.5 rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs font-medium text-zinc-900 focus:border-[#0F4C5C] focus:outline-none"
          >
            <option value="BEST_VALUE">Best value</option>
            <option value="LOWEST_PRICE">Lowest price</option>
            <option value="HIGHEST_RATING">Highest guest rating</option>
            <option value="CLOSEST_CENTER">Closest to center</option>
          </select>
        </div>
      </div>

      {/* Inline Destination Editor */}
      {editingField === 'destination' && (
        <div className="flex flex-wrap items-end gap-3 border-t border-zinc-200 pt-3">
          <div className="min-w-[200px] flex-1">
            <label
              htmlFor="dest-select"
              className="block text-xs font-medium text-zinc-700"
            >
              Select seeded destination or Worldwide
            </label>
            <select
              id="dest-select"
              value={destSelect}
              onChange={(e) => setDestSelect(e.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900"
            >
              <option value="worldwide">Worldwide (all demo cities)</option>
              {SEEDED_DESTINATIONS.map((d) => (
                <option key={d.canonicalId} value={d.canonicalId}>
                  {d.label}, {d.country}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={isUpdating}
            onClick={async () => {
              const dest =
                destSelect === 'worldwide'
                  ? resolveDestination('Worldwide', 'WORLDWIDE')
                  : resolveDestination(destSelect, 'CITY');
              await onPatch([{ type: 'SET_DESTINATION', destination: dest }]);
              setEditingField(null);
            }}
            className="rounded-lg bg-[#0F4C5C] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B3A46] cursor-pointer"
          >
            Save destination
          </button>
        </div>
      )}

      {/* Inline Stay Editor */}
      {editingField === 'stay' && (
        <div className="flex flex-wrap items-end gap-3 border-t border-zinc-200 pt-3">
          <div>
            <label
              htmlFor="checkin-date"
              className="block text-xs font-medium text-zinc-700"
            >
              Check-in
            </label>
            <input
              id="checkin-date"
              type="date"
              value={checkInInput}
              onChange={(e) => setCheckInInput(e.target.value)}
              className="font-mono-nums mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900"
            />
          </div>
          <div>
            <label
              htmlFor="checkout-date"
              className="block text-xs font-medium text-zinc-700"
            >
              Check-out
            </label>
            <input
              id="checkout-date"
              type="date"
              value={checkOutInput}
              onChange={(e) => setCheckOutInput(e.target.value)}
              className="font-mono-nums mt-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm text-zinc-900"
            />
          </div>
          <button
            type="button"
            disabled={isUpdating}
            onClick={async () => {
              const stay = normalizeStaySelection(
                {
                  mode: 'EXACT',
                  checkIn: checkInInput,
                  checkOut: checkOutInput,
                  yearExplicitlyProvided: true,
                  rawText: `${checkInInput} to ${checkOutInput}`,
                },
                new Date().toISOString(),
              );
              await onPatch([{ type: 'SET_STAY', stay }]);
              setEditingField(null);
            }}
            className="rounded-lg bg-[#0F4C5C] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B3A46] cursor-pointer"
          >
            Save dates
          </button>
        </div>
      )}

      {/* Inline Guests Editor */}
      {editingField === 'guests' && (
        <div className="flex flex-wrap items-end gap-3 border-t border-zinc-200 pt-3">
          <div>
            <label
              htmlFor="adults-count"
              className="block text-xs font-medium text-zinc-700"
            >
              Adults
            </label>
            <input
              id="adults-count"
              type="number"
              min={1}
              max={10}
              value={adultsInput}
              onChange={(e) => setAdultsInput(Math.max(1, Number(e.target.value)))}
              className="font-mono-nums mt-1 w-20 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="children-count"
              className="block text-xs font-medium text-zinc-700"
            >
              Children
            </label>
            <input
              id="children-count"
              type="number"
              min={0}
              max={8}
              value={childrenInput}
              onChange={(e) => setChildrenInput(Math.max(0, Number(e.target.value)))}
              className="font-mono-nums mt-1 w-20 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="rooms-count"
              className="block text-xs font-medium text-zinc-700"
            >
              Rooms
            </label>
            <input
              id="rooms-count"
              type="number"
              min={1}
              max={6}
              value={roomsInput}
              onChange={(e) => setRoomsInput(Math.max(1, Number(e.target.value)))}
              className="font-mono-nums mt-1 w-20 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="button"
            disabled={isUpdating}
            onClick={async () => {
              await onPatch([
                {
                  type: 'SET_GUESTS',
                  guests: {
                    adults: adultsInput,
                    children: Array.from({ length: childrenInput }, () => ({
                      ageAtCheckIn: null,
                    })),
                    rooms: roomsInput,
                  },
                },
              ]);
              setEditingField(null);
            }}
            className="rounded-lg bg-[#0F4C5C] px-4 py-2 text-xs font-medium text-white hover:bg-[#0B3A46] cursor-pointer"
          >
            Save guests
          </button>
        </div>
      )}

      {/* Inferred year confirmation prompt */}
      {state.stay?.mode === 'EXACT' &&
        state.stay.yearStatus === 'INFERRED_UNCONFIRMED' &&
        state.stay.year && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
            <span>
              <strong>Review inferred year:</strong> No year was specified in your
              message, so dates resolved to{' '}
              <span className="font-mono-nums font-semibold">
                {state.stay.checkIn} → {state.stay.checkOut}
              </span>
              .
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isUpdating}
                onClick={() =>
                  void onPatch([{ type: 'CONFIRM_STAY_YEAR', year: state.stay!.year! }])
                }
                className="inline-flex items-center gap-1 rounded-md bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-950 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                Confirm {state.stay.year}
              </button>
              <button
                type="button"
                onClick={() => {
                  setCheckInInput(state.stay?.checkIn ?? '2027-08-15');
                  setCheckOutInput(state.stay?.checkOut ?? '2027-08-18');
                  setEditingField('stay');
                }}
                className="rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Change dates
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
