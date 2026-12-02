"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

export function Submit({ children, className = "btn", pendingText = "Saving" }: { children: ReactNode; className?: string; pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} type="submit" disabled={pending} aria-disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}

/** A submit button that asks first. Used for deletes and other changes that are hard to undo. */
export function ConfirmSubmit({ children, message, className = "btn btn-danger btn-small" }: { children: ReactNode; message: string; className?: string }) {
  return (
    <button
      className={className}
      type="submit"
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

type Opt = { id: string; label: string } | string;
const optId = (o: Opt) => (typeof o === "string" ? o : o.id);
const optLabel = (o: Opt) => (typeof o === "string" ? o : o.label);

export function Field({
  name,
  label,
  error,
  hint,
  className,
  children,
}: {
  name: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={`f-${name}`}>{label}</label>
      {children}
      {hint && <span className="hint" id={`h-${name}`}>{hint}</span>}
      {error && (
        <span className="error" id={`e-${name}`} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

export function TextInput({
  name,
  label,
  defaultValue,
  error,
  hint,
  className,
  type = "text",
  required,
  placeholder,
  inputMode,
  list,
}: {
  name: string;
  label: string;
  defaultValue?: string | number | null;
  error?: string;
  hint?: ReactNode;
  className?: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
  inputMode?: "decimal" | "numeric" | "text";
  list?: string;
}) {
  return (
    <Field name={name} label={label} error={error} hint={hint} className={className}>
      <input
        id={`f-${name}`}
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        required={required}
        placeholder={placeholder}
        inputMode={inputMode}
        list={list}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hint && `h-${name}`, error && `e-${name}`].filter(Boolean).join(" ") || undefined}
      />
    </Field>
  );
}

export function TextArea({ name, label, defaultValue, error, hint, className, rows = 3 }: { name: string; label: string; defaultValue?: string | null; error?: string; hint?: ReactNode; className?: string; rows?: number }) {
  return (
    <Field name={name} label={label} error={error} hint={hint} className={className}>
      <textarea id={`f-${name}`} name={name} rows={rows} defaultValue={defaultValue ?? ""} aria-invalid={error ? true : undefined} />
    </Field>
  );
}

export function Select({
  name,
  label,
  options,
  defaultValue,
  error,
  hint,
  className,
  blank,
  onChange,
}: {
  name: string;
  label: string;
  options: readonly Opt[];
  defaultValue?: string | null;
  error?: string;
  hint?: ReactNode;
  className?: string;
  blank?: string;
  onChange?: (v: string) => void;
}) {
  return (
    <Field name={name} label={label} error={error} hint={hint} className={className}>
      <select
        id={`f-${name}`}
        name={name}
        defaultValue={defaultValue ?? ""}
        aria-invalid={error ? true : undefined}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
      >
        {blank !== undefined && <option value="">{blank}</option>}
        {options.map((o) => (
          <option key={optId(o)} value={optId(o)}>
            {optLabel(o)}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function FormMessage({ state }: { state?: { ok?: boolean; message?: string } }) {
  if (!state?.message) return null;
  return (
    <div className={`form-message${state.ok ? "" : " error"}`} role={state.ok ? "status" : "alert"}>
      {state.message}
    </div>
  );
}
