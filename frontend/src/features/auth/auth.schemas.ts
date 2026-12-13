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

export const loginPasswordSchema = z
  .string({ error: 'Password is required' })
  .min(1, 'Password must not be empty')
  .refine((value) => !value.includes(' '), {
    message: 'Password must not contain spaces',
  });

export const otpCodeSchema = z
  .string({ error: 'OTP is required' })
  .regex(/^\d{6}$/, 'OTP must be exactly 6 numeric digits');

export const registerFormSchema = z.strictObject({
  name: trimmedNameSchema,
  email: normalizedEmailSchema,
  password: strongPasswordSchema,
});

export const verifyOtpFormSchema = z.strictObject({
  email: normalizedEmailSchema,
  otp: otpCodeSchema,
});

export const resendOtpFormSchema = z.strictObject({
  email: normalizedEmailSchema,
});

export const loginFormSchema = z.strictObject({
  email: normalizedEmailSchema,
  password: loginPasswordSchema,
});

export const forgotPasswordFormSchema = z.strictObject({
  email: normalizedEmailSchema,
});

export const resetPasswordFormSchema = z.strictObject({
  email: normalizedEmailSchema,
  otp: otpCodeSchema,
  newPassword: strongPasswordSchema,
});

export function extractZodFieldErrors<T extends object>(
  error: z.ZodError,
): Partial<Record<keyof T, string>> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !fieldErrors[key]) {
      fieldErrors[key] = issue.message;
    }
  }
  return fieldErrors as Partial<Record<keyof T, string>>;
}
