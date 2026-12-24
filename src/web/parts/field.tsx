import type { Bi } from '../../core/index.ts';
import { useText } from './shell.tsx';

export function Pick<T extends string>(p: {
  label: Bi;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const t = useText();
  return (
    <label class="field">
      <span>{t(p.label)}</span>
      <select value={p.value} onChange={(e) => p.onChange(e.currentTarget.value as T)}>
        {p.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** A number typed by a person. It stays text until it is used, so that half-typed values are not thrown away. */
export function Typed(p: {
  label: Bi;
  value: string;
  onInput: (v: string) => void;
  wrong?: string;
  name: string;
  /** Number pads on phones have no minus sign, so coordinates ask for the full keyboard. */
  signed?: boolean;
}) {
  const t = useText();
  return (
    <label class="field">
      <span>{t(p.label)}</span>
      <input
        type="text"
        inputMode={p.signed ? 'text' : 'decimal'}
        autoComplete="off"
        name={p.name}
        value={p.value}
        onInput={(e) => p.onInput(e.currentTarget.value)}
        aria-invalid={p.wrong ? true : undefined}
        aria-describedby={p.wrong ? `${p.name}-wrong` : undefined}
      />
      {p.wrong && (
        <span class="wrong" id={`${p.name}-wrong`}>
          {p.wrong}
        </span>
      )}
    </label>
  );
}
