"use client";

import { useState, type FormEvent } from "react";
import { admin, isClientRole, ROLE_LABELS, ROLES, type AccessRequest, type Client, type Invitation, type Role, type RoleAssignment } from "@/lib/jv";
import { getToken } from "@/lib/session";
import { Alert, Button, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { useMe } from "@/components/dashboard/MeContext";
import { PageHeading } from "@/components/dashboard/parts";
import { fail, Loaded, useResource } from "@/components/dashboard/resource";

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

const loadRequests = (t: string) => admin.requests(t);
const loadInvitations = (t: string) => admin.invitations(t);
const loadClients = (t: string) => admin.clients(t);
const loadRoles = (t: string) => admin.roles(t);

const TABS = ["Requests", "Invitations", "Clients", "Roles"] as const;
type Tab = (typeof TABS)[number];

export function AccessAdmin() {
  const { me } = useMe();
  const [tab, setTab] = useState<Tab>("Requests");

  if (!me.roles.includes("jv_admin")) {
    return (
      <>
        <PageHeading title="Manage access" />
        <p className="text-base text-gray-700">Only JV administrators can manage access.</p>
      </>
    );
  }

  return (
    <>
      <PageHeading title="Manage access">
        Decide who can use the JV Tool and in what role. People can ask for access themselves, or you can invite them by email.
      </PageHeading>
      <nav aria-label="Access sections" className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            aria-current={t === tab ? "page" : undefined}
            onClick={() => setTab(t)}
            className={`min-h-11 rounded-lg px-4 text-base font-semibold transition-colors ${
              t === tab ? "bg-primary-700 text-white" : "bg-white text-gray-900 hover:bg-gray-100 active:bg-gray-200"
            }`}
          >
            {t}
          </button>
        ))}
      </nav>
      {tab === "Requests" && <RequestsTab />}
      {tab === "Invitations" && <InvitationsTab />}
      {tab === "Clients" && <ClientsTab />}
      {tab === "Roles" && <RolesTab />}
    </>
  );
}

// ------------------------------------------------------------------ requests

function RequestsTab() {
  const [res, reload] = useResource(loadRequests);
  return (
    <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No access requests yet. When someone asks for access it appears here." : null)}>
      {(requests) => (
        <ul className="space-y-4">
          {requests.map((r) => (
            <li key={r.id}>
              <RequestCard request={r} onDecided={reload} />
            </li>
          ))}
        </ul>
      )}
    </Loaded>
  );
}

const STATUS_LABEL: Record<string, string> = { pending: "Waiting", approved: "Approved", rejected: "Declined", withdrawn: "Withdrawn" };

function RequestCard({ request, onDecided }: { request: AccessRequest; onDecided: () => void }) {
  const [mode, setMode] = useState<"idle" | "approve" | "reject">("idle");
  const pending = request.status === "pending";
  return (
    <div className="rounded-lg bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-base font-semibold text-gray-900">{request.full_name || request.email}</p>
          <p className="text-sm text-gray-700">{request.email}</p>
        </div>
        <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-sm font-semibold text-gray-900">{STATUS_LABEL[request.status]}</span>
      </div>
      <p className="mt-3 text-base text-gray-900">
        {request.organisation_name}
        <span className="text-gray-700"> · {request.kind === "operator" ? "Operator" : "Uptonville or Impact Driver team"} · {date(request.created_at)}</span>
      </p>
      {request.message && <p className="mt-2 text-base text-gray-700">{request.message}</p>}
      {request.decision_note && <p className="mt-2 text-sm text-gray-700">Decision note: {request.decision_note}</p>}

      {pending && mode === "idle" && (
        <div className="mt-4 flex flex-wrap gap-3">
          <div className="w-40">
            <Button onClick={() => setMode("approve")}>Approve</Button>
          </div>
          <div className="w-40">
            <Button variant="secondary" onClick={() => setMode("reject")}>
              Decline
            </Button>
          </div>
        </div>
      )}
      {pending && mode === "approve" && <ApproveForm request={request} onCancel={() => setMode("idle")} onDone={onDecided} />}
      {pending && mode === "reject" && <RejectForm request={request} onCancel={() => setMode("idle")} onDone={onDecided} />}
    </div>
  );
}

