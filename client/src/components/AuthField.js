import React, { useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { FieldError } from './ui';

// Labelled glass input with a leading icon, inline error / valid states and a
// show-password toggle for password fields.
const AuthField = ({
  id,
  label,
  icon: Icon,
  type = 'text',
  error,
  valid = false,
  hint,
  ...inputProps
}) => {
  const [visible, setVisible] = useState(false);
  const isPassword = type === 'password';

  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <div className="relative">
        {Icon && (
          <Icon
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-mute"
          />
        )}
        <input
          id={id}
          type={isPassword && visible ? 'text' : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`input ${Icon ? 'pl-10' : ''} ${isPassword || valid ? 'pr-11' : ''}`}
          {...inputProps}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-mute transition hover:text-ink"
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        ) : (
          valid &&
          !error && (
            <Check
              size={16}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ok"
            />
          )
        )}
      </div>
      <div id={`${id}-error`}>
        <FieldError message={error} />
      </div>
      {!error && hint}
    </div>
  );
};

export default AuthField;
