"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { Alert, Button } from "@/components/ui/form";
import { BackLink, Card, Evidence, Facts, FieldInput, FileButton, FilterSelect, Loaded, Notice, Pager, PageTitle, Pill, SearchBar, Steps, Table, Td, Timeline, useLoad, type Step } from "./kit";
import { useUecs } from "./UecsContext";
import { formatDate, UecsFailure, words, type FieldMeta, type Page } from "@/lib/uecs";

interface Obligation {
  id: string;
  ref: string;
  title: string;
  sourceType: string;
  instrumentLabel: string | null;
  section: string | null;
  assetLabel: string | null;
  responsibleLabel: string | null;
  reviewerLabel: string | null;
  frequency: string;
  dueDate: string | null;
  status: string;
  storedStatus: string;
  evidenceCount: number;
}

const FREQ = ["once", "annual", "semi_annual", "quarterly", "monthly", "weekly", "daily", "event_driven", "continuous"].map((v) => ({ value: v, label: words(v) }));
const STATUS = ["overdue", "not_yet_due", "in_progress", "awaiting_evidence", "awaiting_review", "submitted", "acknowledged", "compliant", "partially_compliant", "non_compliant", "not_applicable", "not_assessed"].map((v) => ({ value: v, label: words(v) }));

export function Obligations() {
  const { api, can } = useUecs();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [mine, setMine] = useState(false);
  const [offset, setOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const limit = 50;
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset), ...(q ? { q } : {}), ...(status ? { status } : {}), ...(mine ? { mine: "true" } : {}) }).toString();
  const [res, reload] = useLoad(() => api.get<Page<Obligation>>(`/obligations?${query}`), [query]);
  const manage = can("obligations.manage");
  return (
    <div>
      <PageTitle title="Obligations" action={manage && !adding ? <div className="flex w-full flex-wrap gap-2 sm:w-auto">
        <div className="w-full sm:w-52"><Button onClick={() => setAdding(true)}>Add obligation</Button></div>
        <div className="w-full sm:w-52"><Button variant="secondary" onClick={() => setImporting((v) => !v)}>Import from a spreadsheet</Button></div>
      </div> : undefined}>
        What your organisation has to do, who owns it, and when it is due. Most obligations come from an approved applicability decision. You can also add your own.
      </PageTitle>
      {adding && (
        <Card title="Add an obligation">
          <ObligationForm
            onCancel={() => setAdding(false)}
            onSaved={() => {
              setAdding(false);
              reload();
            }}
          />
        </Card>
      )}
      {importing && <ImportPanel onDone={() => reload()} />}
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBar value={q} onChange={(v) => { setQ(v); setOffset(0); }} placeholder="Search obligations" />
        <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setOffset(0); }} options={STATUS} />
        <label className="flex min-h-11 items-center gap-2 text-base text-gray-900">
          <input type="checkbox" checked={mine} onChange={(e) => { setMine(e.target.checked); setOffset(0); }} className="size-5" />
          Assigned to me
        </label>
      </div>
      <Loaded resource={res} reload={reload} empty={(d) => (d.total === 0 ? (q || status || mine ? "Nothing matches that search." : "No obligations yet.") : null)}>
        {(d) => (
          <>
            <Table caption="Obligations" head={["Ref", "Obligation", "Source", "Asset", "Owner", "Due", "Status"]}>
              {d.rows.map((o) => (
                <tr key={o.id}>
                  <Td>{o.ref}</Td>
                  <Td strong>
                    <Link href={`/uecs/obligations/${o.id}`} className="underline underline-offset-2">{o.title}</Link>
                  </Td>
                  <Td>{o.instrumentLabel ?? words(o.sourceType)}</Td>
                  <Td>{o.assetLabel}</Td>
                  <Td>{o.responsibleLabel}</Td>
                  <Td className="tabular-nums">{formatDate(o.dueDate)}</Td>
                  <Td><Pill status={o.status} /></Td>
                </tr>
              ))}
            </Table>
            <Pager total={d.total} limit={limit} offset={offset} onChange={setOffset} />
          </>
        )}
      </Loaded>
    </div>
  );
}

const f = (key: string, label: string, type: FieldMeta["type"], extra: Partial<FieldMeta> = {}): FieldMeta => ({ key, label, type, required: false, list: false, filter: false, readOnly: false, ...extra });

