import { z } from 'zod';
import {
  normalizedEmailSchema,
  otpSchema,
  strongPasswordSchema,
} from '@/common/validation/auth-fields.schema.js';

export const resetPasswordSchema = z.strictObject({
  email: normalizedEmailSchema,
  otp: otpSchema,
  newPassword: strongPasswordSchema,
});
