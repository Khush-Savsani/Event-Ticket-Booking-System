import { z } from 'zod';
import { forgotPasswordSchema } from '@/auth/schemas/forgot-password.schema.js';

export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export { forgotPasswordSchema };
