"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, TextAreaField, TextField } from "@/components/ui/form";
import { ghg, GhgFailure, STATUS_LABELS, type CheckResult, type Finding, type QuarterView, type SubmissionStatus } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { BasisCard, VerificationCard } from "./FilingExtras";
import { VersionsCard } from "./VersionsCard";
import { actionLabel, detailText } from "./labels";
import { Card, defaultQuarter, FileButton, PageTitle, QuarterPicker } from "./ui";

const STEPS: { status: SubmissionStatus[]; label: string }[] = [
  { status: ["not_started", "in_progress"], label: "Preparing" },
  { status: ["in_review"], label: "In review" },
  { status: ["reviewed"], label: "Reviewed" },
  { status: ["ready"], label: "Approved" },
  { status: ["submitted", "certificate_received"], label: "Sent to NUPRC" },
];

const OUTCOME_LABEL: Record<CheckResult["outcome"], string> = { pass: "Passed", fail: "Needs attention", not_applicable: "Does not apply yet", not_run: "Not run" };
const OUTCOME_LOOK: Record<CheckResult["outcome"], string> = {
  pass: "bg-ghg-50 text-ghg-800",
  fail: "bg-red-50 text-red-900",
  not_applicable: "bg-gray-100 text-gray-900",
  not_run: "bg-gray-100 text-gray-900",
};

export function Submission() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

function Inner({ companyId }: { companyId: string }) {
  const { company } = useGhg();
  const [{ year, quarter }, setPeriod] = useState(defaultQuarter);
  const load = useCallback((t: string) => ghg.quarter(t, companyId, year, quarter), [companyId, year, quarter]);
  const [res, reload] = useResource(load);

  return (
    <div>
      <PageTitle eyebrow={company?.name} title={`Q${quarter} ${year} filing`}>
        Every quarter is checked, reviewed by a second person, approved by a third, and only then sent to NUPRC.
      </PageTitle>
      <QuarterPicker year={year} quarter={quarter} onChange={(y, q) => setPeriod({ year: y, quarter: q })} />
      <Loaded resource={res} reload={reload}>
        {(d) => <Body d={d} companyId={companyId} year={year} quarter={quarter} reload={reload} />}
      </Loaded>
    </div>
  );
}

