import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';

interface OtpInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  disabled?: boolean;
  error?: string;
}

const OTP_LENGTH = 6;

export function OtpInput({ value, onChange, disabled = false, error }: OtpInputProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [inputHint, setInputHint] = useState<string | null>(null);

  const digits = Array.from({ length: OTP_LENGTH }, (_, idx) => value[idx] ?? '');

  function focusBox(index: number) {
    const target = inputRefs.current[index];
    if (target) {
      target.focus();
      target.select();
    }
  }

  function updateDigitAt(index: number, digit: string) {
    const next = [...digits];
    next[index] = digit;
    onChange(next.join(''));
  }

  function handleChange(index: number, raw: string) {
    if (disabled) {
      return;
    }

    if (raw === '') {
      setInputHint(null);
      updateDigitAt(index, '');
      return;
    }

    const cleaned = raw.replace(/\s+/g, '');
    if (!/^\d+$/.test(cleaned)) {
      setInputHint('Only numeric digits (0–9) are allowed.');
      return;
    }

    setInputHint(null);

    if (cleaned.length > 1) {
      const next = [...digits];
      let cursor = index;
      for (const ch of cleaned) {
        if (cursor >= OTP_LENGTH) {
          break;
        }
        next[cursor] = ch;
        cursor += 1;
      }
      onChange(next.join(''));
      focusBox(Math.min(cursor, OTP_LENGTH - 1));
      return;
    }

    updateDigitAt(index, cleaned);
    if (index < OTP_LENGTH - 1) {
      focusBox(index + 1);
    }
  }

  function handleKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (disabled) {
      return;
    }

    if (event.key === 'Backspace') {
      if (digits[index]) {
        event.preventDefault();
        setInputHint(null);
        updateDigitAt(index, '');
        return;
      }

      if (index > 0) {
        event.preventDefault();
        setInputHint(null);
        updateDigitAt(index - 1, '');
        focusBox(index - 1);
      }
      return;
    }

    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      focusBox(index - 1);
      return;
    }

    if (event.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      event.preventDefault();
      focusBox(index + 1);
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLInputElement>) {
    if (disabled) {
      return;
    }

    event.preventDefault();
    const pasted = event.clipboardData.getData('text').trim();

    if (!pasted) {
      return;
    }

    if (!/^\d+$/.test(pasted)) {
      setInputHint('Pasted OTP must contain only numeric digits (0–9).');
      return;
    }

    if (pasted.length > OTP_LENGTH) {
      setInputHint('OTP cannot exceed 6 digits.');
    } else {
      setInputHint(null);
    }

    const sliced = pasted.slice(0, OTP_LENGTH);
    const next = Array.from({ length: OTP_LENGTH }, (_, idx) => sliced[idx] ?? '');
    onChange(next.join(''));
    focusBox(Math.min(sliced.length, OTP_LENGTH - 1));
  }

  const displayedError = error ?? inputHint;

  return (
    <div>
      <div
        className="flex items-center justify-between gap-2 sm:gap-3"
        role="group"
        aria-label="6-digit verification code"
      >
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(el) => {
              inputRefs.current[index] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={index === 0 ? 'one-time-code' : 'off'}
            maxLength={1}
            value={digit}
            disabled={disabled}
            aria-label={`OTP digit ${index + 1} of ${OTP_LENGTH}`}
            onChange={(e) => handleChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            onPaste={handlePaste}
            className={`h-12 w-11 rounded-xl border bg-slate-900/80 text-center text-lg font-bold text-white transition-all focus:outline-none focus:ring-2 sm:h-14 sm:w-12 ${
              displayedError
                ? 'border-rose-500/80 focus:border-rose-400 focus:ring-rose-500/30'
                : 'border-slate-700 focus:border-violet-400 focus:ring-violet-500/30'
            } disabled:cursor-not-allowed disabled:opacity-50`}
          />
        ))}
      </div>
      {displayedError && (
        <p className="mt-2 text-xs font-medium text-rose-400">{displayedError}</p>
      )}
    </div>
  );
}
