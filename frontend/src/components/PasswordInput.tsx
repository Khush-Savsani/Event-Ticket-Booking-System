import { Eye, EyeOff } from 'lucide-react';
import { useState, type InputHTMLAttributes } from 'react';

interface PasswordInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  id: string;
  label: string;
  error?: string;
  variant?: 'dark' | 'light';
}

export function PasswordInput({
  id,
  label,
  error,
  variant = 'dark',
  className = '',
  ...props
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  const labelClass =
    variant === 'light'
      ? 'mb-1.5 block text-sm font-medium text-slate-700'
      : 'mb-1.5 block text-sm font-medium text-slate-200';

  const inputBaseClass =
    variant === 'light'
      ? 'bg-white text-slate-900 placeholder-slate-400'
      : 'bg-slate-900/70 text-white placeholder-slate-400';

  const borderClass = error
    ? 'border-rose-500/80 focus:border-rose-400 focus:ring-rose-500/30'
    : variant === 'light'
      ? 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
      : 'border-slate-700 focus:border-violet-400 focus:ring-violet-500/30';

  const buttonClass =
    variant === 'light'
      ? 'text-slate-400 hover:text-slate-700'
      : 'text-slate-400 hover:text-slate-200';

  const errorClass =
    variant === 'light'
      ? 'mt-1.5 text-xs font-medium text-rose-600'
      : 'mt-1.5 text-xs font-medium text-rose-400';

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          className={`w-full rounded-xl border px-3.5 py-2.5 pr-11 text-sm transition-colors focus:outline-none focus:ring-2 ${inputBaseClass} ${borderClass} ${className}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          className={`absolute inset-y-0 right-0 flex items-center px-3 transition-colors ${buttonClass}`}
          aria-label={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className={errorClass}>{error}</p>}
    </div>
  );
}
