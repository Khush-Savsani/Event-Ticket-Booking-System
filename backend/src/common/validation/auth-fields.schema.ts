import { z } from 'zod';

export const trimmedNameSchema = z
  .string({ error: 'Name is required' })
  .trim()
  .min(1, 'Name must not be empty')
  .max(100, 'Name must not exceed 100 characters')
  .regex(/^\S+(?: \S+)*$/, 'Name must contain only single spaces between words.');

export const normalizedEmailSchema = z
  .string({ error: 'Email is required' })
  .trim()
  .toLowerCase()
  .pipe(z.email({ error: 'Invalid email format' }))
  .pipe(z.string().max(255, 'Email must not exceed 255 characters'));

export const strongPasswordSchema = z
  .string({ error: 'Password is required' })
  .min(8, 'Password length is inappropriate.')
  .max(128, 'Password length is inappropriate.')
  .refine(
    (value) =>
      value.trim().length > 0 &&
      /[A-Z]/.test(value) &&
      /[a-z]/.test(value) &&
      /\d/.test(value) &&
      /[^A-Za-z0-9\s]/.test(value),
    {
      message: 'Password does not meet the required security standards.',
    },
  );

export const nonEmptyPasswordSchema = z
  .string({ error: 'Password is required' })
  .min(1, 'Password must not be empty');

export const loginPasswordSchema = z
  .string({ error: 'Password is required' })
  .min(1, 'Password must not be empty')
  .refine((value) => !value.includes(' '), {
    message: 'Password must not contain spaces',
  });

export const otpSchema = z
  .string({ error: 'OTP is required' })
  .regex(/^\d{6}$/, 'OTP must be exactly 6 numeric digits');
