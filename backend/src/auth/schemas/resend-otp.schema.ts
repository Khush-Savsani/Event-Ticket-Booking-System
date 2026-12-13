import { z } from 'zod';
import { normalizedEmailSchema } from '@/common/validation/auth-fields.schema.js';

export const resendOtpSchema = z.strictObject({
  email: normalizedEmailSchema,
});
