export const AUTH_MESSAGES = {
  REGISTER_GENERIC:
    'If this email address is eligible for registration, verification instructions will be sent.',
  RESEND_OTP_GENERIC: 'If this email address requires verification, an OTP will be sent.',
  EMAIL_VERIFIED_SUCCESS: 'Email verification successful.',
  VERIFY_OTP_INVALID: 'Invalid or expired verification code.',
  OTP_EMAIL_DELIVERY_FAILED:
    'Unable to send verification instructions right now. Please try again later.',
  LOGIN_SUCCESS: 'Login successful.',
  INVALID_CREDENTIALS: 'Invalid email or password.',
  REFRESH_SUCCESS: 'Token refreshed successfully.',
  LOGOUT_SUCCESS: 'Logout successful.',
  UNAUTHORIZED: 'Unauthorized.',
  FORBIDDEN: 'Forbidden resource.',
  FORGOT_PASSWORD_GENERIC:
    'If an account is eligible for password recovery, password reset instructions will be sent.',
  RESET_PASSWORD_SUCCESS:
    'Password reset successfully. Please log in with your new password.',
  RESET_PASSWORD_OTP_INVALID: 'Invalid or expired password reset code.',
  PASSWORD_RESET_EMAIL_DELIVERY_FAILED:
    'Unable to send password reset instructions right now. Please try again later.',
} as const;
