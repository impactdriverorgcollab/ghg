"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert, Button } from "@/components/ui/form";
import { BackLink, Card, Facts, FieldInput, FilterSelect, Loaded, Notice, Pager, PageTitle, Pill, SearchBar, Steps, Table, Td, Timeline, useLoad, type Step } from "./kit";
import { useUecs } from "./UecsContext";
import { formatDate, UecsFailure, words, type FieldMeta, type Page } from "@/lib/uecs";

interface Assessment {
  id: string;
  requirementId: string;
  requirementTitle: string;
  instrument: string;
  assetLabel: string | null;
  status: string;
  reason: string | null;
  approvalState: string;
  needsReassessment: boolean;
  obligationCount: number;
  assessedByLabel: string | null;
}

const DECISIONS = [
  { value: "applicable", label: "Applies" },
  { value: "partially_applicable", label: "Partly applies" },
  { value: "not_applicable", label: "Does not apply" },
  { value: "exempt", label: "Exempt" },
  { value: "pending_review", label: "Not decided yet" },
];
const f = (key: string, label: string, type: FieldMeta["type"], extra: Partial<FieldMeta> = {}): FieldMeta => ({ key, label, type, required: false, list: false, filter: false, readOnly: false, ...extra });

export function Applicability() {
  const { api, can } = useUecs();
  const params = useSearchParams();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [approvalState, setApprovalState] = useState(params.get("approvalState") ?? "");
  const [again] = useState(params.get("needsReassessment") === "1");
  const [offset, setOffset] = useState(0);
  const limit = 50;
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset), ...(q ? { q } : {}), ...(status ? { status } : {}), ...(approvalState ? { approvalState } : {}), ...(again ? { needsReassessment: "true" } : {}) }).toString();
  const [res, reload] = useLoad(() => api.get<Page<Assessment>>(`/applicability?${query}`), [query]);
  return (
    <div>
      <PageTitle title="Applicability register" action={can("applicability.assess") ? <Link href="/uecs/applicability/suggestions" className="flex h-12 w-full items-center justify-center rounded-lg border border-gray-500 bg-white px-4 text-base font-semibold text-gray-900 hover:bg-gray-100 sm:w-auto">See suggested decisions</Link> : undefined}>
        For each requirement: does it apply to your assets, and why. A second person reviews each decision. An approved decision that applies can create an obligation.
      </PageTitle>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBar value={q} onChange={(v) => { setQ(v); setOffset(0); }} placeholder="Search decisions" />
        <FilterSelect label="Decision" value={status} onChange={(v) => { setStatus(v); setOffset(0); }} options={DECISIONS} />
        <FilterSelect label="Review" value={approvalState} onChange={(v) => { setApprovalState(v); setOffset(0); }} options={["draft", "in_review", "approved", "returned"].map((v) => ({ value: v, label: words(v) }))} />
      </div>
      <Loaded resource={res} reload={reload} empty={(d) => (d.total === 0 ? <>Nothing here yet. Open the <Link href="/uecs/library" className="font-semibold underline underline-offset-2">regulatory library</Link> and decide whether a requirement applies to you.</> : null)}>
        {(d) => (
          <>
            <Table caption="Applicability decisions" head={["Requirement", "Instrument", "Asset", "Decision", "Review", "Obligations"]}>
              {d.rows.map((a) => (
                <tr key={a.id}>
                  <Td strong>
                    <Link href={`/uecs/applicability/${a.id}`} className="underline underline-offset-2">{a.requirementTitle}</Link>
                    {a.needsReassessment && <span className="block text-sm font-normal text-amber-900">Needs another look</span>}
                  </Td>
                  <Td>{a.instrument}</Td>
                  <Td>{a.assetLabel ?? "All assets"}</Td>
                  <Td><Pill status={a.status} /></Td>
                  <Td><Pill status={a.approvalState} /></Td>
                  <Td className="tabular-nums">{a.obligationCount}</Td>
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

/** Records or changes one decision. Every decision except "not decided yet" needs its reason. */
export function AssessmentForm({ requirementId, initial, onSaved, onCancel }: { requirementId?: string; initial?: Record<string, unknown>; onSaved: () => void; onCancel: () => void }) {
  const { api } = useUecs();
  const [values, setValues] = useState<Record<string, unknown>>({ status: "applicable", ...(initial ?? {}) });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fields: FieldMeta[] = [
    ...(initial ? [] : [f("assetId", "Asset", "ref", { ref: "assets", help: "Leave empty if it is the same for every asset." })]),
    f("status", "Decision", "enum", { required: true, options: DECISIONS }),
    f("reason", "Reason", "longtext", { required: true, help: "Why it does or does not apply. A reviewer will read this." }),
    ...(values.status === "exempt" ? [f("exemptionBasis", "Basis for the exemption", "longtext", { required: true })] : []),
    f("interpretation", "How you read the requirement", "longtext"),
    f("reviewDate", "Look at this again by", "date"),
  ];
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const body = Object.fromEntries(Object.entries({ ...values, requirementId }).map(([k, v]) => [k, v === "" ? null : v]));
      if (initial) await api.put(`/applicability/${initial.id}`, body);
      else await api.post("/applicability", body);
      onSaved();
    } catch (err) {
      setError(err instanceof UecsFailure ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-lg bg-canvas p-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((fl) => (
          <div key={fl.key} className={fl.type === "longtext" ? "sm:col-span-2" : ""}>
            <FieldInput field={fl} value={values[fl.key]} onChange={(v) => setValues((s) => ({ ...s, [fl.key]: v }))} />
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-48"><Button type="submit" loading={busy} loadingLabel="Saving">Save decision</Button></div>
        <div className="w-full sm:w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </form>
  );
}

interface AssessmentDetail extends Assessment {
  requirementText: string;
  requirementVersion: number;
  interpretation: string | null;
  exemptionBasis: string | null;
  reviewerLabel: string | null;
  reviewComment: string | null;
  reviewDate: string | null;
  history: { to: string; note: string | null; at: string; byLabel?: string | null }[];
}

export function ApplicabilityDetail({ id }: { id: string }) {
  const { api, can } = useUecs();
  const [editing, setEditing] = useState(false);
  const [making, setMaking] = useState(false);
  const [res, reload] = useLoad(() => api.get<AssessmentDetail>(`/applicability/${id}`), [id]);
  return (
    <div>
      <BackLink href="/uecs/applicability">Applicability register</BackLink>
      <Loaded resource={res} reload={reload}>
        {(a) => {
          const open = a.approvalState === "draft" || a.approvalState === "returned";
          const steps: Step[] = [
            { key: "submit", label: "Send for review", variant: "primary", hidden: !can("applicability.assess") || !open || a.status === "pending_review" },
            { key: "review-approved", label: "Approve the decision", variant: "primary", hidden: !can("applicability.approve") || a.approvalState !== "in_review", note: "optional", noteLabel: "Comment" },
            { key: "review-returned", label: "Return for changes", hidden: !can("applicability.approve") || a.approvalState !== "in_review", note: "required", noteLabel: "What needs to change" },
          ];
          return (
            <div className="space-y-4">
              <PageTitle title={a.requirementTitle} eyebrow={`${a.instrument}, version ${a.requirementVersion}`} action={<Pill status={a.approvalState} />}>
                {a.assetLabel ?? "All assets"}
              </PageTitle>
              {a.needsReassessment && <Notice tone="warn">The requirement has a new version since this decision was made. Look at the change, then save the decision again to confirm it.</Notice>}
              <Steps
                steps={steps}
                run={async (key, body) => {
                  if (key === "submit") await api.post(`/applicability/${id}/submit`);
                  else await api.post(`/applicability/${id}/review`, { decision: key.replace("review-", ""), comment: body.note });
                  reload();
                }}
              />
              <Card title="The decision">
                <Facts items={[{ label: "Decision", value: words(a.status) }, { label: "Reason", value: a.reason }, { label: "Basis for the exemption", value: a.exemptionBasis }, { label: "How you read the requirement", value: a.interpretation }, { label: "Made by", value: a.assessedByLabel }, { label: "Reviewed by", value: a.reviewerLabel }, { label: "Reviewer's comment", value: a.reviewComment }, { label: "Look at again by", value: formatDate(a.reviewDate) }]} />
                {can("applicability.assess") && a.approvalState !== "in_review" && !editing && (
                  <div className="mt-4 max-w-56"><Button variant="secondary" onClick={() => setEditing(true)}>Change the decision</Button></div>
                )}
                {editing && <div className="mt-4"><AssessmentForm initial={a as unknown as Record<string, unknown>} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} /></div>}
              </Card>
              <Card title="The requirement"><p className="whitespace-pre-line text-base text-gray-900">{a.requirementText}</p></Card>
              {a.approvalState === "approved" && ["applicable", "partially_applicable"].includes(a.status) && (
                <Card title="Obligation" hint={a.obligationCount > 0 ? "An obligation has been created from this decision. Find it under Obligations." : "Create the obligation your team will work on. It takes the frequency and evidence from the requirement."}>
                  {a.obligationCount === 0 && can("obligations.manage") && !making && <div className="max-w-64"><Button onClick={() => setMaking(true)}>Create the obligation</Button></div>}
                  {making && (
                    <GenerateObligation id={id} onCancel={() => setMaking(false)} onDone={() => { setMaking(false); reload(); }} />
                  )}
                </Card>
              )}
              <Card title="History"><Timeline history={a.history} /></Card>
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}

function GenerateObligation({ id, onDone, onCancel }: { id: string; onDone: () => void; onCancel: () => void }) {
  const { api } = useUecs();
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fields: FieldMeta[] = [f("dueDate", "First due date", "date", { required: true }), f("internalTargetDate", "Our own target date", "date"), f("responsibleId", "Owner", "member"), f("reviewerId", "Reviewer", "member")];
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.post(`/applicability/${id}/obligation`, Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === "" ? null : v])));
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((fl) => <FieldInput key={fl.key} field={fl} value={values[fl.key]} onChange={(v) => setValues((s) => ({ ...s, [fl.key]: v }))} />)}
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-48"><Button type="submit" loading={busy} loadingLabel="Creating">Create obligation</Button></div>
        <div className="w-full sm:w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </form>
  );
}

