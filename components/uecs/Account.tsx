"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Alert, Button, CheckboxField, TextAreaField } from "@/components/ui/form";
import { MfaCard } from "./Mfa";
import { Card, FileButton, Loaded, PageTitle, Pill, Table, Td, useLoad } from "./kit";
import { useUecs } from "./UecsContext";
import { formatDateTime, UECS_NAME } from "@/lib/uecs";

interface Session { id: string; createdAt: string; lastUsedAt: string | null; expiresAt: string | null; current: boolean }

/** Where this person is signed in, with a way to end the others. */
export function Account() {
  const { api, signOut } = useUecs();
  const [res, reload] = useLoad(() => api.root.get<Session[]>("/sessions"), []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function endOthers() {
    setBusy(true);
    setError("");
    try {
      await api.root.del("/sessions/others");
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function end(id: string) {
    setError("");
    try {
      await api.root.del(`/sessions/${id}`);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  }
  return (
    <div className="space-y-4">
      <PageTitle title="Your account">Where you are signed in. If you do not recognise a session, end it, then change your password.</PageTitle>
      {error && <Alert>{error}</Alert>}
      <MfaCard />
      <Card title="Sessions">
        <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No active sessions." : null)}>
          {(rows) => (
            <>
              <Table caption="Sessions" head={["Signed in", "Last used", "Ends", ""]}>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <Td strong>{formatDateTime(s.createdAt)} {s.current && <Pill status="active" label="This device" />}</Td>
                    <Td>{formatDateTime(s.lastUsedAt) || "Not used since"}</Td>
                    <Td>{s.expiresAt ? formatDateTime(s.expiresAt) : "When you sign out"}</Td>
                    <Td>{!s.current && <button type="button" onClick={() => end(s.id)} className="min-h-11 rounded-lg px-3 font-semibold text-red-800 underline underline-offset-2 hover:bg-red-50">End this session</button>}</Td>
                  </tr>
                ))}
              </Table>
              {rows.length > 1 && (
                <div className="mt-4 max-w-72">
                  <Button variant="secondary" onClick={endOthers} loading={busy} loadingLabel="Ending">Sign out everywhere else</Button>
                </div>
              )}
            </>
          )}
        </Loaded>
        <div className="mt-4 max-w-48">
          <Button variant="secondary" onClick={signOut}>Sign out here</Button>
        </div>
      </Card>
    </div>
  );
}

interface Pref { key: string; label: string; hint: string; inApp: boolean; email: boolean }

/** What each person wants to hear about, and how. */
export function NotificationChoices() {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.root.get<Pref[]>("/notification-preferences"), []);
  const [error, setError] = useState("");
  async function change(p: Pref, patch: Partial<Pref>) {
    setError("");
    try {
      await api.root.put("/notification-preferences", { preferences: [{ key: p.key, inApp: patch.inApp ?? p.inApp, email: patch.email ?? p.email }] });
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  }
  return (
    <Card title="What you hear about" hint="Choose how each kind of notice reaches you. Deadlines that are legal duties are still on the calendar and in your registers whatever you choose here.">
      {error && <Alert>{error}</Alert>}
      <Loaded resource={res} reload={reload}>
        {(prefs) => (
          <ul className="divide-y divide-gray-200">
            {prefs.map((p) => (
              <li key={p.key} className="py-3">
                <p className="text-base font-semibold text-gray-900">{p.label}</p>
                <p className="mb-1 text-sm text-gray-700">{p.hint}</p>
                <div className="flex flex-wrap gap-x-6">
                  <CheckboxField label="Show in the app" checked={p.inApp} onChange={(v) => change(p, { inApp: v })} />
                  <CheckboxField label="Send an email" checked={p.email} onChange={(v) => change(p, { email: v })} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}

interface DataRequest { id: string; kind: string; status: string; note: string | null; handledNote: string | null; createdAt: string }

/** The organisation's data belongs to the organisation: a full copy on demand, and a way to ask for deletion. */
export function DataCard() {
  const { api, can } = useUecs();
  const [res, reload] = useLoad(() => api.get<DataRequest[]>("/data/requests").catch(() => [] as DataRequest[]), []);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (!can("org.manage")) return null;
  async function ask() {
    setBusy(true);
    setError("");
    try {
      await api.post("/data/deletion-request", { note });
      setAsking(false);
      setNote("");
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Your data" hint="Your records belong to your company. You can take a full copy at any time.">
      <div className="space-y-4">
        <div className="max-w-72">
          <FileButton path="/data/export" label="Download a full copy" variant="primary" />
          <p className="mt-2 text-sm text-gray-700">A zip with every register as a data file, every uploaded file with its checksum, and the history. Large organisations can take a minute.</p>
        </div>
        <div>
          <h3 className="text-base font-semibold text-gray-900">Ask for your data to be deleted</h3>
          <p className="mb-2 text-sm text-gray-700">Regulatory records may have to be kept, and a deletion cannot be undone, so Impact Driver handles each request with you. Nothing is deleted automatically. Take a full copy first.</p>
          <Loaded resource={res} reload={reload}>
            {(rows) => (
              <>
                {rows.length > 0 && (
                  <ul className="mb-3 space-y-1 text-base text-gray-900">
                    {rows.map((r) => (
                      <li key={r.id}>
                        Deletion requested on {formatDateTime(r.createdAt)}: <Pill status={r.status === "requested" ? "pending" : r.status === "done" ? "completed" : "rejected"} label={r.status === "requested" ? "Waiting" : r.status === "done" ? "Done" : "Declined"} />
                        {r.handledNote ? ` ${r.handledNote}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
                {!asking && !rows.some((r) => r.status === "requested") && <div className="max-w-64"><Button variant="secondary" onClick={() => setAsking(true)}>Request deletion</Button></div>}
              </>
            )}
          </Loaded>
          {asking && (
            <div className="mt-3 space-y-3 rounded-lg bg-canvas p-4">
              {error && <Alert>{error}</Alert>}
              <TextAreaField label="Why, and what should be deleted" name="note" optional value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex flex-wrap gap-3">
                <div className="w-full sm:w-52"><Button onClick={ask} loading={busy} loadingLabel="Sending">Send the request</Button></div>
                <div className="w-full sm:w-32"><Button variant="secondary" onClick={() => setAsking(false)}>Cancel</Button></div>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

interface StaffRequest { id: string; organisation: string; kind: string; status: string; note: string | null; handledNote: string | null; createdAt: string }

/** For Impact Driver staff: which organisations have asked for deletion. */
export function DataRequests() {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.root.get<StaffRequest[]>("/admin/data-requests"), []);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  async function handle(id: string, status: "done" | "declined") {
    setError("");
    try {
      await api.root.put(`/admin/data-requests/${id}`, { status, note });
      setOpen(null);
      setNote("");
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  }
  return (
    <Card title="Data requests" hint="Handle each one with the organisation. Deleting records cannot be undone, and some must be kept by law.">
      <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No requests." : null)}>
        {(rows) => (
          <ul className="divide-y divide-gray-200">
            {rows.map((r) => (
              <li key={r.id} className="py-3 text-base text-gray-900">
                <p><span className="font-semibold">{r.organisation}</span> asked for deletion on {formatDateTime(r.createdAt)}. <Pill status={r.status === "requested" ? "pending" : r.status === "done" ? "completed" : "rejected"} label={r.status === "requested" ? "Waiting" : r.status === "done" ? "Done" : "Declined"} /></p>
                {r.note && <p className="text-gray-800">{r.note}</p>}
                {r.handledNote && <p className="text-gray-800">Outcome: {r.handledNote}</p>}
                {r.status === "requested" && open !== r.id && <button type="button" onClick={() => setOpen(r.id)} className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-2 hover:bg-gray-100">Record the outcome</button>}
                {open === r.id && (
                  <div className="mt-2 space-y-3 rounded-lg bg-canvas p-3">
                    {error && <Alert>{error}</Alert>}
                    <TextAreaField label="What was done, or why it was declined" name="outcome" value={note} onChange={(e) => setNote(e.target.value)} />
                    <div className="flex flex-wrap gap-3">
                      <div className="w-full sm:w-44"><Button onClick={() => handle(r.id, "done")}>Mark as done</Button></div>
                      <div className="w-full sm:w-44"><Button variant="secondary" onClick={() => handle(r.id, "declined")}>Decline</Button></div>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Loaded>
    </Card>
  );
}

// ---------------------------------------------------------------- terms and privacy

/**
 * Plain-language terms and privacy notice, written from what the product does. They are drafts: a lawyer has to check them against the
 * Nigeria Data Protection Act 2023 and the commercial terms before anyone relies on them, and each page says so.
 */
function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-canvas px-4 py-10">
      <article className="mx-auto max-w-2xl space-y-6 rounded-2xl bg-white p-6 sm:p-10">
        <p className="text-base font-semibold text-gray-900">{UECS_NAME}</p>
        <h1 className="text-3xl font-semibold tracking-tight text-gray-900">{title}</h1>
        <p role="note" className="rounded-lg bg-amber-50 px-4 py-3 text-base text-amber-950">This is a draft. It has not yet been checked by a lawyer against the Nigeria Data Protection Act 2023, and the commercial terms are still to be agreed.</p>
        {children}
        <p className="text-base text-gray-700"><Link href="/uecs/sign-in" className="font-semibold underline underline-offset-2">Back to sign in</Link></p>
      </article>
    </main>
  );
}
const H = ({ children }: { children: ReactNode }) => <h2 className="text-xl font-semibold text-gray-900">{children}</h2>;
const P = ({ children }: { children: ReactNode }) => <p className="text-base leading-relaxed text-gray-800">{children}</p>;

export function UecsTerms() {
  return (
    <LegalPage title="Terms of use">
      <H>What this service is</H>
      <P>{UECS_NAME} helps an upstream oil and gas company keep track of what the law and its permits require of it: the requirements that apply, the obligations and deadlines that follow, the permits and their conditions, the evidence, audits, non-compliances and corrective actions, and what it sends to regulators.</P>
      <H>What it does not do</H>
      <P>It does not give legal advice. The regulatory library records what each instrument says, as written and reviewed by Impact Driver, and what your company decided about it. Check the source before you rely on a requirement. It does not send anything to a regulator, and it does not certify that your company complies with any law. Your company stays responsible for its own compliance and for what it submits.</P>
      <H>Accounts and people</H>
      <P>Use your work email address and keep your password to yourself. The person who sets a company up can invite colleagues and gives each a role. They are responsible for who they invite and what each role allows. Approvals are made by a second person, using their own account.</P>
      <H>Your data</H>
      <P>The records you enter and the files you upload belong to your company. We use them only to run the service for you. Other companies cannot see them, and Impact Driver staff who keep the library and set up customers cannot read them. You can download a full copy at any time.</P>
      <H>Plans</H>
      <P>Packages and prices are agreed with you separately. No payment is taken in the tool.</P>
      <H>Contact</H>
      <P>Questions about these terms: em.platform@impactdriver.org.</P>
    </LegalPage>
  );
}

export function UecsPrivacy() {
  return (
    <LegalPage title="Privacy notice">
      <H>What we keep</H>
      <P>For each person: the email address of their sign-in account, the name they give, their job title if given, and their role. For each company: its details, licences, assets, permits, obligations, audits, non-compliances, actions, correspondence and submissions, and the files it uploads. We also keep a history of who did what and when, which cannot be edited or deleted.</P>
      <H>Why</H>
      <P>To run the service for the company, to show who is responsible for each task, and to keep an honest record that the company can show a regulator or an auditor. The company decides what it enters.</P>
      <H>Who can see it</H>
      <P>People in the same company, as far as their role allows. A contractor sees only the work assigned to them. Other companies cannot see it. Impact Driver staff who keep the library and set up customers do not see a customer&apos;s records.</P>
      <H>How it is protected</H>
      <P>Connections are encrypted. Uploaded files are scanned for viruses and stored encrypted. Each company&apos;s records are separated in the database itself, not only in the screens. Every change is recorded in the history.</P>
      <H>Your rights</H>
      <P>A company administrator can download a full copy of the company&apos;s data and can ask for it to be deleted. Some regulatory records may have to be kept for a period set by law, so each deletion request is handled with the company by Impact Driver. To ask about your personal details, write to em.platform@impactdriver.org.</P>
      <H>The map</H>
      <P>The map screen loads its background pictures from a map provider. To do that, your browser tells the provider which area you are looking at. Your company&apos;s records, and the names of your places, are not sent to the provider.</P>
      <H>Offline copies</H>
      <P>If your package includes offline use, your browser keeps a copy of the obligations, calendar, permits and management dashboard you last looked at, so you can read them without a connection. The copy stays on your device, is removed when you sign out and after the number of days your package allows, and cannot be used to change anything. It is not encrypted beyond your device, so do not use this on a shared computer.</P>
      <H>Reading help</H>
      <P>If your company allows it in its settings, and Impact Driver has switched it on, an uploaded permit can be sent to an outside reading service (an artificial intelligence provider) so the system can suggest its conditions. This is off unless both are on. Only the document you choose is sent. The provider is not told your company or user details by us. Suggestions are never saved without a person checking them, and each use is recorded in the history without the content.</P>
      <H>Email</H>
      <P>Notices are also sent by email from em.platform@impactdriver.org. Each person can choose which kinds of notice they receive, in the Notifications screen.</P>
    </LegalPage>
  );
}
