import type { EventCategory } from '../types';
import { getCategoryMeta } from '../utils';

interface CategoryBadgeProps {
  category: EventCategory;
}

export function CategoryBadge({ category }: CategoryBadgeProps) {
  const { label, badgeClass } = getCategoryMeta(category);

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
    >
      {label}
    </span>
  );
}
