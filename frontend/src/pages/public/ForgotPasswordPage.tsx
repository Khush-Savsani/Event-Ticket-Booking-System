import { ArrowLeft, KeyRound, Loader2, Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractZodFieldErrors, forgotPasswordFormSchema } from '../../features/auth';
import { useToast } from '../../hooks';
import { ApiClientError, authService } from '../../services';

interface ForgotFieldErrors {
  email?: string;
}

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [fieldErrors, setFieldErrors] = useState<ForgotFieldErrors>({});
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) {
      return;
    }

    setFormError(null);
    const parsed = forgotPasswordFormSchema.safeParse({ email });

    if (!parsed.success) {
      setFieldErrors(extractZodFieldErrors<ForgotFieldErrors>(parsed.error));
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await authService.forgotPassword(parsed.data);
      setSubmittedMessage(response.message);
      showToast(response.message, 'success');
      navigate('/reset-password', {
        state: { email: parsed.data.email },
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFormError(error.message);
        showToast(error.message, 'error');
      } else {
        setFormError('Unable to process request. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <div className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
          <KeyRound className="h-6 w-6" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-white">Forgot password?</h2>
        <p className="mt-1.5 text-sm text-slate-400">
          Enter your email and we&apos;ll send password recovery instructions if eligible.
        </p>
      </div>

      {formError && (
        <div className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {formError}
        </div>
      )}

      {submittedMessage && (
        <div className="mb-5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {submittedMessage}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="forgot-email"
            className="mb-1.5 block text-sm font-medium text-slate-200"
          >
            Email Address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldErrors.email) {
                  setFieldErrors({});
                }
                if (formError) {
                  setFormError(null);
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

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-400/50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Sending code...
            </>
          ) : (
            'Send Reset Code'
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
        <Link to="/reset-password" className="font-medium text-violet-400 hover:text-violet-300">
          Already have a code?
        </Link>
      </div>
    </div>
  );
}
