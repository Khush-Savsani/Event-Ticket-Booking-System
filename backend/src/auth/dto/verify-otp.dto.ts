import { z } from 'zod';
import { verifyOtpSchema } from '@/auth/schemas/verify-otp.schema.js';

export type VerifyOtpDto = z.infer<typeof verifyOtpSchema>;
export { verifyOtpSchema };
