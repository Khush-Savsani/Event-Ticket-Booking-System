import { z } from 'zod';
import { changePasswordSchema } from '@/users/schemas/change-password.schema.js';

export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
export { changePasswordSchema };
