"use client";

import { useId, useState, type ChangeEvent, type ReactNode, type Ref } from "react";
import { AlertIcon, CheckIcon, EyeIcon, EyeOffIcon, Spinner } from "./icons";

/*
 * Form controls for the auth screens.
 * Sizes: controls are 44px high (touch target) with 16px text (no zoom on phones).
 * Labels are 12px, uppercase with letter spacing, which is the one place the house type rules allow 12px caps.
 */

const control =
  "block h-11 w-full rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900 placeholder:text-gray-500 transition-colors duration-200 hover:border-gray-700 focus-visible:border-primary-600 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary-600 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-500";
const controlError = "border-red-600 hover:border-red-700 focus-visible:border-red-600 focus-visible:outline-red-600";

const labelClass = "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-700";
/** The sign in card: sentence case labels at body size. */
const labelPlain = "mb-1 block text-base text-gray-900";

interface FieldShellProps {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
  labelAside?: ReactNode;
  large?: boolean;
}

function FieldShell({ id, label, optional, error, hint, children, labelAside, large }: FieldShellProps) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className={large ? labelPlain : labelClass}>
          {label}
          {optional && <span className="ml-1.5 text-sm font-normal normal-case tracking-normal text-gray-600">Optional</span>}
        </label>
        {labelAside}
      </div>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-gray-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-sm text-red-700">
          <AlertIcon className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

const describedBy = (id: string, error?: string, hint?: string) =>
  error ? `${id}-error` : hint ? `${id}-hint` : undefined;

interface TextFieldProps {
  label: string;
  name: string;
  type?: "text" | "email" | "tel" | "url" | "date";
  autoComplete?: string;
  inputMode?: "text" | "email" | "tel" | "numeric" | "decimal";
  placeholder?: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  hint?: string;
  optional?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** The larger sign in card look. */
  large?: boolean;
  ref?: Ref<HTMLInputElement>;
}

export function TextField({ label, name, type = "text", optional, error, hint, large, ref, ...rest }: TextFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} optional={optional} error={error} hint={hint} large={large}>
      <input
        {...rest}
        ref={ref}
        id={id}
        name={name}
        type={type}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${control} ${error ? controlError : ""}`}
      />
    </FieldShell>
  );
}

interface PasswordFieldProps {
  label: string;
  name: string;
  autoComplete: "current-password" | "new-password";
  placeholder?: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  error?: string;
  hint?: string;
  disabled?: boolean;
  /** Shown to the right of the label, for example a "Forgot password" link. */
  labelAside?: ReactNode;
  large?: boolean;
  ref?: Ref<HTMLInputElement>;
  children?: ReactNode;
}

export function PasswordField({ label, name, error, hint, labelAside, large, ref, children, ...rest }: PasswordFieldProps) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <FieldShell id={id} label={label} error={error} hint={hint} labelAside={labelAside} large={large}>
      <div className="relative">
        <input
          {...rest}
          ref={ref}
          id={id}
          name={name}
          type={show ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, error, hint)}
          className={`${control} pr-12 ${error ? controlError : ""}`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-gray-600 transition-colors hover:text-gray-900 active:text-primary-700"
        >
          {show ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>
      {children}
    </FieldShell>
  );
}

interface SelectFieldProps {
  label: string;
  name: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLSelectElement>) => void;
  error?: string;
  optional?: boolean;
  disabled?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLSelectElement>;
}

export function SelectField({ label, name, error, optional, children, ref, ...rest }: SelectFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} optional={optional} error={error}>
      <select
        {...rest}
        ref={ref}
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error)}
        className={`${control} ${error ? controlError : ""}`}
      >
        {children}
      </select>
    </FieldShell>
  );
}

interface CheckboxFieldProps {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** A real checkbox inside a 44px row, so the whole line is the touch target. */
export function CheckboxField({ label, checked, onChange, disabled }: CheckboxFieldProps) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-gray-700 select-none">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className="flex size-5 shrink-0 items-center justify-center rounded border border-gray-500 bg-white text-white transition-colors peer-checked:border-primary-700 peer-checked:bg-primary-700 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-600 peer-disabled:opacity-50"
      >
        {checked && <CheckIcon className="size-3.5" />}
      </span>
      {label}
    </label>
  );
}

interface ButtonProps {
  children: ReactNode;
  type?: "button" | "submit";
  variant?: "primary" | "secondary" | "dark" | "ghg";
  loading?: boolean;
  loadingLabel?: string;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

export function Button({
  children,
  type = "button",
  variant = "primary",
  loading,
  loadingLabel,
  disabled,
  onClick,
  className = "",
}: ButtonProps) {
  const look =
    variant === "primary"
      ? "bg-primary-700 text-white hover:bg-primary-900 active:bg-primary-900"
      : variant === "dark"
        ? "bg-primary-900 text-white hover:bg-primary-850 active:bg-primary-800"
        : variant === "ghg"
          ? "bg-ghg-700 text-white hover:bg-ghg-800 active:bg-ghg-800"
          : "border border-gray-500 bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200";
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`flex h-12 text-base w-full items-center justify-center gap-2 rounded-lg font-semibold transition duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${look} ${className}`}
    >
      {loading ? (
        <>
          <Spinner />
          {loadingLabel ?? children}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function Alert({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "success" }) {
  const look =
    tone === "error"
      ? "border-red-300 bg-red-50 text-red-800"
      : "border-emerald-300 bg-emerald-50 text-emerald-900";
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm ${look}`}>
      {tone === "error" ? <AlertIcon className="mt-0.5 size-4 shrink-0" /> : <CheckIcon className="mt-0.5 size-4 shrink-0" />}
      <p>{children}</p>
    </div>
  );
}

