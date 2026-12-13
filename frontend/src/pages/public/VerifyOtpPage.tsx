import { Clock, Loader2, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { OtpInput } from '../../components';
import {
  extractZodFieldErrors,
  resendOtpFormSchema,
  verifyOtpFormSchema,
} from '../../features/auth';
import { useToast } from '../../hooks';
import { ApiClientError, authService } from '../../services';

const PENDING_OTP_STORAGE_KEY = 'eventpass_pending_otp';
const OTP_VALIDITY_MS = 59_000;

interface VerifyLocationState {
  email?: string;
  expiresAtMs?: number;
}

interface StoredPendingOtp {
  email?: string;
  expiresAtMs?: number;
}

interface VerifyFieldErrors {
  email?: string;
  otp?: string;
}

function loadInitialOtpContext(state: VerifyLocationState | null): {
  initialEmail: string;
  initialExpiresAtMs: number | null;
} {
  if (state?.email) {
    return {
      initialEmail: state.email,
      initialExpiresAtMs: typeof state.expiresAtMs === 'number' ? state.expiresAtMs : null,
    };
  }

  try {
    const raw = sessionStorage.getItem(PENDING_OTP_STORAGE_KEY);
    if (!raw) {
      return { initialEmail: '', initialExpiresAtMs: null };
    }
    const parsed = JSON.parse(raw) as StoredPendingOtp;
    return {
      initialEmail: typeof parsed.email === 'string' ? parsed.email : '',
      initialExpiresAtMs: typeof parsed.expiresAtMs === 'number' ? parsed.expiresAtMs : null,
    };
  } catch {
    return { initialEmail: '', initialExpiresAtMs: null };
  }
}

function computeRemainingSeconds(expiresAtMs: number | null): number {
  if (!expiresAtMs) {
    return 0;
  }
  return Math.max(0, Math.ceil((expiresAtMs - Date.now()) / 1000));
}

export function VerifyOtpPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const locationState = (location.state as VerifyLocationState | null) ?? null;
  const { initialEmail, initialExpiresAtMs } = loadInitialOtpContext(locationState);

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [expiresAtMs, setExpiresAtMs] = useState<number | null>(initialExpiresAtMs);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(() =>
    computeRemainingSeconds(initialExpiresAtMs),
  );
  const [fieldErrors, setFieldErrors] = useState<VerifyFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);

  useEffect(() => {
    if (!expiresAtMs) {
      return;
    }

    const timer = window.setInterval(() => {
      const next = computeRemainingSeconds(expiresAtMs);
      setRemainingSeconds(next);
      if (next === 0) {
        window.clearInterval(timer);
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [expiresAtMs]);

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isVerifying || otp.length !== 6) {
      return;
    }

    setFormError(null);
    const parsed = verifyOtpFormSchema.safeParse({ email, otp });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<VerifyFieldErrors>(parsed.error));
      return;
    }

    setFieldErrors({});
    setIsVerifying(true);

    try {
      const response = await authService.verifyOtp(parsed.data);
      sessionStorage.removeItem(PENDING_OTP_STORAGE_KEY);
      showToast(response.message, 'success');
      navigate('/login', { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
        showToast(error.message, 'error');
      } else {
        setFormError('Verification failed. Please try again.');
      }
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResend() {
    if (isResending || remainingSeconds > 0) {
      return;
    }

    setFormError(null);
    const parsed = resendOtpFormSchema.safeParse({ email });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<VerifyFieldErrors>(parsed.error));
      return;
    }

    setFieldErrors((prev) => ({ ...prev, email: undefined }));
    setIsResending(true);

    try {
      const response = await authService.resendOtp(parsed.data);
      const nextExpiresAtMs = Date.now() + OTP_VALIDITY_MS;

      setExpiresAtMs(nextExpiresAtMs);
      setRemainingSeconds(computeRemainingSeconds(nextExpiresAtMs));
      setOtp('');

      sessionStorage.setItem(
        PENDING_OTP_STORAGE_KEY,
        JSON.stringify({ email: parsed.data.email, expiresAtMs: nextExpiresAtMs }),
      );

      showToast(response.message, 'success');
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
        showToast(error.message, 'error');
      } else {
        setFormError('Unable to resend OTP right now.');
      }
    } finally {
      setIsResending(false);
    }
  }

  const formattedTime = `00:${String(remainingSeconds).padStart(2, '0')}`;

  return (
    <div>
      <div className="mb-6">
        <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-white">Verify your email</h2>
        <p className="mt-1.5 text-sm text-slate-400">
          Enter the 6-digit verification code sent to your email address.
        </p>
      </div>

      {formError && (
        <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {formError}
        </div>
      )}

      <form onSubmit={(e) => void handleVerify(e)} noValidate className="space-y-5">
        <div>
          <label htmlFor="verify-email" className="mb-1.5 block text-sm font-medium text-slate-200">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="verify-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => ({ ...prev, email: undefined }));
                }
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
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-slate-200">Verification Code</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                remainingSeconds > 0
                  ? 'bg-indigo-500/15 text-indigo-300'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {remainingSeconds > 0 ? `Expires in ${formattedTime}` : 'Ready to resend'}
            </span>
          </div>

          <OtpInput
            value={otp}
            onChange={(nextOtp) => {
              setOtp(nextOtp);
              if (fieldErrors.otp) {
                setFieldErrors((prev) => ({ ...prev, otp: undefined }));
              }
              if (formError) {
                setFormError(null);
              }
            }}
            disabled={isVerifying}
            error={fieldErrors.otp}
          />
        </div>

        <button
          type="submit"
          disabled={isVerifying || otp.length !== 6}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-400/50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isVerifying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying...
            </>
          ) : (
            'Verify Email'
          )}
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between border-t border-slate-800 pt-5 text-sm">
        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={isResending || remainingSeconds > 0}
          className="inline-flex items-center gap-1.5 font-semibold text-violet-400 transition-colors hover:text-violet-300 disabled:cursor-not-allowed disabled:text-slate-500"
        >
          <RefreshCw className={`h-4 w-4 ${isResending ? 'animate-spin' : ''}`} />
          {isResending ? 'Sending...' : 'Resend OTP'}
        </button>

        <Link to="/login" className="text-slate-400 hover:text-slate-200">
          Back to login
        </Link>
      </div>
    </div>
  );
}
