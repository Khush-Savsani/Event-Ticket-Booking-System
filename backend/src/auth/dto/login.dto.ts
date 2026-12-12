import { z } from 'zod';
import { loginSchema } from '@/auth/schemas/login.schema.js';

export type LoginDto = z.infer<typeof loginSchema>;
export { loginSchema };
