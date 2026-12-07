import type { ReactNode } from "react";
import { STAGE_LABELS, STATUS_LABELS, type ProjectStatus, type Stage } from "@/lib/jv";

export const formatDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Not set");

export function PageHeading({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">{title}</h1>
        {children && <p className="mt-1 max-w-2xl text-base text-gray-700">{children}</p>}
      </div>
      {action}
    </div>
  );
}

/** White surface with a header row. The header is a tone change plus a divider that does a job: it separates the title from scrolling content. */
export function Panel({ eyebrow, title, right, children }: { eyebrow?: string; title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-lg bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-canvas px-5 py-3">
        <div className="min-w-0">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-widest text-primary-600">{eyebrow}</p>}
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function Tile({ label, value, note }: { label: string; value: string | number; note: string }) {
  return (
    <div className="rounded-lg bg-white p-5">
      <p className="text-xs font-semibold uppercase tracking-widest text-primary-600">{label}</p>
      <p className="mt-2 text-3xl font-semibold tabular-nums text-gray-900">{value}</p>
      <p className="mt-1 text-sm text-gray-700">{note}</p>
    </div>
  );
}

/** Colour is never the only signal: the label is always printed. */
const CHIP: Record<ProjectStatus, string> = {
  draft: "bg-gray-100 text-gray-900",
  submitted: "bg-blue-50 text-blue-900",
  in_review: "bg-blue-50 text-blue-900",
  returned: "bg-amber-50 text-amber-900",
  reviewed: "bg-teal-50 text-teal-900",
  signed_off: "bg-emerald-50 text-emerald-900",
  complete: "bg-emerald-50 text-emerald-900",
  merged: "bg-emerald-50 text-emerald-900",
};

export function StatusChip({ status }: { status: ProjectStatus }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold ${CHIP[status] ?? "bg-gray-100 text-gray-900"}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}

/** Where a project stands in the template workflow. The label is always printed, so colour is never the only signal. */
export function StageChip({ stage }: { stage: Stage }) {
  return <span className="inline-block whitespace-nowrap rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-900">{STAGE_LABELS[stage]}</span>;
}

/** A plain figure tile, as on the framework dashboard. */
export function Figure({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-white p-5">
      <p className="text-base text-gray-900">{label}</p>
      <p className="mt-1 text-4xl font-semibold tabular-nums text-gray-900">{value}</p>
    </div>
  );
}

/** How many projects fed an engine, as a bar with the count printed beside it. */
export function CoverageBar({ name, count, total }: { name: string; count: number; total: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((count / total) * 100)) : 0;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="text-base text-gray-900">{name}</span>
        <span className="tabular-nums text-base text-gray-900">
          {count}/{total}
        </span>
      </div>
      <div role="progressbar" aria-label={`${name}: ${count} of ${total} projects`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={count} className="h-2.5 rounded-full bg-gray-200">
        <div className="h-2.5 rounded-full bg-primary-800" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
