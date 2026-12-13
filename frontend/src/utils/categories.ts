import { EventCategory } from '../types/index.ts';

export interface CategoryMeta {
  label: string;
  badgeClass: string;
}

export const EVENT_CATEGORIES: readonly EventCategory[] = Object.values(EventCategory);

export const CATEGORY_META: Record<EventCategory, CategoryMeta> = {
  [EventCategory.CONCERT]: {
    label: 'Concert',
    badgeClass: 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
  },
  [EventCategory.CONFERENCE]: {
    label: 'Conference',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  [EventCategory.SPORTS]: {
    label: 'Sports',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  [EventCategory.THEATRE]: {
    label: 'Theatre',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  [EventCategory.WORKSHOP]: {
    label: 'Workshop',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  [EventCategory.FESTIVAL]: {
    label: 'Festival',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  [EventCategory.OTHER]: {
    label: 'Other',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
};

export function getCategoryMeta(category: EventCategory): CategoryMeta {
  return CATEGORY_META[category] ?? CATEGORY_META[EventCategory.OTHER];
}