function ApproveForm({ request, onCancel, onDone }: { request: AccessRequest; onCancel: () => void; onDone: () => void }) {
  const [clients] = useResource(loadClients);
  const [role, setRole] = useState<Role>(request.kind === "operator" ? "client_submitter" : "id_analyst");
  const [clientId, setClientId] = useState("");
  const [newClient, setNewClient] = useState(request.organisation_name);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const needsClient = isClientRole(role);
  const existing = clients.kind === "ok" ? clients.data : [];

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    if (needsClient && !clientId && newClient.trim().length < 2) {
      setError("Choose a client or enter a new client name.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await admin.approve(token, request.id, {
        role,
        clientId: needsClient && clientId ? clientId : undefined,
        newClientName: needsClient && !clientId ? newClient.trim() : undefined,
        note: note.trim() || undefined,
      });
      onDone();
    } catch (err) {
      setError(fail(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-4 border-t border-gray-200 pt-4">
      <h3 className="text-base font-semibold text-gray-900">Approve and grant a role</h3>
      {error && <Alert>{error}</Alert>}
      <SelectField label="Role" name="role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </SelectField>
      {needsClient && (
        <>
          <SelectField label="Client" name="client" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">Create a new client</option>
            {existing.map((c: Client) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          {!clientId && <TextField label="New client name" name="newClient" value={newClient} onChange={(e) => setNewClient(e.target.value)} />}
        </>
      )}
      <TextAreaField label="Note" name="note" optional rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex flex-wrap gap-3">
        <div className="w-56">
          <Button type="submit" loading={busy} loadingLabel="Approving">
            Approve and grant role
          </Button>
        </div>
        <div className="w-32">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

function RejectForm({ request, onCancel, onDone }: { request: AccessRequest; onCancel: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    if (note.trim().length < 2) {
      setError("Give a short reason. The person will see it.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await admin.reject(token, request.id, note.trim());
      onDone();
    } catch (err) {
      setError(fail(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 space-y-4 border-t border-gray-200 pt-4">
      <h3 className="text-base font-semibold text-gray-900">Decline this request</h3>
      <TextAreaField label="Reason" name="reason" rows={2} hint="The person sees this on their screen." value={note} onChange={(e) => setNote(e.target.value)} error={error} />
      <div className="flex flex-wrap gap-3">
        <div className="w-48">
          <Button type="submit" loading={busy} loadingLabel="Sending">
            Send decision
          </Button>
        </div>
        <div className="w-32">
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

// ------------------------------------------------------------------ invitations

function InvitationsTab() {
  const [res, reload] = useResource(loadInvitations);
  return (
    <div className="space-y-8">
      <InviteForm onDone={reload} />
      <div>
        <h2 className="mb-3 text-lg font-semibold text-gray-900">Invitations</h2>
        <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No invitations yet. Invite someone above and they get the role when they sign in with that email." : null)}>
          {(items) => (
            <ul className="space-y-3">
              {items.map((i) => (
                <li key={i.id}>
                  <InvitationRow invitation={i} onChanged={reload} />
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      </div>
    </div>
  );
}

function InviteForm({ onDone }: { onDone: () => void }) {
  const [clients] = useResource(loadClients);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("client_submitter");
  const [clientId, setClientId] = useState("");
  const [newClient, setNewClient] = useState("");
  const [errors, setErrors] = useState<{ email?: string; client?: string }>({});
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const needsClient = isClientRole(role);
  const existing = clients.kind === "ok" ? clients.data : [];

  async function submit(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    const found: typeof errors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) found.email = "Enter a valid email address, like name@company.com.";
    if (needsClient && !clientId && newClient.trim().length < 2) found.client = "Choose a client or enter a new client name.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    setFormError("");
    setDone("");
    try {
      await admin.invite(token, {
        email: email.trim(),
        role,
        clientId: needsClient && clientId ? clientId : undefined,
        newClientName: needsClient && !clientId ? newClient.trim() : undefined,
      });
      setDone(`Invitation saved and emailed to ${email.trim()}. They get this role when they sign in with a verified email.`);
      setEmail("");
      onDone();
    } catch (err) {
      setFormError(fail(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-xl space-y-4 rounded-lg bg-white p-5">
      <h2 className="text-lg font-semibold text-gray-900">Invite someone</h2>
      {formError && <Alert>{formError}</Alert>}
      {done && <Alert tone="success">{done}</Alert>}
      <TextField label="Email address" name="inviteEmail" type="email" inputMode="email" autoComplete="off" placeholder="name@company.com" value={email} onChange={(e) => { setEmail(e.target.value); setErrors((x) => ({ ...x, email: undefined })); }} error={errors.email} />
      <SelectField label="Role" name="inviteRole" value={role} onChange={(e) => setRole(e.target.value as Role)}>
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </SelectField>
      {needsClient && (
        <>
          <SelectField label="Client" name="inviteClient" value={clientId} onChange={(e) => setClientId(e.target.value)} error={clientId ? undefined : errors.client}>
            <option value="">Create a new client</option>
            {existing.map((c: Client) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </SelectField>
          {!clientId && <TextField label="New client name" name="inviteNewClient" value={newClient} onChange={(e) => { setNewClient(e.target.value); setErrors((x) => ({ ...x, client: undefined })); }} error={errors.client} />}
        </>
      )}
      <Button type="submit" loading={busy} loadingLabel="Saving invitation">
        Send invitation
      </Button>
    </form>
  );
}

function InvitationRow({ invitation: i, onChanged }: { invitation: Invitation; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  // Worked out once when the row appears; the server refuses a resend of an expired invitation anyway.
  const [expired] = useState(() => i.status === "pending" && new Date(i.expires_at).getTime() < Date.now());

  async function resend() {
    const token = getToken();
    if (!token) return;
    setResending(true);
    setError("");
    setSent("");
    try {
      await admin.resendInvitation(token, i.id);
      setSent(`Email queued for ${i.email}. It goes out in a few seconds.`);
    } catch (e) {
      setError(fail(e));
    } finally {
      setResending(false);
    }
  }

  async function revoke() {
    const token = getToken();
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await admin.revokeInvitation(token, i.id);
      onChanged();
    } catch (e) {
      setError(fail(e));
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg bg-white p-4">
      <p className="text-base font-semibold text-gray-900">{i.email}</p>
      <p className="text-sm text-gray-700">
        {ROLE_LABELS[i.role] ?? i.role}
        {i.client_name ? `, for ${i.client_name}` : ""} · {i.status === "pending" ? (expired ? `expired ${date(i.expires_at)}` : `waiting, expires ${date(i.expires_at)}`) : i.status === "accepted" ? "accepted" : "revoked"}
      </p>
      {error && <div className="mt-2"><Alert>{error}</Alert></div>}
      {sent && <div className="mt-2"><Alert tone="success">{sent}</Alert></div>}
      {i.status === "pending" && !confirming && (
        <div className="mt-3 flex flex-wrap gap-3">
          {!expired && (
            <div className="w-44">
              <Button variant="secondary" onClick={resend} loading={resending} loadingLabel="Sending">
                Resend email
              </Button>
            </div>
          )}
          <div className="w-32">
            <Button variant="secondary" onClick={() => setConfirming(true)}>
              Revoke
            </Button>
          </div>
        </div>
      )}
      {i.status === "pending" && confirming && (
        <div className="mt-3 space-y-3">
          <p className="text-base text-gray-900">Revoke the invitation for {i.email}? They will not get this role.</p>
          <div className="flex flex-wrap gap-3">
            <div className="w-52">
              <Button onClick={revoke} loading={busy} loadingLabel="Revoking">
                Revoke invitation
              </Button>
            </div>
            <div className="w-32">
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ clients

function ClientsTab() {
  const [res, reload] = useResource(loadClients);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function add(e: FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || busy) return;
    if (name.trim().length < 2) {
      setError("Enter the client name.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await admin.addClient(token, name.trim());
      setName("");
      reload();
    } catch (err) {
      setError(fail(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={add} noValidate className="max-w-xl space-y-4 rounded-lg bg-white p-5">
        <h2 className="text-lg font-semibold text-gray-900">Add a client</h2>
        <TextField label="Client name" name="clientName" placeholder="Operator company" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} error={error} />
        <Button type="submit" loading={busy} loadingLabel="Adding client">
          Add client
        </Button>
      </form>
      <div>
        <h2 className="mb-3 text-lg font-semibold text-gray-900">Clients</h2>
        <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No clients yet. Add one above, or create one when you approve a request." : null)}>
          {(clients) => (
            <ul className="space-y-3">
              {clients.map((c) => (
                <li key={c.id} className="rounded-lg bg-white p-4">
                  <p className="text-base font-semibold text-gray-900">{c.name}</p>
                  <p className="text-sm text-gray-700">
                    {c.users} {c.users === 1 ? "user" : "users"} · {c.projects} {c.projects === 1 ? "project" : "projects"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Loaded>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ roles

function RolesTab() {
  const [res, reload] = useResource(loadRoles);
  return (
    <Loaded resource={res} reload={reload} empty={(d) => (d.length === 0 ? "No roles assigned yet." : null)}>
      {(roles) => (
        <ul className="space-y-3">
          {roles.map((r) => (
            <li key={r.id}>
              <RoleRow assignment={r} onChanged={reload} />
            </li>
          ))}
        </ul>
      )}
    </Loaded>
  );
}

function RoleRow({ assignment: r, onChanged }: { assignment: RoleAssignment; onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const who = r.email ?? `user ${r.core_user_id.slice(0, 8)}`;

  async function remove() {
    const token = getToken();
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await admin.revokeRole(token, r.id);
      onChanged();
    } catch (e) {
      setError(fail(e));
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <div className="rounded-lg bg-white p-4">
      <p className="text-base font-semibold text-gray-900">{who}</p>
      <p className="text-sm text-gray-700">
        {ROLE_LABELS[r.role] ?? r.role}
        {r.client_name ? `, for ${r.client_name}` : ""} · granted {date(r.created_at)}
      </p>
      {error && <div className="mt-2"><Alert>{error}</Alert></div>}
      {!confirming ? (
        <div className="mt-3 w-40">
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            Remove role
          </Button>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <p className="text-base text-gray-900">
            Remove the {ROLE_LABELS[r.role] ?? r.role} role from {who}? They lose that access immediately.
          </p>
          <div className="flex flex-wrap gap-3">
            <div className="w-48">
              <Button onClick={remove} loading={busy} loadingLabel="Removing">
                Remove role
              </Button>
            </div>
            <div className="w-32">
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
