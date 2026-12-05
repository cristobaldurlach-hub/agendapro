import { useEffect, useId, useState } from 'react';
import { formatInput, parseAmount } from '../lib/money';

interface Props {
  value: string;
  onChange: (v: string) => void;
  currency?: 'ARS' | 'USD';
  label?: string;
  placeholder?: string;
  ariaLabel?: string;
  testId?: string;
  invalid?: boolean;
}

/**
 * Campo de importe: se puede escribir "1.800.000", "27.611,84" o "5.68".
 * Al salir del campo se muestra en formato argentino. Nunca acepta negativos.
 */
export function MoneyInput({ value, onChange, currency = 'ARS', label, placeholder = '0', ariaLabel, testId, invalid }: Props) {
  const [text, setText] = useState(formatInput(value));
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState('');
  const id = useId();

  useEffect(() => {
    if (!focused) setText(formatInput(value));
  }, [value, focused]);

  const commit = (raw: string) => {
    const r = parseAmount(raw);
    if (!r.ok) { setError(r.error); return; }
    setError('');
    if (r.value !== value) onChange(r.value);
    setText(formatInput(r.value));
  };

  return (
    <div className="field">
      {label && <label htmlFor={id}>{label}</label>}
      <div className={'money' + (error || invalid ? ' money--error' : '')}>
        <span className="money__cur">{currency === 'ARS' ? '$' : 'USD'}</span>
        <input
          id={id}
          data-testid={testId}
          aria-label={ariaLabel ?? label}
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="next"
          placeholder={placeholder}
          value={text}
          onFocus={(e) => { setFocused(true); requestAnimationFrame(() => e.target.select()); }}
          onChange={(e) => { setText(e.target.value); if (error) setError(''); }}
          onBlur={() => {
            setFocused(false);
            commit(text);
          }}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        />
      </div>
      {error && <div className="field__error" role="alert">{error}</div>}
    </div>
  );
}
