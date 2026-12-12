import { z } from 'zod';
import { trimmedNameSchema } from '@/common/validation/auth-fields.schema.js';

export const updateProfileSchema = z.strictObject({
  name: trimmedNameSchema,
});