function Body({ d, companyId, year, quarter, reload }: { d: QuarterView; companyId: string; year: number; quarter: number; reload: () => void }) {
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const run = useCallback(
    async (step: Parameters<typeof ghg.step>[4], body: Record<string, unknown>, done: string) => {
      const token = getToken();
      if (!token) return;
      setError("");
      setNotice("");
      try {
        await ghg.step(token, companyId, year, quarter, step, body);
        setNotice(done);
        reload();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
        throw e;
      }
    },
    [companyId, year, quarter, reload],
  );

  const s = d.submission;
  const { canWrite } = useGhg();
  const editable = d.status === "not_started" || d.status === "in_progress";
  const stepIndex = STEPS.findIndex((x) => x.status.includes(d.status));

  return (
    <div>
      <Card title="Where this quarter stands">
        <ol className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-5" aria-label="Steps">
          {STEPS.map((x, i) => {
            const done = i < stepIndex;
            const current = i === stepIndex;
            return (
              <li
                key={x.label}
                aria-current={current ? "step" : undefined}
                className={`rounded-lg px-3 py-3 text-sm ${current ? "bg-ghg-50 font-semibold text-ghg-800" : done ? "bg-gray-100 text-gray-900" : "bg-white text-gray-700 outline outline-1 outline-gray-200"}`}
              >
                <span className="block">{i + 1}. {x.label}</span>
                <span className="block font-normal text-gray-700">{current ? "You are here" : done ? "Done" : "Later"}</span>
              </li>
            );
          })}
        </ol>
        <p className="text-base text-gray-900">
          <span className="font-semibold">{d.status === "not_started" && d.rows > 0 ? STATUS_LABELS.in_progress : STATUS_LABELS[d.status]}.</span> {d.rows} monthly {d.rows === 1 ? "row" : "rows"} entered.
        </p>
        <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-base sm:grid-cols-2">
          <Sign label="Prepared by" name={s?.prepared_by_name} />
          <Sign label="Reviewed by" name={s?.reviewed_by_name} on={s?.reviewed_on} />
          <Sign label="Approved by" name={s?.approved_by_name} on={s?.approved_on} />
          <Sign label="Sent to NUPRC" name={s?.submitted_on ? "Yes" : null} on={s?.submitted_on} />
          {s?.certificate_reference && <Sign label="NUPRC certificate" name={s.certificate_reference} />}
        </dl>
        {d.status === "in_progress" && s?.returned_reason && (
          <div className="mt-4">
            <Alert>Returned for changes: {s.returned_reason}</Alert>
          </div>
        )}
        {d.snapshots.length > 0 && (
          <p className="mt-3 text-sm text-gray-700">
            Locked copy {d.snapshots[d.snapshots.length - 1].version} kept, fingerprint {d.snapshots[d.snapshots.length - 1].content_hash.slice(0, 12)}.
          </p>
        )}
      </Card>

      {notice && <div className="mb-4"><Alert tone="success">{notice}</Alert></div>}
      {error && <div className="mb-4"><Alert>{error}</Alert></div>}

      <BasisCard companyId={companyId} year={year} quarter={quarter} editable={editable} canWrite={canWrite} current={{ report: s?.gwp_assessment_report ?? null, horizon: s?.gwp_horizon_years ?? null }} />
      <VerificationCard companyId={companyId} year={year} quarter={quarter} editable={editable} canWrite={canWrite} onChanged={reload} />

      <Card
        title="Checks"
        hint={`${d.report.openBlockers} must be fixed${d.report.waived ? `, ${d.report.waived} waived with a reason` : ""}, ${d.report.warnings} ${d.report.warnings === 1 ? "warning" : "warnings"}. A check that cannot run says so.`}
      >
        <ul className="divide-y divide-gray-200">
          {d.report.checks.map((c) => (
            <Check key={c.rule} c={c} canWaive={d.can.waive} onWaive={(f, reason, name) => run("waive", { rule: f.rule, facilityId: f.facilityId, reason, name }, "The finding is waived and the reason is kept.")} />
          ))}
        </ul>
      </Card>

      <Next d={d} run={run} />

      <Card title="Everything in one file" hint="The inventory Excel, the report in PDF and Word, the approved copy with its fingerprint, the evidence files for this quarter, and the leak detection report and management plan for the year when you have them. A list of every file with its checksum is inside. Whatever is not ready is left out and the read-me says why. The platform does not send it to NUPRC.">
        <div className="w-full sm:w-72"><FileButton path={`/companies/${companyId}/quarters/${year}/${quarter}/package`} label="Download submission package (zip)" disabled={d.rows === 0} /></div>
      </Card>
      <Card title="Excel and report">
        <p className="mb-4 text-base text-gray-700">
          The Excel is NUPRC&apos;s own file with this quarter filled in{d.status === "ready" || d.status === "submitted" || d.status === "certificate_received" ? ", taken from the approved copy" : ". It is marked as a draft until the quarter is approved"}.
        </p>
        <div className="flex flex-wrap gap-3">
          <div className="w-full sm:w-64"><Download companyId={companyId} year={year} quarter={quarter} disabled={d.rows === 0} /></div>
          <div className="w-full sm:w-64"><FileButton path={`/companies/${companyId}/quarters/${year}/${quarter}/report`} label="Download report (PDF)" disabled={d.rows === 0} /></div>
          <div className="w-full sm:w-64"><FileButton path={`/companies/${companyId}/quarters/${year}/${quarter}/report-word`} label="Download report (Word)" disabled={d.rows === 0} /></div>
          <div className="w-full sm:w-64"><FileButton path={`/companies/${companyId}/quarters/${year}/${quarter}/summary`} label="Download one-page summary (PDF)" disabled={d.rows === 0} /></div>
          <Link href="/ghg/report" className="flex h-12 w-full items-center justify-center rounded-lg border border-gray-500 bg-white px-4 text-base font-semibold text-gray-900 hover:bg-gray-100 sm:w-64">Write the report text</Link>
          <Link href="/ghg/import" className="flex h-12 w-full items-center justify-center rounded-lg border border-gray-500 bg-white px-4 text-base font-semibold text-gray-900 hover:bg-gray-100 sm:w-64">Upload a filled Excel</Link>
        </div>
      </Card>

      <VersionsCard companyId={companyId} year={year} quarter={quarter} refreshKey={d.status + d.snapshots.length} />

      <Trail companyId={companyId} refreshKey={d.status + d.rows} />
    </div>
  );
}