export function ObligationForm({ initial, fixed = {}, onSaved, onCancel }: { initial?: Record<string, unknown>; fixed?: Record<string, unknown>; onSaved: (r: { id: string }) => void; onCancel: () => void }) {
  const { api } = useUecs();
  const [values, setValues] = useState<Record<string, unknown>>({ frequency: "once", submissionRequired: false, ...fixed, ...(initial ?? {}) });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fields: FieldMeta[] = [
    f("title", "Obligation", "text", { required: true }),
    f("frequency", "How often", "enum", { required: true, options: FREQ }),
    f("dueDate", "Regulatory due date", "date", { required: true }),
    f("internalTargetDate", "Our own target date", "date", { help: "On or before the due date." }),
    f("responsibleId", "Owner", "member"),
    f("reviewerId", "Reviewer", "member"),
    f("assetId", "Asset", "ref", { ref: "assets" }),
    f("facilityId", "Facility", "ref", { ref: "facilities" }),
    f("evidenceRequired", "Evidence needed", "longtext"),
    f("submissionRequired", "Must be submitted to the regulator", "bool"),
    f("description", "Where this comes from", "longtext", { help: "The policy, procedure or commitment behind it." }),
  ];
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const body = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === "" ? null : v]));
      const r = initial ? await api.put<{ id: string }>(`/obligations/${initial.id}`, body) : await api.post<{ id: string }>("/obligations", body);
      onSaved(r);
    } catch (err) {
      setError(err instanceof UecsFailure ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((fl) => (
          <div key={fl.key} className={fl.type === "longtext" ? "sm:col-span-2" : ""}>
            <FieldInput field={fl} value={values[fl.key]} onChange={(v) => setValues((s) => ({ ...s, [fl.key]: v }))} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-48"><Button type="submit" loading={busy} loadingLabel="Saving">{initial ? "Save changes" : "Add obligation"}</Button></div>
        <div className="w-full sm:w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </form>
  );
}

function ImportPanel({ onDone }: { onDone: () => void }) {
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
      const r = await api.upload<NonNullable<typeof result>>("/imports/obligations", form);
      setResult(r);
      if (r.committed) onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Import obligations from a spreadsheet" hint="Save your spreadsheet as CSV. Every row is checked first, and nothing is saved until the whole file is clean.">
      <div className="space-y-3">
        <div className="max-w-64"><FileButton path="/imports/obligations/template" label="Download the template" /></div>
        {error && <Alert>{error}</Alert>}
        <input ref={input} type="file" accept=".csv,text/csv" aria-label="CSV file" className="block min-h-11 w-full text-base text-gray-900 file:mr-3 file:min-h-11 file:rounded-lg file:border file:border-gray-500 file:bg-white file:px-4 file:font-semibold" />
        <div className="flex flex-wrap gap-3">
          <div className="w-full sm:w-44"><Button variant="secondary" onClick={() => send(false)} loading={busy} loadingLabel="Checking">Check the file</Button></div>
          <div className="w-full sm:w-44"><Button onClick={() => send(true)} loading={busy} loadingLabel="Importing">Import</Button></div>
        </div>
        {result && result.problems.length === 0 && <Alert tone="success">{result.committed ? `${result.imported} obligations were added.` : `All ${result.rows} rows look right. Choose Import to save them.`}</Alert>}
        {result && result.problems.length > 0 && (
          <div>
            <Alert>{result.problems.length} problem{result.problems.length === 1 ? "" : "s"} found. Nothing was saved. Fix them in the spreadsheet and check again.</Alert>
            <ul className="mt-2 space-y-1 text-base text-gray-900">
              {result.problems.slice(0, 50).map((p, i) => <li key={i}>Row {p.row}: {p.message}</li>)}
            </ul>
          </div>
        )}
      </div>
    </Card>
  );
}

interface Detail extends Obligation {
  description: string | null;
  evidenceRequired: string | null;
  submissionRequired: boolean;
  internalTargetDate: string | null;
  internallyApproved: boolean;
  reviewComment: string | null;
  submissionReference: string | null;
  submittedOn: string | null;
  acknowledgedOn: string | null;
  periodLabel: string | null;
  responsibleId: string | null;
  daysToDue: number | null;
  source: { id: string; title: string; section: string | null; version: number; requirementText: string; instrument: string } | null;
  history: { to: string; note: string | null; at: string; byLabel: string | null }[];
  approvals: { kind: string; decision: string | null; comment: string | null; requestedAt: string; decidedAt: string | null; requestedByLabel: string | null; decidedByLabel: string | null }[];
  evidence: { id: string; title: string; fileName: string; currentVersion: number }[];
}

export function ObligationDetail({ id }: { id: string }) {
  const { api, can, org } = useUecs();
  const [editing, setEditing] = useState(false);
  const [res, reload] = useLoad(() => api.get<Detail>(`/obligations/${id}`), [id]);
  return (
    <div>
      <BackLink href="/uecs/obligations">All obligations</BackLink>
      <Loaded resource={res} reload={reload}>
        {(o) => {
          const manager = can("obligations.manage");
          const owner = o.responsibleId === org?.member_id;
          const work = manager || (owner && can("obligations.work"));
          const review = can("obligations.review");
          const s = o.storedStatus;
          const closed = ["acknowledged", "compliant", "partially_compliant", "non_compliant", "not_applicable"].includes(s);
          const steps: Step[] = [
            { key: "start", label: "Start work", variant: "primary", hidden: !work || !["not_assessed", "not_yet_due", "awaiting_evidence"].includes(s) },
            { key: "request_evidence", label: "Mark as waiting for evidence", hidden: !work || !["not_yet_due", "in_progress"].includes(s), note: "optional" },
            { key: "submit_for_review", label: "Send for review", variant: "primary", hidden: !work || !["not_assessed", "not_yet_due", "in_progress", "awaiting_evidence"].includes(s), note: "optional", noteLabel: "Note for the reviewer" },
            { key: "approve", label: "Approve", variant: "primary", hidden: !review || s !== "awaiting_review", note: "optional", noteLabel: "Comment" },
            { key: "return", label: "Return for changes", hidden: !review || s !== "awaiting_review", note: "required", noteLabel: "What needs to change" },
            { key: "record_submission", label: "Record the submission", variant: "primary", hidden: !work || !(o.submissionRequired && o.internallyApproved && s === "in_progress"), extra: [{ key: "submittedOn", label: "Date submitted", type: "date" }, { key: "reference", label: "Submission reference" }] },
            { key: "record_acknowledgement", label: "Record the regulator's acknowledgement", variant: "primary", hidden: !work || s !== "submitted", extra: [{ key: "acknowledgedOn", label: "Date acknowledged", type: "date" }] },
            { key: "close", label: "Close with an outcome", hidden: !(manager || review) || closed, note: "required", noteLabel: "Reason", extra: [{ key: "outcome", label: "Outcome", type: "select", required: true, options: [{ value: "compliant", label: "Compliant" }, { value: "partially_compliant", label: "Partially compliant" }, { value: "non_compliant", label: "Not compliant" }, { value: "not_applicable", label: "Not applicable" }] }] },
            { key: "reopen", label: "Reopen", hidden: !manager || !closed, note: "required", noteLabel: "Why it is being reopened" },
          ];
          return (
            <div className="space-y-4">
              <PageTitle title={o.title} eyebrow={o.ref} action={<Pill status={o.status} />}>
                {o.instrumentLabel ? `${o.instrumentLabel}${o.section ? `, ${o.section}` : ""}` : words(o.sourceType)}
              </PageTitle>
              {o.status === "overdue" && <Notice tone="warn">This was due on {formatDate(o.dueDate)} and is still open.</Notice>}
              <Steps
                steps={steps}
                run={async (key, body) => {
                  await api.post(`/obligations/${id}/${key}`, body);
                  reload();
                }}
              />
              <Card title="Details">
                <Facts
                  items={[
                    { label: "Due", value: formatDate(o.dueDate) },
                    { label: "Our target", value: formatDate(o.internalTargetDate) },
                    { label: "How often", value: words(o.frequency) },
                    { label: "Period", value: o.periodLabel },
                    { label: "Asset", value: o.assetLabel },
                    { label: "Owner", value: o.responsibleLabel },
                    { label: "Reviewer", value: o.reviewerLabel },
                    { label: "Evidence needed", value: o.evidenceRequired },
                    { label: "Submission to the regulator", value: o.submissionRequired ? "Required" : "Not required" },
                    { label: "Approved inside the company", value: o.internallyApproved ? "Yes" : "Not yet" },
                    { label: "Submitted on", value: formatDate(o.submittedOn) },
                    { label: "Submission reference", value: o.submissionReference },
                    { label: "Regulator acknowledged on", value: formatDate(o.acknowledgedOn) },
                    { label: "Reviewer's comment", value: o.reviewComment },
                  ]}
                />
                {manager && !closed && (
                  <div className="mt-4 max-w-48">
                    <Button variant="secondary" onClick={() => setEditing((v) => !v)}>{editing ? "Close the form" : "Change details"}</Button>
                  </div>
                )}
              </Card>
              {editing && (
                <Card title="Change details">
                  <ObligationForm initial={o as unknown as Record<string, unknown>} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} />
                </Card>
              )}
              {o.description && <Card title="Where this comes from"><p className="whitespace-pre-line text-base text-gray-900">{o.description}</p></Card>}
              {o.source && (
                <Card title="The requirement">
                  <p className="text-base font-semibold text-gray-900">
                    <Link href={`/uecs/library/${o.source.id}`} className="underline underline-offset-2">{o.source.title}</Link>
                  </p>
                  <p className="mb-2 text-sm text-gray-700">{o.source.instrument}, version {o.source.version}</p>
                  <p className="whitespace-pre-line text-base text-gray-900">{o.source.requirementText}</p>
                </Card>
              )}
              <Card title="Evidence" hint={o.evidenceRequired ? `Needed: ${o.evidenceRequired}` : undefined}>
                <Evidence entityType="obligation" entityId={id} files={o.evidence} canUpload={work && !closed} onChanged={reload} category={o.submissionRequired ? "regulatory_submissions" : "other"} />
              </Card>
              <Card title="History"><Timeline history={o.history} /></Card>
              {o.approvals.length > 0 && (
                <Card title="Reviews">
                  <ul className="space-y-2 text-base text-gray-900">
                    {o.approvals.map((a, i) => (
                      <li key={i}>
                        Sent for review by {a.requestedByLabel ?? "someone"} on {formatDate(a.requestedAt)}.{" "}
                        {a.decision ? `${words(a.decision)} by ${a.decidedByLabel ?? "someone"} on ${formatDate(a.decidedAt)}.` : "Waiting for a decision."}
                        {a.comment ? ` ${a.comment}` : ""}
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              {o.storedStatus === "not_assessed" && <Notice>This obligation has no due date yet, so it is not on the calendar. Change its details to add one.</Notice>}
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}
