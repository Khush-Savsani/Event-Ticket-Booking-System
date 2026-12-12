import { z } from 'zod';
import {
  normalizedEmailSchema,
  strongPasswordSchema,
  trimmedNameSchema,
} from '@/common/validation/auth-fields.schema.js';

export const registerSchema = z.strictObject({
  name: trimmedNameSchema,
  email: normalizedEmailSchema,
  password: strongPasswordSchema,
});
