"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Alert, Button } from "@/components/ui/form";
import { ghg, GhgFailure, type SourceImportReport } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { useGhg } from "./GhgContext";
import { Card, FileButton } from "./ui";

/**
 * The source inventory (Appendix A) in Excel. NUPRC's own file covers only the monthly figures, so this is our template with the
 * Appendix A columns. Download it (it already holds the current sources), edit, upload. Checked row by row before anything is saved.
 */
export function SourcesExcel({ companyId }: { companyId: string }) {
  const { canWrite } = useGhg();
  const inputId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [report, setReport] = useState<SourceImportReport | null>(null);
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<string[]>([]);
  const [busy, setBusy] = useState<"check" | "save" | null>(null);

  async function run(commit: boolean) {
    const token = getToken();
    if (!token || !file) return;
    setBusy(commit ? "save" : "check");
    setError("");
    setIssues([]);
    try {
      const r = await ghg.importSources(token, companyId, file, commit);
      setReport(r);
      if (commit) {
        setFile(null);
        setFileKey((k) => k + 1);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      if (e instanceof GhgFailure) setIssues(e.issues.map((i) => i.message));
      if (!commit) setReport(null);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card title="Source inventory in Excel (Appendix A)" hint="Download the template, which already holds your current sources. Add or change rows, then upload it. A row that matches an existing source updates it. Facilities must already be set up.">
      <div className="mb-4 max-w-64"><FileButton path={`/companies/${companyId}/sources-template`} label="Download the template" /></div>
      <label htmlFor={inputId} className="mb-1 block text-base font-semibold text-gray-900">Filled template</label>
      <input
        key={fileKey}
        id={inputId}
        type="file"
        accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        disabled={!canWrite}
        onChange={(e) => {
          setFile(e.target.files?.[0] ?? null);
          setReport(null);
          setError("");
          setIssues([]);
        }}
        className="block min-h-11 w-full max-w-xl rounded-lg border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 file:mr-4 file:rounded-lg file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-base file:font-semibold file:text-gray-900"
      />
      <div className="mt-4 max-w-64"><Button variant="ghg" onClick={() => run(false)} loading={busy === "check"} loadingLabel="Checking" disabled={!file || !canWrite}>Check the file</Button></div>

      {error && (
        <div className="mt-4 space-y-2">
          <Alert>{error}</Alert>
          {issues.length > 0 && <ul className="space-y-1 rounded-lg bg-red-50 px-4 py-3 text-base text-red-900">{issues.slice(0, 20).map((m, i) => <li key={i}>{m}</li>)}</ul>}
        </div>
      )}

      {report && (
        <div className="mt-6">
          {report.saved ? (
            <Alert tone="success">{report.created} new and {report.updated} updated {report.created + report.updated === 1 ? "source" : "sources"} saved.</Alert>
          ) : (
            <p className="mb-3 text-base text-gray-900">{report.rows.length} rows read: {report.created} new, {report.updated} to update, {report.errors} with errors{report.warnings ? `, ${report.warnings} to look at` : ""}.</p>
          )}
          {report.unknownFacilities.length > 0 && (
            <p className="mb-3 rounded-lg bg-amber-50 px-4 py-3 text-base text-amber-950">These facilities are not set up yet: {report.unknownFacilities.join(", ")}. <Link href="/ghg/facilities" className="font-semibold underline underline-offset-2">Add them under Facilities</Link>, then upload again.</p>
          )}
          <ul className="divide-y divide-gray-200">
            {report.rows.map((r) => (
              <li key={r.row} className="py-3">
                <p className="text-base text-gray-900">Row {r.row}: {r.facility ?? "No facility"}{r.category ? `, ${r.category}` : ""}{r.equipment ? ` / ${r.equipment}` : ""}. <span className={r.action === "error" ? "font-semibold text-red-900" : "font-semibold text-ghg-800"}>{r.action === "create" ? "New" : r.action === "update" ? "Updates a saved source" : "Has an error"}</span></p>
                {r.issues.map((i, n) => <p key={n} className={`text-sm ${i.severity === "error" ? "text-red-900" : "text-amber-950"}`}>{i.severity === "error" ? "Fix: " : "Check: "}{i.message}</p>)}
              </li>
            ))}
          </ul>
          {!report.saved && (
            <div className="mt-4 max-w-sm space-y-2">
              <Button variant="ghg" onClick={() => run(true)} loading={busy === "save"} loadingLabel="Saving" disabled={report.errors > 0}>Save {report.created + report.updated} {report.created + report.updated === 1 ? "source" : "sources"}</Button>
              {report.errors > 0 && <p className="text-sm text-gray-700">Nothing can be saved until every error is fixed in the Excel. Then check the file again.</p>}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
