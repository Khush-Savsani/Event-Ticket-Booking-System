import { z } from 'zod';
import { resendOtpSchema } from '@/auth/schemas/resend-otp.schema.js';

export type ResendOtpDto = z.infer<typeof resendOtpSchema>;
export { resendOtpSchema };
