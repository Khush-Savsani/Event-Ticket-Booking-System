import { z } from 'zod';
import { updateProfileSchema } from '@/users/schemas/update-profile.schema.js';

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
export { updateProfileSchema };