function Sign({ label, name, on }: { label: string; name?: string | null; on?: string | null }) {
  return (
    <div>
      <dt className="text-sm text-gray-700">{label}</dt>
      <dd className="text-base text-gray-900">{name ? `${name}${on ? `, ${String(on).slice(0, 10)}` : ""}` : "Not yet"}</dd>
    </div>
  );
}

function Check({ c, canWaive, onWaive }: { c: CheckResult; canWaive: boolean; onWaive: (f: Finding, reason: string, name: string) => Promise<void> }) {
  const allWaived = c.outcome === "fail" && c.findings.length > 0 && c.findings.every((f) => f.waiver);
  const label = allWaived ? "Waived" : c.outcome === "fail" && c.severity === "warn" ? "Warning" : OUTCOME_LABEL[c.outcome];
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 text-base font-semibold text-gray-900">{c.title}</p>
        <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${allWaived ? "bg-gray-100 text-gray-900" : OUTCOME_LOOK[c.outcome]}`}>
          {label}
        </span>
      </div>
      {c.note && <p className="mt-1 text-sm text-gray-700">{c.note}</p>}
      {c.findings.length > 0 && (
        <ul className="mt-2 space-y-2">
          {c.findings.map((f, i) => (
            <FindingRow key={`${f.rule}-${f.facilityId}-${i}`} f={f} canWaive={canWaive} onWaive={onWaive} />
          ))}
        </ul>
      )}
    </li>
  );
}

function FindingRow({ f, canWaive, onWaive }: { f: Finding; canWaive: boolean; onWaive: (f: Finding, reason: string, name: string) => Promise<void> }) {
  const [why, setWhy] = useState(false);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const block = f.severity === "block";

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      await onWaive(f, reason.trim(), name.trim());
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <li className={`rounded-lg px-4 py-3 text-base ${f.waiver ? "bg-gray-100 text-gray-900" : block ? "bg-red-50 text-red-900" : "bg-amber-50 text-amber-950"}`}>
      <p>
        <span className="font-semibold">{f.waiver ? "Waived: " : block ? "Fix: " : "Check: "}</span>
        {f.facility ? `${f.facility}. ` : ""}
        {f.message}
      </p>
      {f.waiver && <p className="mt-1 text-sm">Reason given by {f.waiver.by}: {f.waiver.reason}</p>}
      <div className="flex flex-wrap gap-x-4">
        <button type="button" onClick={() => setWhy(!why)} aria-expanded={why} className="inline-flex min-h-11 items-center text-sm underline underline-offset-2">
          {why ? "Hide the reason" : "Why?"}
        </button>
        {block && !f.waiver && canWaive && (
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex min-h-11 items-center text-sm underline underline-offset-2">
            {open ? "Cancel" : "Waive with a reason"}
          </button>
        )}
      </div>
      {why && <p className="text-sm">From: {f.clause}</p>}
      {open && (
        <form onSubmit={submit} className="mt-3 space-y-3 rounded-lg bg-white p-4 text-gray-900" noValidate>
          {err && <Alert>{err}</Alert>}
          <TextAreaField label="Why can this go ahead?" name="waiverReason" value={reason} onChange={(e) => setReason(e.target.value)} hint="This is kept with your name. Be specific." />
          <TextField label="Your full name" name="waiverName" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="max-w-48"><Button type="submit" variant="secondary" loading={busy} loadingLabel="Saving" disabled={reason.trim().length < 10 || name.trim().length < 3}>Waive this finding</Button></div>
        </form>
      )}
    </li>
  );
}

type Run = (step: Parameters<typeof ghg.step>[4], body: Record<string, unknown>, done: string) => Promise<void>;

/** Only the steps this person can take right now. The main one is the filled button. */
function Next({ d, run }: { d: QuarterView; run: Run }) {
  const c = d.can;
  const nothing = !c.requestReview && !c.review && !c.approve && !c.returnForChanges && !c.reopen && !c.markSubmitted && !c.recordCertificate;
  return (
    <Card title="Next step">
      {nothing && <NoStep d={d} />}
      {c.requestReview && (
        <ActionForm
          title="Ask for review"
          text="This locks the quarter's figures so the reviewer sees exactly what you entered. A second person must review it."
          fields={[{ name: "name", label: "Your full name", hint: "You sign as the person who prepared it." }]}
          button="Ask for review"
          primary
          onSubmit={(v) => run("request-review", { name: v.name }, "The quarter is locked and waiting for a reviewer.")}
        />
      )}
      {c.review && (
        <ActionForm
          title="Review this quarter"
          text="Check the figures and the checks above. You cannot review a quarter you asked to have reviewed."
          fields={[{ name: "name", label: "Your full name" }]}
          button="Mark as reviewed"
          primary
          onSubmit={(v) => run("review", { name: v.name }, "Reviewed. It now waits for an approver.")}
        />
      )}
      {c.approve && (
        <ActionForm
          title="Approve this quarter"
          text="Approving keeps a locked copy of every figure. You must not be the person who prepared or reviewed it."
          fields={[{ name: "name", label: "Your full name" }]}
          button="Approve this quarter"
          primary
          onSubmit={(v) => run("approve", { name: v.name }, "Approved. A locked copy is kept and the Excel is final.")}
        />
      )}
      {d.status === "reviewed" && !c.approve && d.report.openBlockers > 0 && (
        <p className="mb-4 text-base text-gray-700">Approval is blocked by {d.report.openBlockers} {d.report.openBlockers === 1 ? "finding" : "findings"} above. Fix {d.report.openBlockers === 1 ? "it" : "them"}, or an approver can waive with a reason.</p>
      )}
      {c.markSubmitted && (
        <ActionForm
          title="Record that it was sent to NUPRC"
          text="This platform does not send anything to NUPRC. After the operator has sent the Excel and report themselves, record the date here."
          fields={[{ name: "submittedOn", label: "Date sent", type: "date", initial: new Date().toISOString().slice(0, 10) }]}
          button="Mark as sent"
          primary
          onSubmit={(v) => run("mark-submitted", { submittedOn: v.submittedOn }, "Recorded as sent to NUPRC.")}
        />
      )}
      {c.recordCertificate && (
        <ActionForm
          title="Record the NUPRC certificate"
          text="When NUPRC replies with a certificate, enter its reference."
          fields={[{ name: "reference", label: "Certificate reference" }]}
          button="Record certificate"
          primary
          onSubmit={(v) => run("certificate", { reference: v.reference }, "Certificate recorded. This quarter is complete.")}
        />
      )}
      {c.returnForChanges && (
        <ActionForm
          title="Return for changes"
          text="Send it back to be corrected. The sign-offs are cleared and the quarter can be edited again."
          fields={[{ name: "reason", label: "What needs to change?", multiline: true }]}
          button="Return for changes"
          onSubmit={(v) => run("return", { reason: v.reason }, "Returned. The quarter can be edited again.")}
        />
      )}
      {c.reopen && (
        <ActionForm
          title="Reopen this quarter"
          text="Use this only if something was found before the quarter was sent. The approval and its locked copy stay on record."
          fields={[{ name: "reason", label: "Why is it being reopened?", multiline: true }]}
          button="Reopen the quarter"
          onSubmit={(v) => run("reopen", { reason: v.reason }, "Reopened. It must be reviewed and approved again.")}
        />
      )}
    </Card>
  );
}

function NoStep({ d }: { d: QuarterView }) {
  const text: Record<SubmissionStatus, string> = {
    not_started: "Enter monthly emissions first. Then ask for review here.",
    in_progress: d.rows === 0 ? "Enter monthly emissions first. Then ask for review here." : "You cannot ask for review with your role, or there is nothing to review yet.",
    in_review: "Waiting for a reviewer. It cannot be the person who asked for the review.",
    reviewed: "Waiting for an approver. It cannot be the person who prepared or reviewed it.",
    ready: "Approved. Waiting for an approver to record that it was sent to NUPRC.",
    submitted: "Sent. Waiting for an approver to record the NUPRC certificate.",
    certificate_received: "Complete. NUPRC has issued the certificate.",
  };
  return <p className="text-base text-gray-700">{text[d.status]}</p>;
}

interface FieldSpec {
  name: string;
  label: string;
  hint?: string;
  type?: string;
  multiline?: boolean;
  initial?: string;
}

function ActionForm({ title, text, fields, button, primary, onSubmit }: { title: string; text: string; fields: FieldSpec[]; button: string; primary?: boolean; onSubmit: (v: Record<string, string>) => Promise<void> }) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fields.map((f) => [f.name, f.initial ?? ""])));
  const [busy, setBusy] = useState(false);
  const ready = fields.every((f) => (values[f.name] ?? "").trim().length > 0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    try {
      await onSubmit(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.trim()])));
    } catch {
      // the message is shown above by the caller
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 max-w-xl space-y-3 last:mb-0" noValidate>
      <h3 className="text-base font-semibold text-gray-900">{title}</h3>
      <p className="text-base text-gray-700">{text}</p>
      {fields.map((f) =>
        f.multiline ? (
          <TextAreaField key={f.name} label={f.label} name={f.name} hint={f.hint} value={values[f.name] ?? ""} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
        ) : (
          <TextField key={f.name} label={f.label} name={f.name} type={f.type as "text" | "date" | undefined} hint={f.hint} value={values[f.name] ?? ""} onChange={(e) => setValues({ ...values, [f.name]: e.target.value })} />
        ),
      )}
      <div className="max-w-64">
        <Button type="submit" variant={primary ? "ghg" : "secondary"} loading={busy} loadingLabel="Saving" disabled={!ready}>
          {button}
        </Button>
      </div>
    </form>
  );
}

function Download({ companyId, year, quarter, disabled }: { companyId: string; year: number; quarter: number; disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function go() {
    const token = getToken();
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const { blob, name } = await ghg.downloadExcel(token, companyId, year, quarter);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof GhgFailure ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Button variant="ghg" onClick={go} loading={busy} loadingLabel="Preparing" disabled={disabled}>Download NUPRC Excel</Button>
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
    </div>
  );
}

function Trail({ companyId, refreshKey }: { companyId: string; refreshKey: string }) {
  const load = useCallback((t: string) => ghg.audit(t, companyId).then((rows) => ({ rows, refreshKey })), [companyId, refreshKey]);
  const [res, reload] = useResource(load);
  return (
    <Card title="Who did what" hint="Every change is recorded with the person and the time. Nothing here can be edited or removed.">
      <Loaded resource={res} reload={reload} empty={(d) => (d.rows.length === 0 ? "Nothing has been recorded yet." : null)}>
        {(d) => (
          <ul className="divide-y divide-gray-200">
            {d.rows.slice(0, 30).map((a, i) => (
              <li key={`${a.at}-${i}`} className="py-3 first:pt-0 last:pb-0">
                <p className="text-base text-gray-900">{actionLabel(a.action)}</p>
                <p className="text-sm text-gray-700">
                  {a.actor_email}, {new Date(a.at).toLocaleString("en-GB")}
                  {detailText(a.detail)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}

