import { ArrowLeft, Loader2, Mail, ShieldAlert } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { OtpInput, PasswordInput } from '../../components';
import {
  extractZodFieldErrors,
  resetPasswordFormSchema,
} from '../../features/auth';
import { useToast } from '../../hooks';
import { ApiClientError, authService } from '../../services';

interface ResetLocationState {
  email?: string;
}

interface ResetFieldErrors {
  email?: string;
  otp?: string;
  newPassword?: string;
}

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const initialEmail = (location.state as ResetLocationState | null)?.email ?? '';

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ResetFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function clearFieldError(field: keyof ResetFieldErrors) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    if (formError) {
      setFormError(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormError(null);
    const parsed = resetPasswordFormSchema.safeParse({ email, otp, newPassword });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<ResetFieldErrors>(parsed.error));
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await authService.resetPassword(parsed.data);
      showToast(response.message, 'success');
      navigate('/login', { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
        showToast(error.message, 'error');
      } else {
        setFormError('Unable to reset password. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-white">Reset password</h2>
        <p className="mt-1.5 text-sm text-slate-400">
          Enter your email, the 6-digit recovery OTP, and your new password.
        </p>
      </div>

      {formError && (
        <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {formError}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <div>
          <label htmlFor="reset-email" className="mb-1.5 block text-sm font-medium text-slate-200">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="reset-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError('email');
              }}
              placeholder="john@example.com"
              className={`w-full rounded-xl border bg-slate-900/70 py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                fieldErrors.email
                  ? 'border-rose-500/80 focus:border-rose-400 focus:ring-rose-500/30'
                  : 'border-slate-700 focus:border-violet-400 focus:ring-violet-500/30'
              }`}
            />
          </div>
          {fieldErrors.email && (
            <p className="mt-1.5 text-xs font-medium text-rose-400">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <span className="mb-2 block text-sm font-medium text-slate-200">
            Password Reset Code
          </span>
          <OtpInput
            value={otp}
            onChange={(nextOtp) => {
              setOtp(nextOtp);
              clearFieldError('otp');
            }}
            disabled={isSubmitting}
            error={fieldErrors.otp}
          />
        </div>

        <PasswordInput
          id="reset-new-password"
          label="New Password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            clearFieldError('newPassword');
          }}
          placeholder="Enter a strong new password"
          error={fieldErrors.newPassword}
        />

        <button
          type="submit"
          disabled={isSubmitting || otp.length !== 6}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-400/50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Resetting password...
            </>
          ) : (
            'Reset Password'
          )}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-5 text-sm">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-medium text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to login
        </Link>
        <Link to="/forgot-password" className="font-medium text-violet-400 hover:text-violet-300">
          Request new code
        </Link>
      </div>
    </div>
  );
}
