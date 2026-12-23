import { useId, useLayoutEffect, useRef } from 'react';
import { formatNumber } from '../domain/format.js';

const MAX_DIGITS = 10;
const digitsIn = (text) => text.replace(/\D/g, '');

export function Field({ label, hint, ...input }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...input} />
      {hint && <p id={`${id}-hint`} className="muted">{hint}</p>}
    </div>
  );
}

// Montant entier, espacé pendant la frappe, curseur gardé à sa place.
export function MoneyField({ label, value, onChange, large = false, ...rest }) {
  const id = useId();
  const input = useRef(null);
  const caret = useRef(null);
  const text = value ? formatNumber(value) : '';

  useLayoutEffect(() => {
    if (caret.current === null) return;
    let position = 0;
    for (let seen = 0; position < text.length && seen < caret.current; position += 1) {
      if (/\d/.test(text[position])) seen += 1;
    }
    input.current.setSelectionRange(position, position);
    caret.current = null;
  });

  const handleChange = (event) => {
    const { value: typed, selectionStart } = event.target;
    caret.current = digitsIn(typed.slice(0, selectionStart)).length;
    onChange(Number(digitsIn(typed).slice(0, MAX_DIGITS)));
  };
  return (
    <div className={large ? 'field amount' : 'field'}>
      <label htmlFor={id}>{label}</label>
      <div className="money">
        <input
          ref={input}
          id={id}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={text}
          onChange={handleChange}
          {...rest}
        />
        <span aria-hidden="true">FCFA</span>
      </div>
    </div>
  );
}

export function Chips({ label, options, value, onChange }) {
  const name = useId();
  return (
    <fieldset className="field">
      <legend>{label}</legend>
      <div className="chips">
        {options.map((option) => (
          <label key={option.id}>
            <input
              type="radio"
              name={name}
              checked={option.id === value}
              onChange={() => onChange(option.id)}
            />
            <span>{option.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Segmented({ label, options, value, onChange }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  );
}

export function Checkbox({ checked, onChange, children }) {
  return (
    <label className="checkbox">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export const FormError = ({ children }) => (
  <p className="form-error" role="alert">
    {children}
  </p>
);
