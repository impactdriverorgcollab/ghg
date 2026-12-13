"use client";

import { useCallback, useState, type FormEvent } from "react";
import { Loaded, useResource } from "@/components/dashboard/resource";
import { Alert, Button, SelectField, TextField } from "@/components/ui/form";
import { ghg } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { Card } from "./ui";

interface Props {
  companyId: string;
  year: number;
  quarter: number;
  /** False once the quarter is in review or later. */
  editable: boolean;
  canWrite: boolean;
  onChanged: () => void;
}

/** Which assessment report and horizon the CO2e figures were converted with. A person declares it. The tool never assumes one. */
export function BasisCard({ companyId, year, quarter, editable, canWrite, current }: Omit<Props, "onChanged"> & { current: { report: string | null; horizon: number | null } }) {
  // NUPRC Guide 0024-2022 (Appendix D) converts methane with the AR6 20-year value, so that is preselected until a person declares otherwise.
  const unset = !current.report && !current.horizon;
  const [report, setReport] = useState(current.report ?? "AR6");
  const [horizon, setHorizon] = useState(current.horizon ? String(current.horizon) : current.report ? "" : "100");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await ghg.setBasis(token, companyId, year, quarter, { report, horizon });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Conversion basis" hint="Appendix C takes every gas already in tonnes CO2e. Say which assessment report and time horizon you used to convert methane and nitrous oxide. This is printed in the report.">
      <form onSubmit={submit} className="grid max-w-xl grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
        <SelectField label="Assessment report" name="gwpReport" value={report} disabled={!editable || !canWrite} onChange={(e) => setReport(e.target.value)}>
          <option value="">Not declared</option>
          <option value="AR4">AR4</option>
          <option value="AR5">AR5</option>
          <option value="AR6">AR6</option>
        </SelectField>
        <SelectField label="Time horizon" name="gwpHorizon" value={horizon} disabled={!editable || !canWrite} onChange={(e) => setHorizon(e.target.value)}>
          <option value="">Not declared</option>
          <option value="20">20 years</option>
          <option value="100">100 years</option>
        </SelectField>
        {editable && canWrite && (
          <div className="sm:col-span-2 space-y-3">
            {error && <Alert>{error}</Alert>}
            {unset && !saved && <p className="text-sm text-gray-700">AR6 with a 100 year horizon is filled in. It is the usual basis for regulatory and corporate reporting, alongside OGMP 2.0. NUPRC&apos;s own Excel header shows AR5 100 year values and its 2022 guideline uses an AR6 20 year value for one formula, so choose the basis your figures really used. It counts only once you save it.</p>}
            {saved && <Alert tone="success">Saved.</Alert>}
            <div className="max-w-48"><Button type="submit" variant="secondary" loading={busy} loadingLabel="Saving">Save basis</Button></div>
          </div>
        )}
      </form>
    </Card>
  );
}

/** Third-party assurance for the quarter, if the operator claims it. With none recorded, the verification check does not apply. */
export function VerificationCard({ companyId, year, quarter, editable, canWrite, onChanged }: Props) {
  const load = useCallback((t: string) => ghg.verifications(t, companyId, year, quarter), [companyId, year, quarter]);
  const [res, reload] = useResource(load);
  const empty = { verifier: "", scope: "", assuranceLevel: "", outcome: "", verifiedOn: "" };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function act(fn: (t: string) => Promise<unknown>, after?: () => void) {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await fn(token);
      after?.();
      reload();
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Third-party verification" hint="Only if an outside verifier has checked this quarter. If you leave this empty, the report says no assurance is claimed.">
      <Loaded resource={res} reload={reload}>
        {(rows) => (
          <>
            {rows.length > 0 && (
              <ul className="mb-4 divide-y divide-gray-200">
                {rows.map((v) => (
                  <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <p className="min-w-0 text-base text-gray-900">{v.verifier}. {v.assurance_level ?? "Level not stated"}, {v.verified_on ?? "date not stated"}. {v.outcome ?? ""}</p>
                    {editable && canWrite && <button type="button" onClick={() => act((t) => ghg.removeVerification(t, companyId, year, quarter, v.id))} className="min-h-11 text-sm underline underline-offset-2">Remove</button>}
                  </li>
                ))}
              </ul>
            )}
            {editable && canWrite && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void act((t) => ghg.saveVerification(t, companyId, year, quarter, f), () => setF(empty));
                }}
                className="grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-2"
                noValidate
              >
                <TextField label="Verifier" name="vName" value={f.verifier} onChange={set("verifier")} />
                <TextField label="Assurance level" name="vLevel" optional value={f.assuranceLevel} onChange={set("assuranceLevel")} placeholder="For example Limited" />
                <TextField label="Scope" name="vScope" optional value={f.scope} onChange={set("scope")} />
                <TextField label="Outcome" name="vOutcome" optional value={f.outcome} onChange={set("outcome")} />
                <TextField label="Date verified" name="vDate" type="date" optional value={f.verifiedOn} onChange={set("verifiedOn")} />
                <div className="sm:col-span-2 space-y-3">
                  {error && <Alert>{error}</Alert>}
                  <div className="max-w-48"><Button type="submit" variant="secondary" loading={busy} loadingLabel="Saving" disabled={!f.verifier.trim()}>Add verification</Button></div>
                </div>
              </form>
            )}
          </>
        )}
      </Loaded>
    </Card>
  );
}
