"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Alert, Button, CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { Loaded, type Resource } from "@/components/dashboard/resource";
import { formatDate, formatDateTime, UecsFailure, words, type FieldMeta, type Page, type Row } from "@/lib/uecs";
import { useUecs } from "./UecsContext";

export { Loaded };
import { Card } from "@/components/ghg/ui";
export { Card, Empty, PageTitle, Section, Tile } from "@/components/ghg/ui";

const message = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");

/** Loads when the screen opens, and again on reload(). `load` may close over anything: it re-runs when `deps` change. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const { org } = useUecs();
  const [state, setState] = useState<Resource<T>>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([org?.id, ...deps.map((d) => (typeof d === "object" || typeof d === "function" ? null : d))]);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await load();
        if (!cancelled) setState({ kind: "ok", data });
      } catch (e) {
        if (!cancelled) setState({ kind: "error", message: message(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
    // The load function is a new closure every render by design. The key says when the inputs really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return [state, reload] as const;
}

// ---------------------------------------------------------------- small pieces

const GOOD = new Set(["compliant", "acknowledged", "completed", "approved", "closed", "active", "satisfied", "verified", "responded", "applicable", "valid", "clean"]);
const BAD = new Set(["overdue", "non_compliant", "expired", "revoked", "rejected", "suspended", "cancelled", "partially_compliant", "query_received", "renewal_due"]);
const WARN = new Set(["in_progress", "awaiting_evidence", "awaiting_review", "awaiting_verification", "in_review", "internal_review", "renewal_in_progress", "pending_review", "pending", "reopened", "under_investigation", "actions_in_progress", "open", "returned", "draft"]);

/** The label is always printed, so colour is never the only signal. */
export function Pill({ status, label }: { status: string; label?: string }) {
  const tone = BAD.has(status) ? "bg-red-50 text-red-900" : GOOD.has(status) ? "bg-emerald-50 text-emerald-900" : WARN.has(status) ? "bg-amber-50 text-amber-900" : "bg-gray-100 text-gray-900";
  return <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${tone}`}>{label ?? words(status)}</span>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: ReactNode }) {
  return <p className={`mb-4 rounded-lg px-4 py-3 text-base ${tone === "warn" ? "bg-amber-50 text-amber-950" : "bg-blue-50 text-blue-950"}`}>{children}</p>;
}

/** Fetches a file with the person's sign-in and saves it. Shows the reason if it fails. */
export function FileButton({ path, label, variant = "secondary", root = false }: { path: string; label: string; variant?: "primary" | "secondary"; root?: boolean }) {
  const { api } = useUecs();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function go() {
    setBusy(true);
    setError("");
    try {
      const { blob, name } = await (root ? api.root.file(path) : api.file(path));
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <Button variant={variant} onClick={go} loading={busy} loadingLabel="Preparing">
        {label}
      </Button>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}

export interface HeadCell {
  label: string;
  /** Set when the column can be sorted: how it is sorted now. */
  sort?: "ascending" | "descending" | "none";
  onSort?: () => void;
}

export function Table({ caption, head, children }: { caption: string; head: (string | HeadCell)[]; children: ReactNode }) {
  return (
    <div tabIndex={0} className="overflow-x-auto rounded-lg bg-white focus-visible:outline-2 focus-visible:outline-primary-700">
      <table className="w-full min-w-2xl text-left text-base">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-gray-200 text-sm text-gray-700">
            {head.map((h, i) => {
              const cell = typeof h === "string" ? { label: h } : h;
              return (
                <th key={i} scope="col" aria-sort={cell.onSort ? (cell.sort ?? "none") : undefined} className="px-4 py-3 font-normal">
                  {cell.onSort ? (
                    <button type="button" onClick={cell.onSort} className="-mx-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900">
                      {cell.label}
                      <span aria-hidden="true" className="w-3 text-xs">{cell.sort === "ascending" ? "▲" : cell.sort === "descending" ? "▼" : ""}</span>
                      <span className="sr-only">{cell.sort === "ascending" ? ", sorted ascending. Select to sort descending" : cell.sort === "descending" ? ", sorted descending. Select to sort ascending" : ", not sorted. Select to sort"}</span>
                    </button>
                  ) : (
                    cell.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ children, strong, className = "" }: { children?: ReactNode; strong?: boolean; className?: string }) => <td className={`px-4 py-3 align-top ${strong ? "font-semibold text-gray-900" : "text-gray-900"} ${className}`}>{children}</td>;

export function Pager({ total, limit, offset, onChange }: { total: number; limit: number; offset: number; onChange: (offset: number) => void }) {
  if (total <= limit) return null;
  return (
    <div className="mt-3 flex items-center justify-between gap-3 text-sm text-gray-700">
      <span>
        {offset + 1} to {Math.min(offset + limit, total)} of {total}
      </span>
      <div className="flex gap-2">
        <button type="button" disabled={offset === 0} onClick={() => onChange(Math.max(offset - limit, 0))} className="min-h-11 rounded-lg border border-gray-500 bg-white px-4 font-semibold text-gray-900 hover:bg-gray-100 disabled:opacity-50">
          Previous
        </button>
        <button type="button" disabled={offset + limit >= total} onClick={() => onChange(offset + limit)} className="min-h-11 rounded-lg border border-gray-500 bg-white px-4 font-semibold text-gray-900 hover:bg-gray-100 disabled:opacity-50">
          Next
        </button>
      </div>
    </div>
  );
}

/** A search box with a small row of choices that filter a list. */
export function SearchBar({ value, onChange, placeholder = "Search" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <input id={id} type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-11 w-full rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900 placeholder:text-gray-600 sm:w-72" />
    </div>
  );
}
export function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-11 rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900">
        <option value="">{label}: all</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Timeline({ history }: { history: { from?: string | null; to: string; note?: string | null; at: string; byLabel?: string | null }[] }) {
  if (!history?.length) return <p className="text-base text-gray-700">Nothing recorded yet.</p>;
  return (
    <ol className="space-y-3">
      {history.map((h, i) => (
        <li key={i} className="text-base text-gray-900">
          <span className="font-semibold">{words(h.to)}</span>
          <span className="text-gray-700">
            {" "}
            on {formatDateTime(h.at)}
            {h.byLabel ? ` by ${h.byLabel}` : ""}
          </span>
          {h.note && <p className="mt-0.5 text-gray-800">{h.note}</p>}
        </li>
      ))}
    </ol>
  );
}

// ---------------------------------------------------------------- forms driven by the server's field list

type Choice = { value: string; label: string };

/** The choices for a link field: records of the same organisation, the organisation's people, or a shared list. */
function useChoices(field: FieldMeta) {
  const { api } = useUecs();
  const [choices, setChoices] = useState<Choice[] | null>(field.type === "enum" ? (field.options ?? []) : null);
  useEffect(() => {
    if (field.type === "enum") return;
    let off = false;
    (async () => {
      try {
        let list: Choice[] = [];
        if (field.type === "member") {
          const m = await api.get<{ id: string; fullName: string | null; email: string; status: string }[]>("/members");
          list = m.filter((x) => x.status === "active").map((x) => ({ value: x.id, label: x.fullName || x.email }));
        } else if (field.refGlobal?.table === "regulators") {
          const r = await api.root.get<{ id: string; shortName: string }[]>("/library/regulators");
          list = r.map((x) => ({ value: x.id, label: x.shortName }));
        } else if (field.refGlobal?.table === "activity_types") {
          const r = await api.root.get<{ id: string; name: string }[]>("/library/activity-types");
          list = r.map((x) => ({ value: x.id, label: x.name }));
        } else if (field.ref) {
          const r = await api.get<Page>(`/r/${field.ref}?limit=200`);
          list = r.rows.map((x) => ({ value: x.id, label: String(x.ref ? `${x.ref} ${x.title ?? x.name ?? ""}` : (x.name ?? x.title ?? x.number ?? x.subject ?? x.id)) }));
        }
        if (!off) setChoices(list);
      } catch {
        if (!off) setChoices([]);
      }
    })();
    return () => {
      off = true;
    };
  }, [api, field]);
  return choices;
}

export function FieldInput({ field, value, onChange, error, disabled }: { field: FieldMeta; value: unknown; onChange: (v: unknown) => void; error?: string; disabled?: boolean }) {
  const choices = useChoices(field);
  const optional = !field.required;
  const str = value === null || value === undefined ? "" : String(value);
  switch (field.type) {
    case "longtext":
      return <TextAreaField label={field.label} name={field.key} value={str} optional={optional} hint={field.help} error={error} disabled={disabled} rows={4} onChange={(e) => onChange(e.target.value)} />;
    case "date":
      return <TextField label={field.label} name={field.key} type="date" value={str} optional={optional} hint={field.help} error={error} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
    case "int":
    case "number":
      return <TextField label={field.label} name={field.key} inputMode={field.type === "int" ? "numeric" : "decimal"} value={str} optional={optional} hint={field.help} error={error} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
    case "bool":
      return <CheckboxField label={field.label} checked={value === true || value === "true"} disabled={disabled} onChange={onChange} />;
    case "enum":
    case "ref":
    case "member":
      return (
        <SelectField label={field.label} name={field.key} value={str} optional={optional} error={error} disabled={disabled || choices === null} onChange={(e) => onChange(e.target.value)}>
          <option value="">{choices === null ? "Loading" : "Choose one"}</option>
          {(choices ?? []).map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </SelectField>
      );
    case "textarray":
      return <TextField label={field.label} name={field.key} value={Array.isArray(value) ? value.join(", ") : str} optional={optional} hint="Separate with commas." error={error} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
    default:
      return <TextField label={field.label} name={field.key} value={str} optional={optional} hint={field.help} error={error} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
  }
}

/** The form for one register entry, drawn from the server's field list. `fixed` presets values the person should not change. */
export function EntityForm({ entity, initial, fixed = {}, hide = [], onSaved, onCancel, submitLabel }: { entity: string; initial?: Row | null; fixed?: Record<string, unknown>; hide?: string[]; onSaved: (row: Row) => void; onCancel?: () => void; submitLabel?: string }) {
  const { api, entity: meta } = useUecs();
  const def = meta(entity);
  const [values, setValues] = useState<Record<string, unknown>>(() => {
    const v: Record<string, unknown> = {};
    for (const f of def?.fields ?? []) if (!f.readOnly) v[f.key] = initial ? (initial[f.key] ?? "") : (fixed[f.key] ?? f.default ?? (f.type === "bool" ? false : ""));
    return v;
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!def) return null;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErrors({});
    setFormError("");
    try {
      const body = { ...values, ...fixed };
      const row = initial ? await api.put<Row>(`/r/${entity}/${initial.id}`, body) : await api.post<Row>(`/r/${entity}`, body);
      onSaved(row);
    } catch (err) {
      if (err instanceof UecsFailure && err.issues.length) {
        setErrors(Object.fromEntries(err.issues.map((i) => [i.field, i.message])));
        setFormError(err.message);
      } else setFormError(message(err));
    } finally {
      setBusy(false);
    }
  }
  const fields = def.fields.filter((f) => !f.readOnly && !hide.includes(f.key) && !(f.key in fixed));
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError && <Alert>{formError}</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.key} className={f.type === "longtext" ? "sm:col-span-2" : ""}>
            <FieldInput field={f} value={values[f.key]} error={errors[f.key]} onChange={(v) => setValues((s) => ({ ...s, [f.key]: v }))} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-48">
          <Button type="submit" loading={busy} loadingLabel="Saving">
            {submitLabel ?? (initial ? "Save changes" : `Add ${def.label.toLowerCase()}`)}
          </Button>
        </div>
        {onCancel && (
          <div className="w-full sm:w-32">
            <Button variant="secondary" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        )}
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- one register

const IMPORTABLE = ["licences", "assets", "facilities", "wells", "departments"];

const cellText = (f: FieldMeta, r: Row) => {
  const v = r[f.key];
  if (v === null || v === undefined || v === "") return "";
  if (f.type === "date") return formatDate(String(v));
  if (f.type === "bool") return v ? "Yes" : "No";
  if (f.type === "enum") return f.options?.find((o) => o.value === v)?.label ?? words(String(v));
  if (f.type === "ref" || f.type === "member") return String(r[`${f.key}Label`] ?? "");
  return String(v);
};

/** A list with search, filters, paging and an add form. Every register uses it, so they all look and behave alike. */
export function Register({ entity, title, intro, detailHref, canWrite, extraFilters, columns, fixed, hide }: { entity: string; title: string; intro?: ReactNode; detailHref?: (r: Row) => string; canWrite?: boolean; extraFilters?: Record<string, string>; columns?: string[]; fixed?: Record<string, unknown>; hide?: string[] }) {
  const { api, entity: meta, can, state } = useUecs();
  const def = meta(entity);
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [offset, setOffset] = useState(0);
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Row | null>(null);
  const [importing, setImporting] = useState(false);
  const limit = 50;
  const writable = canWrite ?? can(...(def?.canWriteWith ?? []));
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset), ...(q ? { q } : {}), ...(sort ? { sort: sort.key, dir: sort.dir } : {}), ...Object.fromEntries(Object.entries({ ...filters, ...extraFilters }).filter(([, v]) => v)) }).toString();
  const [res, reload] = useLoad(() => api.get<Page>(`/r/${entity}?${query}`), [entity, query]);
  if (state.kind !== "ready" || !def) return null;
  const shown = def.fields.filter((f) => (columns ? columns.includes(f.key) : f.list));
  const filterFields = def.fields.filter((f) => f.filter && f.type === "enum");
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold leading-tight tracking-tight text-gray-900">{title}</h1>
          {intro && <p className="mt-1 max-w-2xl text-base text-gray-700 sm:text-sm">{intro}</p>}
        </div>
        {writable && !adding && !editing && (
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <div className="w-full sm:w-56">
              <Button onClick={() => setAdding(true)}>Add {def.label.toLowerCase()}</Button>
            </div>
            {IMPORTABLE.includes(entity) && (
              <div className="w-full sm:w-56">
                <Button variant="secondary" onClick={() => setImporting((v) => !v)}>
                  Import from a spreadsheet
                </Button>
              </div>
            )}
          </div>
        )}
      </div>

      {importing && <ImportCard title={`Import ${def.plural.toLowerCase()} from a spreadsheet`} hint="Save your spreadsheet as CSV. Links are matched by name, so what they point at must already be registered. Every row is checked first." path={`/imports/register/${entity}`} templatePath={`/imports/register/${entity}/template`} onDone={reload} />}

      {(adding || editing) && (
        <section aria-label={editing ? `Edit ${def.label}` : `Add ${def.label}`} className="mb-5 rounded-lg bg-white p-4 sm:p-5">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">{editing ? `Edit ${def.label.toLowerCase()}` : `Add ${def.label.toLowerCase()}`}</h2>
          <EntityForm
            entity={entity}
            initial={editing}
            fixed={fixed}
            hide={hide}
            onCancel={() => {
              setAdding(false);
              setEditing(null);
            }}
            onSaved={() => {
              setAdding(false);
              setEditing(null);
              reload();
            }}
          />
        </section>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBar
          value={q}
          onChange={(v) => {
            setQ(v);
            setOffset(0);
          }}
        />
        {filterFields.map((f) => (
          <FilterSelect
            key={f.key}
            label={f.label}
            value={filters[f.key] ?? ""}
            options={f.options ?? []}
            onChange={(v) => {
              setFilters((s) => ({ ...s, [f.key]: v }));
              setOffset(0);
            }}
          />
        ))}
      </div>

      <Loaded resource={res} reload={reload} empty={(d) => (d.total === 0 ? <>{q || Object.values(filters).some(Boolean) ? "Nothing matches that search." : `No ${def.plural.toLowerCase()} yet.${writable ? ` Use "Add ${def.label.toLowerCase()}" to create the first one.` : ""}`}</> : null)}>
        {(page) => (
          <>
            <Table
              caption={def.plural}
              head={[
                ...shown.map((f): HeadCell => (def.sortable?.includes(f.key) ? { label: f.label, sort: sort?.key === f.key ? (sort.dir === "asc" ? "ascending" : "descending") : "none", onSort: () => { setSort(sort?.key === f.key && sort.dir === "asc" ? { key: f.key, dir: "desc" } : { key: f.key, dir: "asc" }); setOffset(0); } } : { label: f.label })),
                ...(writable && !detailHref ? [""] : []),
              ]}
            >
              {page.rows.map((r) => (
                <tr key={r.id}>
                  {shown.map((f, i) => {
                    const text = cellText(f, r);
                    const first = i === 0;
                    return (
                      <Td key={f.key} strong={first}>
                        {f.key === "status" && text ? <Pill status={String(r[f.key])} /> : first && detailHref ? <Link href={detailHref(r)} className="underline underline-offset-2">{text || "Open"}</Link> : text}
                      </Td>
                    );
                  })}
                  {writable && !detailHref && (
                    <Td>
                      <button type="button" onClick={() => setEditing(r)} className="min-h-11 rounded-lg px-3 font-semibold text-primary-800 underline underline-offset-2 hover:bg-gray-100">
                        Edit
                      </button>
                    </Td>
                  )}
                </tr>
              ))}
            </Table>
            <Pager total={page.total} limit={limit} offset={offset} onChange={setOffset} />
          </>
        )}
      </Loaded>
    </div>
  );
}

// ---------------------------------------------------------------- workflow steps

export interface Step {
  key: string;
  label: string;
  /** Ask for a note first. `required` means the server will refuse without one. */
  note?: "required" | "optional";
  noteLabel?: string;
  /** Other fields to ask for with the step, such as a reference or a date. */
  extra?: { key: string; label: string; type?: "text" | "date" | "select"; options?: { value: string; label: string }[]; required?: boolean }[];
  variant?: "primary" | "secondary";
  hidden?: boolean;
}

/** A row of workflow buttons. A step that needs a note or details asks for them in a small form before it runs. */
export function Steps({ steps, run }: { steps: Step[]; run: (key: string, body: Record<string, string>) => Promise<unknown> }) {
  const [open, setOpen] = useState<Step | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const visible = steps.filter((s) => !s.hidden);
  if (!visible.length) return null;
  async function go(step: Step, body: Record<string, string>) {
    setBusy(true);
    setError("");
    try {
      await run(step.key, body);
      setOpen(null);
      setValues({});
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  function choose(s: Step) {
    setError("");
    if (s.note || s.extra?.length) {
      setValues({});
      setOpen(s);
    } else void go(s, {});
  }
  return (
    <div className="mb-4">
      <div className="flex flex-wrap gap-2">
        {visible.map((s) => (
          <div key={s.key} className="w-full sm:w-auto sm:min-w-44">
            <Button variant={s.variant ?? "secondary"} onClick={() => choose(s)} disabled={busy} className="px-4">
              {s.label}
            </Button>
          </div>
        ))}
      </div>
      {error && !open && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void go(open, values);
          }}
          className="mt-3 space-y-3 rounded-lg bg-white p-4"
        >
          <h3 className="text-base font-semibold text-gray-900">{open.label}</h3>
          {error && <Alert>{error}</Alert>}
          {open.extra?.map((x) =>
            x.type === "select" ? (
              <SelectField key={x.key} label={x.label} name={x.key} optional={!x.required} value={values[x.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [x.key]: e.target.value }))}>
                <option value="">Choose one</option>
                {x.options?.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </SelectField>
            ) : (
              <TextField key={x.key} label={x.label} name={x.key} type={x.type ?? "text"} optional={!x.required} value={values[x.key] ?? ""} onChange={(e) => setValues((v) => ({ ...v, [x.key]: e.target.value }))} />
            )
          )}
          {open.note && <TextAreaField label={open.noteLabel ?? "Note"} name="note" optional={open.note === "optional"} value={values.note ?? ""} onChange={(e) => setValues((v) => ({ ...v, note: e.target.value }))} />}
          <div className="flex flex-wrap gap-3">
            <div className="w-full sm:w-44">
              <Button type="submit" loading={busy} loadingLabel="Saving">
                Confirm
              </Button>
            </div>
            <div className="w-full sm:w-32">
              <Button variant="secondary" onClick={() => setOpen(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

export function Facts({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items
        .filter((i) => i.value !== null && i.value !== undefined && i.value !== "")
        .map((i) => (
          <div key={i.label}>
            <dt className="text-sm text-gray-700">{i.label}</dt>
            <dd className="text-base text-gray-900">{i.value}</dd>
          </div>
        ))}
    </dl>
  );
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="mb-3 inline-flex min-h-11 items-center text-base text-gray-700 underline underline-offset-2">
      {children}
    </Link>
  );
}

/** Evidence attached to a record, with an upload that links the new file straight to it. */
export function Evidence({ entityType, entityId, files, canUpload, onChanged, category = "other" }: { entityType: string; entityId: string; files: { id: string; title: string; fileName: string; uploadedAt?: string; currentVersion?: number }[]; canUpload: boolean; onChanged: () => void; category?: string }) {
  const { api } = useUecs();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const input = useRef<HTMLInputElement>(null);
  async function upload() {
    const file = input.current?.files?.[0];
    if (!file) return setError("Choose a file first.");
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("title", title || file.name);
      form.append("category", category);
      form.append("entityType", entityType);
      form.append("entityId", entityId);
      await api.upload("/documents", form);
      setTitle("");
      if (input.current) input.current.value = "";
      onChanged();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      {files.length === 0 ? (
        <p className="mb-3 text-base text-gray-700">No evidence attached yet.</p>
      ) : (
        <ul className="mb-3 divide-y divide-gray-200">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <Link href={`/uecs/documents/${f.id}`} className="font-semibold text-gray-900 underline underline-offset-2">
                  {f.title}
                </Link>
                <p className="text-sm text-gray-700">
                  {f.fileName}
                  {f.currentVersion && f.currentVersion > 1 ? `, version ${f.currentVersion}` : ""}
                </p>
              </div>
              <div className="w-40">
                <FileButton path={`/documents/${f.id}/download`} label="Download" />
              </div>
            </li>
          ))}
        </ul>
      )}
      {canUpload && (
        <div className="space-y-3 rounded-lg bg-canvas p-3">
          {error && <Alert>{error}</Alert>}
          <TextField label="What is this file?" name="evidenceTitle" optional value={title} onChange={(e) => setTitle(e.target.value)} />
          <div>
            <label htmlFor="evidence-file" className="mb-1 block text-base font-semibold text-gray-900">
              File
            </label>
            <input ref={input} id="evidence-file" type="file" className="block min-h-11 w-full text-base text-gray-900 file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-gray-500 file:bg-white file:px-4 file:font-semibold" />
          </div>
          <div className="w-full sm:w-48">
            <Button onClick={upload} loading={busy} loadingLabel="Uploading">
              Attach file
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- spreadsheet import

/** Check a CSV file row by row, then import it. Nothing is saved until the whole file is clean. */
export function ImportCard({ title, hint, path, templatePath, onDone, root = false }: { title: string; hint: string; path: string; templatePath: string; onDone: () => void; root?: boolean }) {
  const { api } = useUecs();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ rows: number; problems: { row: number; message: string }[]; imported: number; committed: boolean } | null>(null);
  async function send(commit: boolean) {
    const file = input.current?.files?.[0];
    if (!file) return setError("Choose a CSV file first.");
    setBusy(true);
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("commit", String(commit));
      const r = await (root ? api.root.upload<NonNullable<typeof result>>(path, form) : api.upload<NonNullable<typeof result>>(path, form));
      setResult(r);
      if (r.committed) onDone();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title={title} hint={hint}>
      <div className="space-y-3">
        <div className="max-w-64">
          <FileButton path={templatePath} label="Download the template" root={root} />
        </div>
        {error && <Alert>{error}</Alert>}
        <input ref={input} type="file" accept=".csv,text/csv" aria-label="CSV file" className="block min-h-11 w-full text-base text-gray-900 file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-gray-500 file:bg-white file:px-4 file:font-semibold" />
        <div className="flex flex-wrap gap-3">
          <div className="w-full sm:w-44">
            <Button variant="secondary" onClick={() => send(false)} loading={busy} loadingLabel="Checking">
              Check the file
            </Button>
          </div>
          <div className="w-full sm:w-44">
            <Button onClick={() => send(true)} loading={busy} loadingLabel="Importing">
              Import
            </Button>
          </div>
        </div>
        {result && result.problems.length === 0 && <Alert tone="success">{result.committed ? `${result.imported} rows were added.` : `All ${result.rows} rows look right. Choose Import to save them.`}</Alert>}
        {result && result.problems.length > 0 && (
          <div>
            <Alert>
              {result.problems.length} problem{result.problems.length === 1 ? "" : "s"} found. {result.imported > 0 ? "" : "Nothing was saved. "}Fix them in the spreadsheet and check again.
            </Alert>
            <ul className="mt-2 space-y-1 text-base text-gray-900">
              {result.problems.slice(0, 50).map((x, i) => (
                <li key={i}>
                  Row {x.row}: {x.message}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}
