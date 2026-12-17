"use client";

import { useState, type ReactNode } from "react";
import { Button, SelectField } from "@/components/ui/form";
import { ghg, type Issue } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { useGhg } from "./GhgContext";

export function PageTitle({ eyebrow, title, children, action }: { eyebrow?: string; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="text-sm text-gray-700">{eyebrow}</p>}
        <h1 className="text-2xl font-semibold leading-tight tracking-tight text-gray-900">{title}</h1>
        {children && <p className="mt-1 max-w-2xl text-base text-gray-700 sm:text-sm">{children}</p>}
      </div>
      {action}
    </div>
  );
}

/** The same panel as the Impact Driver dashboard: a white surface with a header band that carries the title. */
export function Card({ title, hint, children }: { title?: string; hint?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="mb-4 overflow-hidden rounded-lg bg-white">
      {title && (
        <div className="border-b border-gray-200 bg-canvas px-4 py-3 sm:px-5">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        </div>
      )}
      <div className="p-4 sm:p-5">
        {hint && <p className="mb-4 text-sm text-gray-700">{hint}</p>}
        {children}
      </div>
    </section>
  );
}

/** A figure tile, as on the Impact Driver framework dashboard: plain label, large number. */
export function Tile({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-lg bg-white p-4">
      <p className="text-sm text-gray-700">{label}</p>
      <p className="mt-1 text-3xl font-semibold leading-tight tracking-tight tabular-nums text-gray-900">{value}</p>
      {note && <p className="mt-2 text-sm leading-snug text-gray-700">{note}</p>}
    </div>
  );
}

/** A heading that sits above its content, as the sections of the framework dashboard do. */
export function Section({ title, id, right, children }: { title: string; id: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-semibold leading-tight text-gray-900">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

const PILL: Record<string, string> = {
  complete: "bg-ghg-50 text-ghg-800",
  in_progress: "bg-amber-50 text-amber-900",
  not_started: "bg-gray-100 text-gray-900",
};
const PILL_LABEL: Record<string, string> = { complete: "Complete", in_progress: "In progress", not_started: "Not started" };

/** The label is always printed, so colour is never the only signal. */
export function StatusPill({ status }: { status: string }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${PILL[status] ?? PILL.not_started}`}>{PILL_LABEL[status] ?? status}</span>;
}

/** A row of choices where exactly one may be picked, as a group of buttons. Used for the evidence tag. */
export function ChipChoice({ label, value, onChange, options, disabled }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(on ? "" : o.value)}
            className={`min-h-11 rounded-full border px-4 text-base transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
              on ? "border-ghg-700 bg-ghg-50 font-semibold text-ghg-800" : "border-gray-500 bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** What the server found. Errors stop a save and sit by their field; warnings are listed with the clause behind them. */
export function IssueList({ issues }: { issues: Issue[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (issues.length === 0) return null;
  return (
    <ul className="space-y-2">
      {issues.map((i, n) => {
        const key = `${i.field}-${n}`;
        const error = i.severity === "error";
        return (
          <li key={key} className={`rounded-lg px-4 py-3 text-base ${error ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-950"}`}>
            <p>
              <span className="font-semibold">{error ? "Fix: " : "Check: "}</span>
              {i.message}
            </p>
            <button type="button" onClick={() => setOpen(open === key ? null : key)} aria-expanded={open === key} className="mt-1 inline-flex min-h-11 items-center text-sm underline underline-offset-2">
              {open === key ? "Hide the reason" : "Why?"}
            </button>
            {open === key && <p className="text-sm">From: {i.clause}</p>}
          </li>
        );
      })}
    </ul>
  );
}

/** The messages for one field from a failed save, to show under the field. */
export const errorFor = (issues: Issue[], field: string) => issues.find((i) => i.severity === "error" && i.field === field)?.message;

/** Shown when the account can look but not change. */
export function ReadOnlyNotice() {
  const { canWrite } = useGhg();
  if (canWrite) return null;
  return <p className="mb-4 rounded-lg bg-white px-4 py-3 text-base text-gray-700">You can look at this information but not change it. Your role for this company is read-only.</p>;
}

const MONTH_RANGE = ["Jan to Mar", "Apr to Jun", "Jul to Sep", "Oct to Dec"];

/** The year and quarter every filing screen works on. */
export function QuarterPicker({ year, quarter, onChange }: { year: number; quarter: number; onChange: (year: number, quarter: number) => void }) {
  return (
    <div className="mb-6 grid max-w-xl grid-cols-5 gap-4">
      <div className="col-span-3">
        <SelectField label="Quarter" name="quarter" value={String(quarter)} onChange={(e) => onChange(year, Number(e.target.value))}>
          {[1, 2, 3, 4].map((q) => (
            <option key={q} value={q}>
              Q{q}: {MONTH_RANGE[q - 1]}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="col-span-2">
        <SelectField label="Year" name="year" value={String(year)} onChange={(e) => onChange(Number(e.target.value), quarter)}>
          {Array.from({ length: 9 }, (_, i) => 2022 + i).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </SelectField>
      </div>
    </div>
  );
}

/** The quarter people are most likely working on: the one that has just finished, or the current one. */
export function defaultQuarter() {
  const now = new Date();
  return { year: now.getFullYear(), quarter: Math.floor(now.getMonth() / 3) + 1 };
}

/** Fetches a file from the server with the person's sign-in and saves it. Shows the reason if it fails. */
export function FileButton({ path, label, variant = "secondary", disabled }: { path: string; label: string; variant?: "ghg" | "secondary"; disabled?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function go() {
    const token = getToken();
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const { blob, name } = await ghg.fetchFile(token, path);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <Button variant={variant} onClick={go} loading={busy} loadingLabel="Preparing" disabled={disabled}>{label}</Button>
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-white p-4 text-base text-gray-700">{children}</p>;
}
