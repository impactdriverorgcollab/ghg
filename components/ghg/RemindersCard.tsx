"use client";

import { useState } from "react";
import { Alert, Button } from "@/components/ui/form";
import { reminderApi } from "@/lib/ghg";
import { getToken } from "@/lib/session";
import { Card } from "./ui";

/** Whether this company gets the emails and notices before the submission date. The date itself is set by the administrator. */
export function RemindersCard({ companyId, enabled, onSaved }: { companyId: string; enabled: boolean; onSaved: (message: string) => void }) {
  const [on, setOn] = useState(enabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await reminderApi.company(token, companyId, on);
      onSaved(on ? "Reminders are on for your company." : "Reminders are off for your company.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Deadline reminders" hint="Before the submission date, the people who prepare, review and approve are reminded if the quarter is not approved yet. You can switch this off for your company.">
      <div className="max-w-xl space-y-3">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base text-gray-900">
          <input type="checkbox" className="size-5" checked={on} onChange={(e) => setOn(e.target.checked)} />
          Remind my company before the submission date
        </label>
        {error && <Alert>{error}</Alert>}
        <div className="max-w-48"><Button variant="secondary" loading={busy} loadingLabel="Saving" disabled={on === enabled} onClick={() => void save()}>Save</Button></div>
      </div>
    </Card>
  );
}
