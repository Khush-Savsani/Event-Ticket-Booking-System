import { ArrowRight, Loader2, Mail, User as UserIcon } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PasswordInput } from '../../components';
import {
  extractZodFieldErrors,
  registerFormSchema,
} from '../../features/auth';
import { useToast } from '../../hooks';
import { ApiClientError, authService } from '../../services';

const PENDING_OTP_STORAGE_KEY = 'eventpass_pending_otp';
const OTP_VALIDITY_MS = 59_000;

interface RegisterFieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function clearFieldError(field: keyof RegisterFieldErrors) {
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
    const parsed = registerFormSchema.safeParse({ name, email, password });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<RegisterFieldErrors>(parsed.error));
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await authService.register(parsed.data);
      const expiresAtMs = Date.now() + OTP_VALIDITY_MS;

      sessionStorage.setItem(
        PENDING_OTP_STORAGE_KEY,
        JSON.stringify({ email: parsed.data.email, expiresAtMs }),
      );

      showToast(response.message, 'success');
      navigate('/verify-otp', {
        state: { email: parsed.data.email, expiresAtMs },
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        if (error.errors) {
          const nextErrors: RegisterFieldErrors = {};
          for (const item of error.errors) {
            if (item.field === 'name' || item.field === 'email' || item.field === 'password') {
              nextErrors[item.field] = item.message;
            }
          }
          setFieldErrors(nextErrors);
        }
        setFormError(error.message);
        showToast(error.message, 'error');
      } else {
        setFormError('Unable to complete registration. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-white">Create your account</h2>
        <p className="mt-1.5 text-sm text-slate-400">
          Join EventPass to discover and book upcoming live events.
        </p>
      </div>

      {formError && (
        <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {formError}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <div>
          <label htmlFor="register-name" className="mb-1.5 block text-sm font-medium text-slate-200">
            Full Name
          </label>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearFieldError('name');
              }}
              placeholder="John Doe"
              className={`w-full rounded-xl border bg-slate-900/70 py-2.5 pr-3.5 pl-10 text-sm text-white placeholder-slate-400 transition-colors focus:outline-none focus:ring-2 ${
                fieldErrors.name
                  ? 'border-rose-500/80 focus:border-rose-400 focus:ring-rose-500/30'
                  : 'border-slate-700 focus:border-violet-400 focus:ring-violet-500/30'
              }`}
            />
          </div>
          {fieldErrors.name && (
            <p className="mt-1.5 text-xs font-medium text-rose-400">{fieldErrors.name}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="mb-1.5 block text-sm font-medium text-slate-200"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="register-email"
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

        <PasswordInput
          id="register-password"
          label="Password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearFieldError('password');
          }}
          placeholder="Create a strong password"
          error={fieldErrors.password}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-400/50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            <>
              Create Account
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 space-y-2 border-t border-slate-800 pt-5 text-center text-sm text-slate-400">
        <p>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-violet-400 hover:text-violet-300">
            Sign in
          </Link>
        </p>
        <p>
          Need to verify an email?{' '}
          <Link to="/verify-otp" className="font-medium text-indigo-400 hover:text-indigo-300">
            Enter verification code
          </Link>
        </p>
      </div>
    </div>
  );
}
