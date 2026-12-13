import { z } from 'zod';
import {
  loginPasswordSchema,
  normalizedEmailSchema,
} from '@/common/validation/auth-fields.schema.js';

export const loginSchema = z.strictObject({
  email: normalizedEmailSchema,
  password: loginPasswordSchema,
});