export const PASSWORD_RULES = [
  { test: (p: string) => p.length >= 8, label: "8 or more characters" },
  { test: (p: string) => /[A-Z]/.test(p), label: "an uppercase letter" },
  { test: (p: string) => /[a-z]/.test(p), label: "a lowercase letter" },
  { test: (p: string) => /[0-9]/.test(p), label: "a number" },
  { test: (p: string) => /[^A-Za-z0-9]/.test(p), label: "a symbol" },
] as const;

export const isStrongPassword = (p: string) => PASSWORD_RULES.every((r) => r.test(p));

/** Strength bar plus a text label (colour is never the only signal). */
export function StrengthMeter({ password }: { password: string }) {
  if (!password) return null;
  const score = PASSWORD_RULES.filter((r) => r.test(password)).length;
  const labels = ["", "Weak", "Weak", "Fair", "Good", "Strong"];
  const bar = ["", "bg-red-600", "bg-red-600", "bg-amber-500", "bg-emerald-500", "bg-emerald-700"];
  const missing = PASSWORD_RULES.filter((r) => !r.test(password)).map((r) => r.label);
  return (
    <div className="mt-2" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((n) => (
          <div key={n} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${n <= score ? bar[score] : "bg-gray-200"}`} />
        ))}
      </div>
      <p className="mt-1.5 text-sm text-gray-700">
        {labels[score]} password{missing.length > 0 && <span className="text-gray-600">. Add {missing.join(", ")}.</span>}
      </p>
    </div>
  );
}

interface TextAreaFieldProps {
  label: string;
  name: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLTextAreaElement>) => void;
  error?: string;
  optional?: boolean;
  hint?: string;
  rows?: number;
  disabled?: boolean;
}

export function TextAreaField({ label, name, error, optional, hint, rows = 3, ...rest }: TextAreaFieldProps) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} optional={optional} error={error} hint={hint}>
      <textarea
        {...rest}
        id={id}
        name={name}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, error, hint)}
        className={`${control} h-auto py-2 ${error ? controlError : ""}`}
      />
    </FieldShell>
  );
}
