"use client";

import { useState, type FormEvent } from "react";
import { Alert, Button, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { DataRequests } from "./Account";
import { Card, FilterSelect, ImportCard, Loaded, Notice, PageTitle, Pill, Steps, Table, Td, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import { formatDate, words, type Page } from "@/lib/uecs";

interface Customer { id: string; name: string; package: string; status: string; createdAt: string; members: number; assets: number }

/** Impact Driver staff: customers, their package and status. Staff do not see customer records. */
export function Customers() {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.root.get<Customer[]>("/admin/orgs"), []);
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <div>
      <PageTitle title="Customers" action={!adding ? <div className="w-full sm:w-52"><Button onClick={() => setAdding(true)}>Set up a customer</Button></div> : undefined}>
        Set up a company and invite its first administrator. You see the list and the package. You do not see the obligations, permits or documents.
      </PageTitle>
      {message && <Notice>{message}</Notice>}
      {adding && <Card title="Set up a customer"><CustomerForm onCancel={() => setAdding(false)} onDone={(m) => { setAdding(false); setMessage(m); reload(); }} /></Card>}
      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No customers yet." : null)}>
        {(rows) => (
          <Table caption="Customers" head={["Company", "Package", "People", "Assets", "Since", "Status", ""]}>
            {rows.map((c) => <CustomerRow key={c.id} c={c} onChanged={reload} />)}
          </Table>
        )}
      </Loaded>
      <DataRequests />
      <MfaReset />
    </div>
  );
}

