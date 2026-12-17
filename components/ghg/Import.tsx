"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Alert, Button } from "@/components/ui/form";
import { ghg, GhgFailure, MONTHS, type ImportReport } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { CompanyGate } from "./CompanyGate";
import { useGhg } from "./GhgContext";
import { SourcesExcel } from "./SourcesExcel";
import { Card, PageTitle, ReadOnlyNotice } from "./ui";

/** Upload NUPRC's own Excel. It is checked row by row first, and saved only when every row is fine. */
export function Import() {
  return <CompanyGate>{(companyId) => <Inner companyId={companyId} />}</CompanyGate>;
}

const ACTION_TEXT = { create: "New row", update: "Updates a saved row", error: "Has an error" } as const;

function Inner({ companyId }: { companyId: string }) {
  const { company, canWrite } = useGhg();
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState("");
  const [serverIssues, setServerIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState<"check" | "save" | null>(null);

  async function run(commit: boolean) {
    const token = getToken();
    if (!token || !file) return;
    setBusy(commit ? "save" : "check");
    setError("");
    setServerIssues([]);
    try {
      setReport(await ghg.importExcel(token, companyId, file, commit));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      if (e instanceof GhgFailure) setServerIssues(e.issues.map((i) => i.message));
      if (!commit) setReport(null);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <PageTitle eyebrow={company?.name} title="Upload a filled Excel">
        Use NUPRC&apos;s own inventory file (the same one you can download from the filing page). Every row goes through the same checks as the monthly form.
      </PageTitle>
      <ReadOnlyNotice />
      <Card title="1. Choose the file" hint="An .xlsx file up to 12 MB. Facilities must already be set up. Nothing is saved until you press Save.">
        <label htmlFor={inputId} className="mb-1 block text-base font-semibold text-gray-900">Excel file</label>
        <input
          id={inputId}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={!canWrite}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setReport(null);
            setError("");
            setServerIssues([]);
          }}
          className="block min-h-11 w-full max-w-xl rounded-lg border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 file:mr-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-base file:font-semibold file:text-gray-900"
        />
        <div className="mt-4 max-w-64">
          <Button variant="ghg" onClick={() => run(false)} loading={busy === "check"} loadingLabel="Checking" disabled={!file || !canWrite}>Check the file</Button>
        </div>
      </Card>

      {error && (
        <div className="mb-4 space-y-2">
          <Alert>{error}</Alert>
          {serverIssues.length > 0 && (
            <ul className="space-y-1 rounded-lg bg-red-50 px-4 py-3 text-base text-red-900">
              {serverIssues.slice(0, 20).map((m, i) => <li key={i}>{m}</li>)}
              {serverIssues.length > 20 && <li>and {serverIssues.length - 20} more.</li>}
            </ul>
          )}
        </div>
      )}

      {report && <Result report={report} busy={busy === "save"} onSave={() => run(true)} />}

      <SourcesExcel companyId={companyId} />
    </div>
  );
}

function Result({ report, busy, onSave }: { report: ImportReport; busy: boolean; onSave: () => void }) {
  const total = report.rows.length;
  return (
    <Card title={report.saved ? "Saved" : "2. What we found"}>
      {report.saved ? (
        <div className="mb-4"><Alert tone="success">{report.created} new and {report.updated} updated {report.created + report.updated === 1 ? "row" : "rows"} saved. Next, <Link href="/ghg/submission" className="font-semibold underline underline-offset-2">check the quarter</Link>.</Alert></div>
      ) : (
        <p className="mb-4 text-base text-gray-900">
          {total} {total === 1 ? "row" : "rows"} read: {report.created} new, {report.updated} to update, {report.errors} with errors{report.warnings ? `, ${report.warnings} to look at` : ""}.
        </p>
      )}

      {report.unknownFacilities.length > 0 && (
        <p className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-base text-amber-950">
          These facilities are not set up yet: {report.unknownFacilities.join(", ")}. <Link href="/ghg/facilities" className="font-semibold underline underline-offset-2">Add them under Facilities</Link>, then upload again.
        </p>
      )}

      <div tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-primary-700">
        <table className="w-full min-w-xl text-left text-base">
          <caption className="sr-only">Result for each row of the Excel</caption>
          <thead>
            <tr className="border-b border-gray-200 text-sm text-gray-700">
              <th scope="col" className="py-3 pr-4 font-normal">Excel row</th>
              <th scope="col" className="py-3 pr-4 font-normal">Facility and month</th>
              <th scope="col" className="py-3 pr-4 font-normal">Result</th>
              <th scope="col" className="py-3 font-normal">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {report.rows.slice(0, 300).map((r) => (
              <tr key={r.row} className="align-top">
                <td className="py-3 pr-4 tabular-nums text-gray-900">{r.row}</td>
                <td className="py-3 pr-4 text-gray-900">
                  {r.facility ?? "No facility"}
                  <span className="block text-sm text-gray-700">{r.month ? `${MONTHS[r.month - 1]} ${r.year ?? ""}` : ""} {r.category ?? ""}</span>
                </td>
                <td className="py-3 pr-4">
                  <span className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-semibold ${r.action === "error" ? "bg-red-50 text-red-900" : "bg-ghg-50 text-ghg-800"}`}>{ACTION_TEXT[r.action]}</span>
                </td>
                <td className="py-3 text-gray-900">
                  {r.issues.length === 0 ? <span className="text-gray-700">No problems.</span> : (
                    <ul className="space-y-1">
                      {r.issues.map((i, n) => (
                        <li key={n} className={i.severity === "error" ? "text-red-900" : "text-amber-950"}>
                          <span className="font-semibold">{i.severity === "error" ? "Fix: " : "Check: "}</span>
                          {i.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {report.rows.length > 300 && <p className="mt-3 text-sm text-gray-700">Showing the first 300 rows of {report.rows.length}.</p>}

      {!report.saved && (
        <div className="mt-6 max-w-sm space-y-2">
          <Button variant="ghg" onClick={onSave} loading={busy} loadingLabel="Saving" disabled={report.errors > 0 || total === 0}>
            Save {report.created + report.updated} {report.created + report.updated === 1 ? "row" : "rows"}
          </Button>
          {report.errors > 0 && <p className="text-sm text-gray-700">Nothing can be saved until every error is fixed in the Excel. Then check the file again.</p>}
        </div>
      )}
    </Card>
  );
}
