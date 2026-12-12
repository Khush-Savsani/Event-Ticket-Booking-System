import { z } from 'zod';
import { resetPasswordSchema } from '@/auth/schemas/reset-password.schema.js';

export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export { resetPasswordSchema };
