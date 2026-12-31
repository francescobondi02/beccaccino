import { useEffect, useRef } from "react";

const LENGTH = 6;

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  disabled?: boolean;
  invalid?: boolean;
}

// One real input, so the keyboard suggestion and paste of a mailed code work, drawn as six cells.
export default function OtpInput({ value, onChange, onComplete, disabled, invalid }: OtpInputProps) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);

  const change = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, LENGTH);
    onChange(digits);
    if (digits.length === LENGTH) onComplete(digits);
  };

  return (
    <div className="otp" data-invalid={invalid ? "" : undefined} onClick={() => input.current?.focus()}>
      <input
        ref={input}
        className="otp-native"
        data-testid="otp-input"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={LENGTH}
        aria-label="Codice di verifica di 6 cifre"
        value={value}
        disabled={disabled}
        onChange={(event) => change(event.target.value)}
      />
      <div className="otp-cells" aria-hidden="true">
        {Array.from({ length: LENGTH }, (_, index) => (
          <span key={index} className="otp-cell" data-filled={value[index] ? "" : undefined} data-active={index === Math.min(value.length, LENGTH - 1) && !disabled ? "" : undefined}>
            {value[index] ?? ""}
          </span>
        ))}
      </div>
    </div>
  );
}
