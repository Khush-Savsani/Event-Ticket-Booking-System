import { z } from 'zod';
import { EventCategory } from '../../types/index.ts';

export const eventFilterFormSchema = z
  .object({
    name: z.string().trim().max(150).optional(),
    venue: z.string().trim().max(200).optional(),
    event_code: z.string().trim().toUpperCase().max(30).optional(),
    category: z.union([z.enum(EventCategory), z.literal('')]).optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    minPrice: z.string().optional(),
    maxPrice: z.string().optional(),
  })
  .refine(
    (data) => {
      if (!data.minPrice) return true;
      const num = Number(data.minPrice);
      return Number.isFinite(num) && num >= 0;
    },
    { message: 'Min price must be 0 or greater', path: ['minPrice'] },
  )
  .refine(
    (data) => {
      if (!data.maxPrice) return true;
      const num = Number(data.maxPrice);
      return Number.isFinite(num) && num >= 0;
    },
    { message: 'Max price must be 0 or greater', path: ['maxPrice'] },
  )
  .refine(
    (data) => {
      if (!data.minPrice || !data.maxPrice) return true;
      return Number(data.maxPrice) >= Number(data.minPrice);
    },
    { message: 'Max price must not be lower than min price', path: ['maxPrice'] },
  )
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true;
      return new Date(data.endDate).getTime() >= new Date(data.startDate).getTime();
    },
    { message: 'End date must not be earlier than start date', path: ['endDate'] },
  );