/** A person lost their phone and their recovery codes. Staff reset the code after checking who is asking. */
function MfaReset() {
  const { api } = useUecs();
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  async function go(e: FormEvent) {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      await api.root.post("/admin/mfa/reset", { email, reason });
      setMessage(`The sign-in code for ${email} was reset. They will set it up again at their next sign-in.`);
      setEmail("");
      setReason("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    }
  }
  return (
    <Card title="Reset a sign-in code" hint="Only after you have checked, by another route, that the person asking is who they say. It is recorded in the history.">
      <form onSubmit={go} noValidate className="space-y-3">
        {error && <Alert>{error}</Alert>}
        {message && <Alert tone="success">{message}</Alert>}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField label="Their email address" name="mfaEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <TextField label="How you checked" name="mfaReason" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <div className="max-w-48"><Button type="submit">Reset the code</Button></div>
      </form>
    </Card>
  );
}

function CustomerRow({ c, onChanged }: { c: Customer; onChanged: () => void }) {
  const { api } = useUecs();
  const [error, setError] = useState("");
  async function change(body: Record<string, string>) {
    setError("");
    try {
      await api.root.put(`/admin/orgs/${c.id}`, body);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  }
  return (
    <tr>
      <Td strong>{c.name}</Td>
      <Td>
        <label className="sr-only" htmlFor={`pkg-${c.id}`}>Package for {c.name}</label>
        <select id={`pkg-${c.id}`} value={c.package} onChange={(e) => change({ package: e.target.value })} className="h-11 rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900">
          {["essential", "professional", "enterprise"].map((p) => <option key={p} value={p}>{words(p)}</option>)}
        </select>
      </Td>
      <Td className="tabular-nums">{c.members}</Td>
      <Td className="tabular-nums">{c.assets}</Td>
      <Td>{formatDate(c.createdAt)}</Td>
      <Td><Pill status={c.status} /></Td>
      <Td>
        <button type="button" onClick={() => change({ status: c.status === "active" ? "suspended" : "active" })} className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-2 hover:bg-gray-100">{c.status === "active" ? "Suspend" : "Lift suspension"}</button>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      </Td>
    </tr>
  );
}

function CustomerForm({ onDone, onCancel }: { onDone: (message: string) => void; onCancel: () => void }) {
  const { api } = useUecs();
  const [v, setV] = useState<Record<string, string>>({ package: "essential" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.root.post("/admin/orgs", v);
      onDone(`${v.name} was set up and an invitation was sent to ${v.adminEmail}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Company name" name="name" value={v.name ?? ""} onChange={set("name")} />
        <TextField label="Administrator's email" name="adminEmail" type="email" inputMode="email" value={v.adminEmail ?? ""} onChange={set("adminEmail")} />
        <TextField label="Administrator's name" name="adminName" optional value={v.adminName ?? ""} onChange={set("adminName")} />
        <SelectField label="Package" name="package" value={v.package} onChange={set("package")}>
          {["essential", "professional", "enterprise"].map((p) => <option key={p} value={p}>{words(p)}</option>)}
        </SelectField>
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-44"><Button type="submit" loading={busy} loadingLabel="Setting up">Set up and invite</Button></div>
        <div className="w-full sm:w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </form>
  );
}

interface Instrument { id: string; title: string; regulator: string | null; instrumentType: string; status: string; referenceNumber: string | null; approvedRequirements: number; draftRequirements: number }
interface Req { id: string; title: string; instrument: string; version: number; status: string; frequency: string; changeNote: string | null }

/** Impact Driver staff keep the library: draft, review, approve, and version. A second person approves everything. */
export function LibraryKeeping() {
  const { api } = useUecs();
  const [status, setStatus] = useState("");
  const [inst, reloadInst] = useLoad(() => api.root.get<Instrument[]>(`/library/instruments${status ? `?status=${status}` : ""}`), [status]);
  const [reqs, reloadReqs] = useLoad(() => api.root.get<Page<Req>>(`/library/requirements?limit=200${status ? `&status=${status}` : ""}`), [status]);
  const [addingInst, setAddingInst] = useState(false);
  const [addingReq, setAddingReq] = useState(false);
  const refresh = () => { reloadInst(); reloadReqs(); };
  return (
    <div className="space-y-6">
      <PageTitle title="Library keeping">
        Nothing here reaches customers until it is approved by someone other than its author. Write requirements from the published instrument and cite the source.
      </PageTitle>
      <FilterSelect label="Status" value={status} onChange={setStatus} options={["draft", "in_review", "approved", "superseded", "withdrawn"].map((v) => ({ value: v, label: words(v) }))} />
      <Card title="Instruments">
        <Loaded resource={inst} reload={reloadInst} empty={(d) => (d.length === 0 ? "No instruments." : null)}>
          {(rows) => (
            <Table caption="Instruments" head={["Instrument", "Regulator", "Type", "Status", "Requirements", ""]}>
              {rows.map((i) => (
                <tr key={i.id}>
                  <Td strong>{i.title}</Td>
                  <Td>{i.regulator}</Td>
                  <Td>{words(i.instrumentType)}</Td>
                  <Td><Pill status={i.status} /></Td>
                  <Td className="tabular-nums">{i.approvedRequirements} live, {i.draftRequirements} draft</Td>
                  <Td><InstrumentSteps i={i} onChanged={refresh} /></Td>
                </tr>
              ))}
            </Table>
          )}
        </Loaded>
        {!addingInst && <div className="mt-4 max-w-48"><Button variant="secondary" onClick={() => setAddingInst(true)}>Add an instrument</Button></div>}
        {addingInst && <div className="mt-4"><InstrumentForm onCancel={() => setAddingInst(false)} onDone={() => { setAddingInst(false); refresh(); }} /></div>}
      </Card>
      <ImportCard root title="Load requirements from a spreadsheet" hint="One requirement per row, each into an instrument that already exists. Every row becomes a draft, and someone other than you still has to approve it. Write the text from the published instrument and say where it came from." path="/library/import" templatePath="/library/import/template" onDone={refresh} />
      <Card title="Requirements">
        <Loaded resource={reqs} reload={reloadReqs} empty={(d) => (d.total === 0 ? "No requirements." : null)}>
          {(d) => (
            <Table caption="Requirements" head={["Requirement", "Instrument", "Version", "Status", ""]}>
              {d.rows.map((r) => (
                <tr key={r.id}>
                  <Td strong>{r.title}</Td>
                  <Td>{r.instrument}</Td>
                  <Td className="tabular-nums">{r.version}</Td>
                  <Td><Pill status={r.status} /></Td>
                  <Td><RequirementSteps r={r} onChanged={refresh} /></Td>
                </tr>
              ))}
            </Table>
          )}
        </Loaded>
        {!addingReq && inst.kind === "ok" && <div className="mt-4 max-w-56"><Button variant="secondary" onClick={() => setAddingReq(true)}>Add a requirement</Button></div>}
        {addingReq && inst.kind === "ok" && <div className="mt-4"><RequirementForm instruments={inst.data} onCancel={() => setAddingReq(false)} onDone={() => { setAddingReq(false); refresh(); }} /></div>}
      </Card>
    </div>
  );
}

function InstrumentSteps({ i, onChanged }: { i: Instrument; onChanged: () => void }) {
  const { api } = useUecs();
  return (
    <Steps
      steps={[
        { key: "in_review", label: "Send for review", hidden: i.status !== "draft" },
        { key: "approved", label: "Approve", variant: "primary", hidden: !["draft", "in_review"].includes(i.status) },
        { key: "withdrawn", label: "Withdraw", hidden: i.status === "withdrawn" || i.status === "draft" },
      ]}
      run={async (key) => {
        await api.root.put(`/library/instruments/${i.id}/status`, { status: key });
        onChanged();
      }}
    />
  );
}

function RequirementSteps({ r, onChanged }: { r: Req; onChanged: () => void }) {
  const { api } = useUecs();
  return (
    <Steps
      steps={[
        { key: "submit", label: "Send for review", hidden: r.status !== "draft" },
        { key: "approve", label: "Approve", variant: "primary", hidden: !["draft", "in_review"].includes(r.status) },
        { key: "versions", label: "Make a new version", hidden: r.status !== "approved", note: "required", noteLabel: "What is changing and why" },
      ]}
      run={async (key, body) => {
        await api.root.post(`/library/requirements/${r.id}/${key}`, key === "versions" ? { changeNote: body.note } : {});
        onChanged();
      }}
    />
  );
}

function InstrumentForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { api } = useUecs();
  const [regs] = useLoad(() => api.root.get<{ id: string; shortName: string }[]>("/library/regulators"), []);
  const [v, setV] = useState<Record<string, string>>({ instrumentType: "regulation" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.root.post("/library/instruments", v);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-lg bg-canvas p-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Title" name="title" value={v.title ?? ""} onChange={set("title")} />
        <TextField label="Reference number" name="referenceNumber" optional value={v.referenceNumber ?? ""} onChange={set("referenceNumber")} />
        <SelectField label="Regulator" name="regulatorId" optional value={v.regulatorId ?? ""} onChange={set("regulatorId")}>
          <option value="">Choose one</option>
          {regs.kind === "ok" && regs.data.map((r) => <option key={r.id} value={r.id}>{r.shortName}</option>)}
        </SelectField>
        <SelectField label="Type" name="instrumentType" value={v.instrumentType} onChange={set("instrumentType")}>
          {["act", "regulation", "guideline", "directive", "template", "standard", "other"].map((t) => <option key={t} value={t}>{words(t)}</option>)}
        </SelectField>
        <TextField label="Published on" name="publishedDate" type="date" optional value={v.publishedDate ?? ""} onChange={set("publishedDate")} />
        <TextField label="In force from" name="effectiveDate" type="date" optional value={v.effectiveDate ?? ""} onChange={set("effectiveDate")} />
        <TextField label="Source address" name="sourceUrl" type="url" optional value={v.sourceUrl ?? ""} onChange={set("sourceUrl")} />
      </div>
      <TextAreaField label="Summary" name="summary" optional value={v.summary ?? ""} onChange={set("summary")} />
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-44"><Button type="submit" loading={busy} loadingLabel="Saving">Save instrument</Button></div>
        <div className="w-full sm:w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </form>
  );
}

function RequirementForm({ instruments, onDone, onCancel }: { instruments: Instrument[]; onDone: () => void; onCancel: () => void }) {
  const { api } = useUecs();
  const [v, setV] = useState<Record<string, string | boolean>>({ frequency: "event_driven", submissionRequired: false });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.root.post("/library/requirements", v);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }
  const s = (k: string) => String(v[k] ?? "");
  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-lg bg-canvas p-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField label="Instrument" name="instrumentId" value={s("instrumentId")} onChange={set("instrumentId")}>
          <option value="">Choose one</option>
          {instruments.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
        </SelectField>
        <TextField label="Section or clause" name="section" optional value={s("section")} onChange={set("section")} />
        <TextField label="Title" name="title" value={s("title")} onChange={set("title")} />
        <SelectField label="How often" name="frequency" value={s("frequency")} onChange={set("frequency")}>
          {["once", "annual", "semi_annual", "quarterly", "monthly", "weekly", "daily", "event_driven", "continuous"].map((t) => <option key={t} value={t}>{words(t)}</option>)}
        </SelectField>
      </div>
      <TextAreaField label="What it requires" name="requirementText" value={s("requirementText")} onChange={set("requirementText")} rows={5} />
      <TextAreaField label="Deadline, in the regulation's words" name="deadlineNote" optional value={s("deadlineNote")} onChange={set("deadlineNote")} />
      <TextAreaField label="Evidence expected" name="evidenceRequired" optional value={s("evidenceRequired")} onChange={set("evidenceRequired")} />
      <TextField label="Source" name="sourceNote" optional value={s("sourceNote")} onChange={set("sourceNote")} hint="Where the text was taken from." />
      <label className="flex min-h-11 items-center gap-3 text-base text-gray-900"><input type="checkbox" className="size-5" checked={v.submissionRequired === true} onChange={(e) => setV((x) => ({ ...x, submissionRequired: e.target.checked }))} />It must be submitted to the regulator</label>
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-44"><Button type="submit" loading={busy} loadingLabel="Saving">Save requirement</Button></div>
        <div className="w-full sm:w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </form>
  );
}
