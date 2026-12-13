import { z } from 'zod';
import {
  nonEmptyPasswordSchema,
  strongPasswordSchema,
} from '@/common/validation/auth-fields.schema.js';

export const changePasswordSchema = z
  .strictObject({
    currentPassword: nonEmptyPasswordSchema,
    newPassword: strongPasswordSchema,
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from current password',
    path: ['newPassword'],
  });
