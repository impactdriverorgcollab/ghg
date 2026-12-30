"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Alert, Button, TextAreaField } from "@/components/ui/form";
import { BackLink, Card, Empty, EntityForm, Evidence, Facts, FilterSelect, Loaded, Notice, Pager, PageTitle, Pill, SearchBar, Steps, Table, Td, Timeline, useLoad } from "./kit";
import { ReadPermitCard } from "./Assist";
import { useUecs } from "./UecsContext";
import { formatDate, words, type Page, type Row } from "@/lib/uecs";

/** Whole days from today to a date, counted in Nigerian time. */
function daysUntil(ymd: string) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
  return Math.round((Date.parse(`${ymd}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

interface EvidenceFile { id: string; title: string; fileName: string; currentVersion: number }

/** The facts of one register entry, from the same field list the form uses, with an edit button. */
function EntityFacts({ entity, row, onChanged, canEdit = true, hide = [] }: { entity: string; row: Row; onChanged: () => void; canEdit?: boolean; hide?: string[] }) {
  const { entity: meta, can } = useUecs();
  const [editing, setEditing] = useState(false);
  const def = meta(entity);
  if (!def) return null;
  const writable = canEdit && can(...def.canWriteWith);
  const show = (f: (typeof def.fields)[number]) => {
    const v = row[f.key];
    if (v === null || v === undefined || v === "") return "";
    if (f.type === "date") return formatDate(String(v));
    if (f.type === "bool") return v ? "Yes" : "No";
    if (f.type === "enum") return f.options?.find((o) => o.value === v)?.label ?? words(String(v));
    if (f.type === "ref" || f.type === "member") return String(row[`${f.key}Label`] ?? "");
    return String(v);
  };
  return (
    <Card title="Details">
      {editing ? (
        <EntityForm entity={entity} initial={row} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); onChanged(); }} hide={hide} />
      ) : (
        <>
          <Facts items={def.fields.filter((f) => !hide.includes(f.key) && f.key !== def.labelField && f.key !== "ref").map((f) => ({ label: f.label, value: f.key === "status" && show(f) ? <Pill status={String(row[f.key])} /> : show(f) }))} />
          {writable && (
            <div className="mt-4 max-w-48"><Button variant="secondary" onClick={() => setEditing(true)}>Change details</Button></div>
          )}
        </>
      )}
    </Card>
  );
}

function useEntity(entity: string, id: string) {
  const { api } = useUecs();
  return useLoad(() => api.get<Row>(`/r/${entity}/${id}`), [entity, id]);
}
function useEvidence(entityType: string, id: string) {
  const { api } = useUecs();
  return useLoad(() => api.get<Page<EvidenceFile & Row>>(`/documents?entityType=${entityType}&entityId=${id}&limit=100`), [entityType, id]);
}

function EvidenceCard({ entityType, id, canUpload, category }: { entityType: string; id: string; canUpload: boolean; category?: string }) {
  const [res, reload] = useEvidence(entityType, id);
  return (
    <Card title="Evidence">
      <Loaded resource={res} reload={reload}>
        {(d) => <Evidence entityType={entityType} entityId={id} files={d.rows} canUpload={canUpload} onChanged={reload} category={category} />}
      </Loaded>
    </Card>
  );
}

function Title({ row, entity, children }: { row: Row; entity: string; children?: ReactNode }) {
  const { entity: meta } = useUecs();
  const def = meta(entity);
  return (
    <PageTitle title={String(row[def?.labelField ?? "title"] ?? "")} eyebrow={row.ref ? String(row.ref) : undefined} action={row.status ? <Pill status={String(row.status)} /> : undefined}>
      {children}
    </PageTitle>
  );
}

// ---------------------------------------------------------------- permits

export function PermitDetail({ id }: { id: string }) {
  const { api, can } = useUecs();
  const [res, reload] = useEntity("permits", id);
  const [conds, reloadConds] = useLoad(() => api.get<Page>(`/r/permit_conditions?permitId=${id}&limit=200`), [id]);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");
  const manage = can("permits.manage");
  return (
    <div>
      <BackLink href="/uecs/permits">All permits</BackLink>
      <Loaded resource={res} reload={reload}>
        {(p) => {
          const days = p.expiryDate ? daysUntil(String(p.expiryDate)) : null;
          return (
            <div className="space-y-4">
              <Title row={p} entity="permits" />
              {days !== null && days < 0 && ["active", "renewal_in_progress"].includes(p.status) && <Notice tone="warn">This permit expired on {formatDate(p.expiryDate)}.</Notice>}
              {days !== null && days >= 0 && days <= (p.renewalLeadDays ?? 90) && p.status === "active" && <Notice tone="warn">This permit expires in {days} day{days === 1 ? "" : "s"}. Start the renewal.</Notice>}
              <Steps
                steps={[{ key: "renewal", label: "Start the renewal", variant: "primary", hidden: !manage || !["active", "expired"].includes(p.status) || !p.expiryDate, note: "optional", noteLabel: "Note" }]}
                run={async (_k, body) => {
                  await api.post(`/permits/${id}/renewal`, body);
                  reload();
                }}
              />
              <EntityFacts entity="permits" row={p} onChanged={reload} />
              <Card title="Conditions">
                {message && <div className="mb-3"><Alert tone="success">{message}</Alert></div>}
                <Loaded resource={conds} reload={reloadConds} empty={(d) => (d.total === 0 && !adding ? "No conditions recorded yet." : null)}>
                  {(d) => (
                    <Table caption="Permit conditions" head={["No.", "Condition", "How often", "Next due", "Status", ""]}>
                      {d.rows.map((c) => (
                        <ConditionRow key={c.id} row={c} manage={manage} onRaised={(ref) => { setMessage(`Obligation ${ref} was created.`); reloadConds(); }} />
                      ))}
                    </Table>
                  )}
                </Loaded>
                {manage && !adding && <div className="mt-4 max-w-56"><Button variant="secondary" onClick={() => setAdding(true)}>Add a condition</Button></div>}
                {adding && <div className="mt-4"><EntityForm entity="permit_conditions" fixed={{ permitId: id }} onCancel={() => setAdding(false)} onSaved={() => { setAdding(false); reloadConds(); }} /></div>}
              </Card>
              <EvidenceCard entityType="permit" id={id} canUpload={can("documents.upload", "documents.manage")} category="permits_approvals" />
              <ReadPermitCard permitId={id} onAdded={reloadConds} />
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}

function ConditionRow({ row, manage, onRaised }: { row: Row; manage: boolean; onRaised: (ref: string) => void }) {
  const { api, can } = useUecs();
  const [open, setOpen] = useState(false);
  const [due, setDue] = useState(row.dueDate ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function raise() {
    setBusy(true);
    setError("");
    try {
      const r = await api.post<{ ref: string }>(`/permit-conditions/${row.id}/obligation`, { dueDate: due || null });
      setOpen(false);
      onRaised(r.ref);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <tr>
      <Td>{row.conditionNo}</Td>
      <Td strong>{row.title}<span className="block text-sm font-normal text-gray-700">{row.conditionText}</span></Td>
      <Td>{words(row.frequency)}</Td>
      <Td className="tabular-nums">{formatDate(row.dueDate)}</Td>
      <Td><Pill status={row.status} /></Td>
      <Td>
        {manage && can("obligations.manage", "permits.manage") && row.status === "active" && (
          open ? (
            <div className="min-w-56 space-y-2">
              {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
              <label className="block text-sm text-gray-700">Due date<input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="mt-1 h-11 w-full rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900" /></label>
              <Button onClick={raise} loading={busy} loadingLabel="Creating">Create obligation</Button>
            </div>
          ) : (
            <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-lg px-3 font-semibold text-primary-800 underline underline-offset-2 hover:bg-gray-100">Raise an obligation</button>
          )
        )}
      </Td>
    </tr>
  );
}

// ---------------------------------------------------------------- audits and findings

export function AuditDetail({ id }: { id: string }) {
  const { api, can } = useUecs();
  const [res, reload] = useEntity("audits", id);
  const [finds, reloadFinds] = useLoad(() => api.get<Page>(`/r/findings?auditId=${id}&limit=200`), [id]);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");
  const manage = can("audits.manage");
  return (
    <div>
      <BackLink href="/uecs/audits">All audits and inspections</BackLink>
      <Loaded resource={res} reload={reload}>
        {(a) => (
          <div className="space-y-4">
            <Title row={a} entity="audits" />
            <EntityFacts entity="audits" row={a} onChanged={reload} hide={["checklist"]} />
            <ChecklistCard auditId={id} template={a.checklist ? String(a.checklist) : ""} manage={manage} onFinding={reloadFinds} />
            <Card title="Findings">
              {message && <div className="mb-3"><Alert tone="success">{message}</Alert></div>}
              <Loaded resource={finds} reload={reloadFinds} empty={(d) => (d.total === 0 && !adding ? "No findings recorded." : null)}>
                {(d) => (
                  <Table caption="Findings" head={["Ref", "Finding", "Class", "Status", ""]}>
                    {d.rows.map((f) => (
                      <FindingRow key={f.id} row={f} onRaised={(ref) => { setMessage(`Non-compliance ${ref} was raised.`); reloadFinds(); }} />
                    ))}
                  </Table>
                )}
              </Loaded>
              {manage && !adding && <div className="mt-4 max-w-48"><Button variant="secondary" onClick={() => setAdding(true)}>Add a finding</Button></div>}
              {adding && <div className="mt-4"><EntityForm entity="findings" fixed={{ auditId: id }} onCancel={() => setAdding(false)} onSaved={() => { setAdding(false); reloadFinds(); }} /></div>}
              <p className="mt-3 text-sm text-gray-700">Classes such as major or minor are set by your organisation. <Link href="/uecs/registers/finding_classifications" className="underline underline-offset-2">Change them here</Link>.</p>
            </Card>
            <EvidenceCard entityType="audit" id={id} canUpload={can("documents.upload", "documents.manage")} category="audit_reports" />
          </div>
        )}
      </Loaded>
    </div>
  );
}

interface Check { id: string; position: number; text: string; result: string; note: string | null; findingId: string | null; findingRef: string | null; checkedByLabel: string | null }

/** The audit's checks, one result each. A failed check can raise a finding in one step. */
function ChecklistCard({ auditId, template, manage, onFinding }: { auditId: string; template: string; manage: boolean; onFinding: () => void }) {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.get<{ items: Check[]; total: number; done: number; failed: number }>(`/audits/${auditId}/checklist`), [auditId]);
  const [lines, setLines] = useState("");
  const [failing, setFailing] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  };
  return (
    <Card title="Checklist" hint="One line per check. Record a result for each. A failed check needs a note, and can become a finding.">
      {error && <div className="mb-3"><Alert>{error}</Alert></div>}
      <Loaded resource={res} reload={reload}>
        {(d) => (
          <div className="space-y-4">
            {d.total > 0 && <p className="text-base text-gray-900">{d.done} of {d.total} checked{d.failed ? `, ${d.failed} failed` : ""}.</p>}
            {d.total === 0 && <p className="text-base text-gray-700">No checks yet.</p>}
            <ul className="divide-y divide-gray-200">
              {d.items.map((c) => (
                <li key={c.id} className="py-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="min-w-0 text-base text-gray-900">{c.text}</p>
                    <Pill status={c.result === "pass" ? "compliant" : c.result === "fail" ? "non_compliant" : c.result === "not_applicable" ? "not_applicable" : "pending"} label={c.result === "pending" ? "Not checked" : c.result === "pass" ? "Pass" : c.result === "fail" ? "Fail" : "Not applicable"} />
                  </div>
                  {c.note && <p className="text-sm text-gray-800">{c.note}</p>}
                  {c.findingRef && <p className="text-sm text-gray-700">Raised as {c.findingRef}.</p>}
                  {manage && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {[["pass", "Pass"], ["not_applicable", "Not applicable"], ["pending", "Reset"]].map(([r, label]) => (
                        <button key={r} type="button" onClick={() => run(() => api.put(`/audits/${auditId}/checklist/${c.id}`, { result: r }))} disabled={c.result === r} className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-2 hover:bg-gray-100 disabled:opacity-50">{label}</button>
                      ))}
                      <button type="button" onClick={() => { setFailing(c.id); setNote(c.note ?? ""); }} className="min-h-11 rounded-lg px-3 font-semibold text-red-800 underline underline-offset-2 hover:bg-red-50">Fail</button>
                      {c.result === "fail" && !c.findingId && <button type="button" onClick={() => run(async () => { await api.post(`/audits/${auditId}/checklist/${c.id}/finding`, {}); onFinding(); })} className="min-h-11 rounded-lg px-3 font-semibold text-primary-800 underline underline-offset-2 hover:bg-gray-100">Raise a finding</button>}
                    </div>
                  )}
                  {failing === c.id && (
                    <div className="mt-2 space-y-2 rounded-lg bg-canvas p-3">
                      <TextAreaField label="What was found" name={`note-${c.id}`} value={note} onChange={(e) => setNote(e.target.value)} />
                      <div className="flex flex-wrap gap-2">
                        <div className="w-full sm:w-40"><Button onClick={() => run(async () => { await api.put(`/audits/${auditId}/checklist/${c.id}`, { result: "fail", note }); setFailing(null); })}>Record the failure</Button></div>
                        <div className="w-full sm:w-32"><Button variant="secondary" onClick={() => setFailing(null)}>Cancel</Button></div>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {manage && (
              <div className="space-y-3 rounded-lg bg-canvas p-3">
                <TextAreaField label="Add checks, one per line" name="lines" optional value={lines} onChange={(e) => setLines(e.target.value)} rows={4} />
                <div className="flex flex-wrap gap-2">
                  <div className="w-full sm:w-44"><Button onClick={() => run(async () => { await api.post(`/audits/${auditId}/checklist`, { lines }); setLines(""); })}>Add the checks</Button></div>
                  {d.total === 0 && template && <div className="w-full sm:w-64"><Button variant="secondary" onClick={() => run(() => api.post(`/audits/${auditId}/checklist`, { lines: template }))}>Use the checklist text</Button></div>}
                </div>
              </div>
            )}
          </div>
        )}
      </Loaded>
    </Card>
  );
}

function FindingRow({ row, onRaised }: { row: Row; onRaised: (ref: string) => void }) {
  const { api, can } = useUecs();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function raise() {
    setBusy(true);
    setError("");
    try {
      const r = await api.post<{ ref: string }>(`/findings/${row.id}/non-compliance`, {});
      onRaised(r.ref);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <tr>
      <Td>{row.ref}</Td>
      <Td strong>{row.title}{row.clauseReference && <span className="block text-sm font-normal text-gray-700">{row.clauseReference}</span>}</Td>
      <Td>{row.classificationIdLabel}</Td>
      <Td><Pill status={row.status} /></Td>
      <Td>
        {can("actions.manage") && (
          <div className="min-w-48">
            {error && <p role="alert" className="mb-1 text-sm text-red-800">{error}</p>}
            <button type="button" onClick={raise} disabled={busy} className="min-h-11 rounded-lg px-3 font-semibold text-primary-800 underline underline-offset-2 hover:bg-gray-100 disabled:opacity-50">{busy ? "Raising" : "Raise a non-compliance"}</button>
          </div>
        )}
      </Td>
    </tr>
  );
}

// ---------------------------------------------------------------- non-compliances and corrective actions

interface NcDetail { history: { to: string; note: string | null; at: string; byLabel: string | null }[]; actions: (Row & { status: string })[] }

export function NonComplianceDetail({ id }: { id: string }) {
  const { api, can } = useUecs();
  const [res, reload] = useEntity("non_compliances", id);
  const [more, reloadMore] = useLoad(() => api.get<NcDetail>(`/non-compliance-detail/${id}`), [id]);
  const [adding, setAdding] = useState(false);
  const manage = can("actions.manage");
  const refresh = () => { reload(); reloadMore(); };
  return (
    <div>
      <BackLink href="/uecs/non-compliances">All non-compliances</BackLink>
      <Loaded resource={res} reload={reload}>
        {(n) => (
          <div className="space-y-4">
            <Title row={n} entity="non_compliances" />
            <Steps
              steps={[
                { key: "investigate", label: "Start the investigation", variant: "primary", hidden: !manage || n.status !== "open", note: "optional", noteLabel: "Note" },
                { key: "close", label: "Close it", variant: "primary", hidden: !manage || n.status === "closed", note: "required", noteLabel: "Why it can be closed" },
                { key: "reopen", label: "Reopen it", hidden: !manage || n.status !== "closed", note: "required", noteLabel: "Why it is being reopened" },
              ]}
              run={async (key, body) => {
                await api.post(`/non-compliance-steps/${id}/${key}`, body);
                refresh();
              }}
            />
            <EntityFacts entity="non_compliances" row={n} onChanged={refresh} canEdit={n.status !== "closed"} />
            <Card title="Corrective actions" hint="Each action has one owner and a due date. A second person verifies it before it counts as done.">
              <Loaded resource={more} reload={reloadMore} empty={(d) => (d.actions.length === 0 && !adding ? "No actions yet." : null)}>
                {(d) => (
                  <Table caption="Corrective actions" head={["Ref", "Action", "Owner", "Due", "Status"]}>
                    {d.actions.map((a) => (
                      <tr key={a.id}>
                        <Td>{a.ref}</Td>
                        <Td strong><Link href={`/uecs/actions/${a.id}`} className="underline underline-offset-2">{a.title}</Link></Td>
                        <Td>{a.ownerLabel}</Td>
                        <Td>{formatDate(a.dueDate)}</Td>
                        <Td><Pill status={a.status} /></Td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Loaded>
              {manage && n.status !== "closed" && !adding && <div className="mt-4 max-w-48"><Button variant="secondary" onClick={() => setAdding(true)}>Add an action</Button></div>}
              {adding && <div className="mt-4"><EntityForm entity="corrective_actions" fixed={{ nonComplianceId: id }} onCancel={() => setAdding(false)} onSaved={() => { setAdding(false); refresh(); }} /></div>}
            </Card>
            <EvidenceCard entityType="non_compliance" id={id} canUpload={can("documents.upload", "documents.manage")} category="inspection_reports" />
            <Card title="History">{more.kind === "ok" ? <Timeline history={more.data.history} /> : <Empty>Loading.</Empty>}</Card>
          </div>
        )}
      </Loaded>
    </div>
  );
}

interface ActionRow {
  id: string; ref: string; title: string; status: string; storedStatus: string; ownerLabel: string | null; verifierLabel: string | null; dueDate: string | null;
  nonComplianceId: string | null; nonComplianceRef: string | null; nonComplianceTitle: string | null; completionNote: string | null; verificationNote: string | null; ownerId: string | null;
  history: { to: string; note: string | null; at: string; byLabel: string | null }[]; evidence: EvidenceFile[]; actionType: string;
}

export function ActionsList() {
  const { api } = useUecs();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [mine, setMine] = useState(false);
  const [offset, setOffset] = useState(0);
  const limit = 50;
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset), ...(q ? { q } : {}), ...(status ? { status } : {}), ...(mine ? { mine: "true" } : {}) }).toString();
  const [res, reload] = useLoad(() => api.get<Page<ActionRow>>(`/actions?${query}`), [query]);
  return (
    <div>
      <PageTitle title="Corrective actions">What has to be done to put things right, who owns it, and whether it has been checked.</PageTitle>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchBar value={q} onChange={(v) => { setQ(v); setOffset(0); }} placeholder="Search actions" />
        <FilterSelect label="Status" value={status} onChange={(v) => { setStatus(v); setOffset(0); }} options={["overdue", "not_started", "in_progress", "awaiting_verification", "completed", "reopened", "cancelled"].map((v) => ({ value: v, label: words(v) }))} />
        <label className="flex min-h-11 items-center gap-2 text-base text-gray-900"><input type="checkbox" checked={mine} onChange={(e) => { setMine(e.target.checked); setOffset(0); }} className="size-5" />Assigned to me</label>
      </div>
      <Loaded resource={res} reload={reload} empty={(d) => (d.total === 0 ? "No corrective actions match. Add them from a non-compliance." : null)}>
        {(d) => (
          <>
            <Table caption="Corrective actions" head={["Ref", "Action", "Non-compliance", "Owner", "Due", "Status"]}>
              {d.rows.map((a) => (
                <tr key={a.id}>
                  <Td>{a.ref}</Td>
                  <Td strong><Link href={`/uecs/actions/${a.id}`} className="underline underline-offset-2">{a.title}</Link></Td>
                  <Td>{a.nonComplianceRef}</Td>
                  <Td>{a.ownerLabel}</Td>
                  <Td className="tabular-nums">{formatDate(a.dueDate)}</Td>
                  <Td><Pill status={a.status} /></Td>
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

export function ActionDetail({ id }: { id: string }) {
  const { api, can, org } = useUecs();
  const [res, reload] = useLoad(() => api.get<ActionRow>(`/actions/${id}`), [id]);
  return (
    <div>
      <BackLink href="/uecs/actions">All corrective actions</BackLink>
      <Loaded resource={res} reload={reload}>
        {(a) => {
          const manage = can("actions.manage");
          const worker = manage || (a.ownerId === org?.member_id && can("actions.work"));
          const s = a.storedStatus;
          return (
            <div className="space-y-4">
              <PageTitle title={a.title} eyebrow={a.ref} action={<Pill status={a.status} />}>
                {a.nonComplianceId ? <>For <Link href={`/uecs/non-compliances/${a.nonComplianceId}`} className="underline underline-offset-2">{a.nonComplianceRef} {a.nonComplianceTitle}</Link></> : "Not linked to a non-compliance"}
              </PageTitle>
              <Steps
                steps={[
                  { key: "start", label: "Start work", variant: "primary", hidden: !worker || !["not_started", "reopened"].includes(s) },
                  { key: "complete", label: "Mark as done", variant: "primary", hidden: !worker || !["not_started", "in_progress", "reopened"].includes(s), note: "required", noteLabel: "What was done" },
                  { key: "verify", label: "Verify it", variant: "primary", hidden: !manage || s !== "awaiting_verification", note: "optional", noteLabel: "What you checked" },
                  { key: "reject", label: "Send it back", hidden: !manage || s !== "awaiting_verification", note: "required", noteLabel: "What is still missing" },
                  { key: "cancel", label: "Cancel it", hidden: !manage || ["completed", "cancelled"].includes(s), note: "required", noteLabel: "Why it is being cancelled" },
                  { key: "reopen", label: "Reopen it", hidden: !manage || !["completed", "cancelled"].includes(s), note: "required", noteLabel: "Why it is being reopened" },
                ]}
                run={async (key, body) => {
                  await api.post(`/actions/${id}/${key}`, body);
                  reload();
                }}
              />
              <Card title="Details">
                <Facts items={[{ label: "Type", value: words(a.actionType) }, { label: "Owner", value: a.ownerLabel }, { label: "To be verified by", value: a.verifierLabel }, { label: "Due", value: formatDate(a.dueDate) }, { label: "What was done", value: a.completionNote }, { label: "Verification note", value: a.verificationNote }]} />
              </Card>
              <Card title="Evidence"><Evidence entityType="corrective_action" entityId={id} files={a.evidence} canUpload={worker} onChanged={reload} category="corrective_action_evidence" /></Card>
              <Card title="History"><Timeline history={a.history} /></Card>
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}

// ---------------------------------------------------------------- submissions and correspondence

export function SubmissionDetail({ id }: { id: string }) {
  const { api, can } = useUecs();
  const [res, reload] = useEntity("submissions", id);
  const [more, reloadMore] = useLoad(() => api.get<{ history: NcDetail["history"] }>(`/submission-detail/${id}`), [id]);
  const manage = can("correspondence.manage");
  const refresh = () => { reload(); reloadMore(); };
  return (
    <div>
      <BackLink href="/uecs/submissions">All submissions</BackLink>
      <Loaded resource={res} reload={reload}>
        {(s) => (
          <div className="space-y-4">
            <Title row={s} entity="submissions" />
            <Steps
              steps={[
                { key: "send_for_review", label: "Send for internal review", variant: "primary", hidden: !manage || s.status !== "draft_prepared" },
                { key: "approve", label: "Approve for submission", variant: "primary", hidden: !manage || s.status !== "internal_review" },
                { key: "return", label: "Return for changes", hidden: !manage || s.status !== "internal_review", note: "required", noteLabel: "What needs to change" },
                { key: "record_submission", label: "Record that it was submitted", variant: "primary", hidden: !manage || s.status !== "approved_for_submission", extra: [{ key: "submittedOn", label: "Date submitted", type: "date" }, { key: "reference", label: "Submission reference" }] },
                { key: "record_acknowledgement", label: "Record the acknowledgement", variant: "primary", hidden: !manage || !["submitted_externally", "response_submitted"].includes(s.status), extra: [{ key: "acknowledgedOn", label: "Date acknowledged", type: "date" }] },
                { key: "record_query", label: "Record a query from the regulator", hidden: !manage || !["submitted_externally", "acknowledgement_received", "response_submitted"].includes(s.status), note: "required", noteLabel: "What the regulator asked" },
                { key: "record_response", label: "Record that we answered", variant: "primary", hidden: !manage || s.status !== "query_received" },
                { key: "close", label: "Close it", hidden: !manage || !["acknowledgement_received", "response_submitted"].includes(s.status) },
              ]}
              run={async (key, body) => {
                await api.post(`/submission-steps/${id}/${key}`, body);
                refresh();
              }}
            />
            <EntityFacts entity="submissions" row={s} onChanged={refresh} />
            <EvidenceCard entityType="submission" id={id} canUpload={can("documents.upload", "documents.manage")} category="regulatory_submissions" />
            <Card title="History">{more.kind === "ok" ? <Timeline history={more.data.history} /> : <Empty>Loading.</Empty>}</Card>
          </div>
        )}
      </Loaded>
    </div>
  );
}

export function GenericDetail({ entity, id, back, backLabel, evidenceType, category }: { entity: string; id: string; back: string; backLabel: string; evidenceType?: string; category?: string }) {
  const { can } = useUecs();
  const [res, reload] = useEntity(entity, id);
  return (
    <div>
      <BackLink href={back}>{backLabel}</BackLink>
      <Loaded resource={res} reload={reload}>
        {(row) => (
          <div className="space-y-4">
            <Title row={row} entity={entity} />
            <EntityFacts entity={entity} row={row} onChanged={reload} />
            {evidenceType && <EvidenceCard entityType={evidenceType} id={id} canUpload={can("documents.upload", "documents.manage")} category={category} />}
          </div>
        )}
      </Loaded>
    </div>
  );
}
