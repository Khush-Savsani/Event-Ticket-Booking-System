import { z } from 'zod';
import {
  normalizedEmailSchema,
  otpSchema,
} from '@/common/validation/auth-fields.schema.js';

export const verifyOtpSchema = z.strictObject({
  email: normalizedEmailSchema,
  otp: otpSchema,
});
