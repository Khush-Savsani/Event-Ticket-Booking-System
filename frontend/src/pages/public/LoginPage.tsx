import { ArrowRight, Loader2, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { PasswordInput } from '../../components';
import {
  extractZodFieldErrors,
  loginFormSchema,
} from '../../features/auth';
import { useAuth, useToast } from '../../hooks';
import { ApiClientError } from '../../services';
import { UserRole } from '../../types';

interface LoginFieldErrors {
  email?: string;
  password?: string;
}

interface LoginLocationState {
  from?: { pathname?: string };
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fromPath = (location.state as LoginLocationState | null)?.from?.pathname;

  function clearFieldError(field: keyof LoginFieldErrors) {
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
    const parsed = loginFormSchema.safeParse({ email, password });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<LoginFieldErrors>(parsed.error));
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const profile = await login(parsed.data);
      showToast('Login successful.', 'success');

      if (profile.role === UserRole.ADMIN) {
        const target = fromPath && fromPath.startsWith('/admin') ? fromPath : '/admin/events';
        navigate(target, { replace: true });
        return;
      }

      const safeUserTarget = fromPath && !fromPath.startsWith('/admin') ? fromPath : '/';
      navigate(safeUserTarget, { replace: true });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
        showToast(error.message, 'error');
      } else if (error instanceof Error) {
        setFormError(error.message);
        showToast(error.message, 'error');
      } else {
        setFormError('Unable to sign in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-white">Welcome back</h2>
        <p className="mt-1.5 text-sm text-slate-400">
          Sign in to your verified EventPass account.
        </p>
      </div>

      {formError && (
        <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {formError}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-200">
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="login-email"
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
          id="login-password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clearFieldError('password');
          }}
          placeholder="Enter your password"
          error={fieldErrors.password}
        />

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-medium text-violet-400 hover:text-violet-300"
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-400/50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              Sign In
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 space-y-2 border-t border-slate-800 pt-5 text-center text-sm text-slate-400">
        <p>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-violet-400 hover:text-violet-300">
            Create one
          </Link>
        </p>
        <p>
          Have a verification code?{' '}
          <Link to="/verify-otp" className="font-medium text-indigo-400 hover:text-indigo-300">
            Verify your email
          </Link>
        </p>
      </div>
    </div>
  );
}
