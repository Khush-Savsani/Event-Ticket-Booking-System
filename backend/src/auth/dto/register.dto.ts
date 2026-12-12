import { z } from 'zod';
import { registerSchema } from '@/auth/schemas/register.schema.js';

export type RegisterDto = z.infer<typeof registerSchema>;
export { registerSchema };
