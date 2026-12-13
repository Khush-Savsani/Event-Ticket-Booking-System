import { Filter, RotateCcw, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { type EventCategory } from '../../types';
import { EVENT_CATEGORIES, getCategoryMeta } from '../../utils';

export interface PriceRangeOption {
  id: string;
  label: string;
  min: number;
  max: number | null;
}

export const PRICE_RANGE_OPTIONS: readonly PriceRangeOption[] = [
  { id: '0-100', label: '₹0 – ₹100', min: 0, max: 100 },
  { id: '100-500', label: '₹100 – ₹500', min: 100, max: 500 },
  { id: '500-1000', label: '₹500 – ₹1,000', min: 500, max: 1000 },
  { id: '1000+', label: '₹1,000+', min: 1000, max: null },
];

const SEARCH_PLACEHOLDERS = [
  'Search events by name (e.g. Music Fest, Tech Summit)...',
  'Search by venue (e.g. Mumbai, Grand Arena)...',
  'Search by event code (e.g. EVT-20261213-001)...',
];

export interface EventFilterValues {
  search: string;
  category: EventCategory | '';
  startDate: string;
  endDate: string;
  priceRanges: string[];
}

interface EventSearchBarProps {
  value: string;
  onChange: (value: string) => void;
}

export function EventSearchBar({ value, onChange }: EventSearchBarProps) {
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    let swapTimer: ReturnType<typeof setTimeout> | undefined;
    const interval = setInterval(() => {
      setIsTransitioning(true);
      swapTimer = setTimeout(() => {
        setPlaceholderIndex((prev) => (prev + 1) % SEARCH_PLACEHOLDERS.length);
        setIsTransitioning(false);
      }, 250);
    }, 6000);

    return () => {
      clearInterval(interval);
      if (swapTimer) clearTimeout(swapTimer);
    };
  }, []);

  return (
    <div className="relative rounded-2xl border border-slate-200 bg-white shadow-sm">
      <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-slate-400" />
      {value === '' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-10 left-11 flex items-center overflow-hidden"
        >
          <span
            className={`truncate text-sm text-slate-400 transition-all duration-300 ease-in-out ${
              isTransitioning ? '-translate-y-2 opacity-0' : 'translate-y-0 opacity-100'
            }`}
          >
            {SEARCH_PLACEHOLDERS[placeholderIndex]}
          </span>
        </span>
      )}
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Search events by name, venue, or event code"
        className="w-full rounded-2xl bg-transparent py-3 pr-10 pl-11 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
      />
      {value !== '' && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

interface EventFiltersProps {
  values: EventFilterValues;
  validationError?: string | null;
  onChange: (patch: Partial<EventFilterValues>) => void;
  onReset: () => void;
}

export function EventFilters({
  values,
  validationError,
  onChange,
  onReset,
}: EventFiltersProps) {
  const hasActiveFilters =
    values.category !== '' ||
    values.startDate !== '' ||
    values.endDate !== '' ||
    values.priceRanges.length > 0;

  function togglePriceRange(rangeId: string) {
    const exists = values.priceRanges.includes(rangeId);
    const next = exists
      ? values.priceRanges.filter((id) => id !== rangeId)
      : [...values.priceRanges, rangeId];
    onChange({ priceRanges: next });
  }

  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:sticky lg:top-24">
      <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-3.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Filter className="h-4 w-4 text-indigo-600" />
          Filters
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <div className="space-y-5">
        {/* Category */}
        <div>
          <label
            htmlFor="filter-category"
            className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500"
          >
            Category
          </label>
          <select
            id="filter-category"
            value={values.category}
            onChange={(e) => onChange({ category: e.target.value as EventCategory | '' })}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All Categories</option>
            {EVENT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {getCategoryMeta(category).label}
              </option>
            ))}
          </select>
        </div>

        {/* Price Range Checkboxes */}
        <div className="border-t border-slate-100 pt-4">
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Price Range
          </h3>
          <div className="space-y-2">
            {PRICE_RANGE_OPTIONS.map((option) => {
              const checked = values.priceRanges.includes(option.id);
              return (
                <label
                  key={option.id}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1.5 py-1 text-sm text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePriceRange(option.id)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className={checked ? 'font-medium text-slate-900' : ''}>
                    {option.label}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        {/* Date Range */}
        <div className="border-t border-slate-100 pt-4">
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Date Range
          </h3>
          <div className="space-y-2.5">
            <div>
              <label htmlFor="filter-start-date" className="mb-1 block text-xs text-slate-500">
                From Date
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={values.startDate}
                onChange={(e) => onChange({ startDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label htmlFor="filter-end-date" className="mb-1 block text-xs text-slate-500">
                To Date
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={values.endDate}
                onChange={(e) => onChange({ endDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>
        </div>
      </div>

      {validationError && (
        <p className="mt-4 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-600">
          {validationError}
        </p>
      )}
    </aside>
  );
}
