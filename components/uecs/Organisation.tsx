"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, CheckboxField, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { DataCard } from "./Account";
import { OnboardingToggle } from "./Onboarding";
import { Card, Facts, Loaded, Notice, PageTitle, Pill, Table, Td, useLoad } from "./kit";
import { PackageCard } from "./Packages";
import { useUecs } from "./UecsContext";
import { formatDate, UecsFailure, words } from "@/lib/uecs";

interface OrgInfo {
  id: string;
  name: string;
  legalName: string | null;
  registrationNumber: string | null;
  taxId: string | null;
  address: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  package: string;
  status: string;
  settings: Record<string, unknown> | null;
}

/** The organisation's own details (screen: organisation settings). */
export function Setup() {
  const { api } = useUecs();
  const [res, load] = useLoad(() => api.get<OrgInfo>(""), []);
  return (
    <div>
      <PageTitle title="Organisation settings">The details of your company. The next step is to add your licences and assets, then your people.</PageTitle>
      <Loaded resource={res} reload={load}>
        {(o) => (
          <div className="space-y-4">
            <Card title="Plan">
              <Facts items={[{ label: "Package", value: words(o.package) }, { label: "Status", value: <Pill status={o.status} /> }]} />
            </Card>
            <PackageCard />
            <Card title="Company details">
              <SetupForm org={o} onSaved={load} />
            </Card>
            <OnboardingToggle />
            <DataCard />
          </div>
        )}
      </Loaded>
    </div>
  );
}

function SetupForm({ org, onSaved }: { org: OrgInfo; onSaved: () => void }) {
  const { api, reload } = useUecs();
  const [values, setValues] = useState<Record<string, string>>({
    name: org.name,
    legalName: org.legalName ?? "",
    registrationNumber: org.registrationNumber ?? "",
    taxId: org.taxId ?? "",
    address: org.address ?? "",
    contactEmail: org.contactEmail ?? "",
    contactPhone: org.contactPhone ?? "",
  });
  const [requireMfa, setRequireMfa] = useState(org.settings?.requireMfa === true);
  const [aiAssist, setAiAssist] = useState(org.settings?.aiAssist === true);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setDone(false);
    try {
      await api.put("", { ...values, settings: { ...(org.settings ?? {}), requireMfa, aiAssist } });
      setDone(true);
      onSaved();
      reload();
    } catch (err) {
      setError(err instanceof UecsFailure ? err.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  const set = (k: string) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value }));
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      {done && <Alert tone="success">Saved.</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Company name" name="name" value={values.name} onChange={set("name")} />
        <TextField label="Registered name" name="legalName" optional value={values.legalName} onChange={set("legalName")} />
        <TextField label="Registration number" name="registrationNumber" optional value={values.registrationNumber} onChange={set("registrationNumber")} />
        <TextField label="Tax number" name="taxId" optional value={values.taxId} onChange={set("taxId")} />
        <TextField label="Contact email" name="contactEmail" type="email" optional value={values.contactEmail} onChange={set("contactEmail")} />
        <TextField label="Contact phone" name="contactPhone" type="tel" optional value={values.contactPhone} onChange={set("contactPhone")} />
      </div>
      <TextAreaField label="Address" name="address" optional value={values.address} onChange={set("address")} />
      <CheckboxField label="Ask everyone in this organisation for a sign-in code (administrators are always asked)" checked={requireMfa} onChange={setRequireMfa} />
      <CheckboxField label="Let the system read uploaded permits to suggest their conditions. The document is sent to an outside reading service. Suggestions are never saved without your check." checked={aiAssist} onChange={setAiAssist} />
      <div className="max-w-48">
        <Button type="submit" loading={busy} loadingLabel="Saving">
          Save changes
        </Button>
      </div>
    </form>
  );
}

interface Member { id: string; userId: string; email: string; fullName: string | null; jobTitle: string | null; status: string; roleId: string; roleName: string; roleKey: string; department: string | null; accessEndsOn: string | null }
interface Role { id: string; key: string; name: string; description: string | null; permissions: string[]; isSystem: boolean; members: number }
interface Invite { id: string; email: string; fullName: string | null; roleName: string; accessDays: number | null; expiresAt: string; status: string }

/** People, their roles, and invitations (screen: user and role administration). */
export function People() {
  const { api, can } = useUecs();
  const [members, reloadM] = useLoad(() => api.get<Member[]>("/members"), []);
  const [roles, reloadR] = useLoad(() => api.get<Role[]>("/roles"), []);
  const [invites, reloadI] = useLoad(() => api.get<Invite[]>("/invitations"), []);
  const [inviting, setInviting] = useState(false);
  const [link, setLink] = useState("");
  return (
    <div className="space-y-6">
      <PageTitle title="People and roles" action={can("users.manage") && !inviting ? <div className="w-full sm:w-48"><Button onClick={() => setInviting(true)}>Invite someone</Button></div> : undefined}>
        Each person has one role, and the role decides what they can see and do. The twelve standard roles can be changed to fit how your company is organised.
      </PageTitle>
      {link && <Notice>The email may not have arrived, so here is the link for this invitation: {link}</Notice>}
      {inviting && (
        <Card title="Invite someone">
          <Loaded resource={roles} reload={reloadR}>
            {(rs) => <InviteForm roles={rs} onCancel={() => setInviting(false)} onDone={(path) => { setInviting(false); setLink(path ?? ""); reloadI(); }} />}
          </Loaded>
        </Card>
      )}
      <Loaded resource={members} reload={reloadM}>
        {(ms) => (
          <Loaded resource={roles} reload={reloadR}>
            {(rs) => (
              <Table caption="People" head={["Name", "Email", "Role", "Status"]}>
                {ms.map((m) => <MemberRow key={m.id} m={m} roles={rs} onChanged={reloadM} />)}
              </Table>
            )}
          </Loaded>
        )}
      </Loaded>
      <Loaded resource={invites} reload={reloadI} empty={(d) => (d.filter((i) => i.status === "open").length === 0 ? null : undefined)}>
        {(is) => {
          const open = is.filter((i) => i.status === "open");
          return open.length === 0 ? null : (
            <Card title="Waiting to join">
              <ul className="divide-y divide-gray-200">
                {open.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-base text-gray-900">
                    <span>{i.email}, {i.roleName}{i.accessDays ? `, access for ${i.accessDays} days` : ""}. Link works until {formatDate(i.expiresAt)}.</span>
                    {can("users.manage") && (
                      <span className="flex gap-2">
                        <button type="button" className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-2 hover:bg-gray-100" onClick={async () => { await api.post(`/invitations/${i.id}/resend`); reloadI(); }}>Send again</button>
                        <button type="button" className="min-h-11 rounded-lg px-3 font-semibold text-red-800 underline underline-offset-2 hover:bg-red-50" onClick={async () => { await api.del(`/invitations/${i.id}`); reloadI(); }}>Cancel</button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          );
        }}
      </Loaded>
      {can("org.manage") && <Loaded resource={roles} reload={reloadR}>{(rs) => <Roles roles={rs} onChanged={reloadR} />}</Loaded>}
    </div>
  );
}

function MemberRow({ m, roles, onChanged }: { m: Member; roles: Role[]; onChanged: () => void }) {
  const { api, can } = useUecs();
  const [error, setError] = useState("");
  async function change(body: Record<string, string | null>) {
    setError("");
    try {
      await api.put(`/members/${m.id}`, body);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  }
  const edit = can("users.manage");
  return (
    <tr>
      <Td strong>{m.fullName || m.email}</Td>
      <Td>{m.email}</Td>
      <Td>
        {edit ? (
          <>
            <label className="sr-only" htmlFor={`role-${m.id}`}>Role for {m.fullName || m.email}</label>
            <select id={`role-${m.id}`} value={m.roleId} onChange={(e) => change({ roleId: e.target.value })} className="h-11 rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900">
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
            {error && <p role="alert" className="mt-1 text-sm text-red-800">{error}</p>}
          </>
        ) : m.roleName}
      </Td>
      <Td>
        <AccessEnd m={m} edit={edit} onChange={change} />
        {edit ? (
          <button type="button" onClick={() => change({ status: m.status === "active" ? "disabled" : "active" })} className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-2 hover:bg-gray-100">
            {m.status === "active" ? "Active. Turn off access" : "Switched off. Turn on"}
          </button>
        ) : <Pill status={m.status} />}
      </Td>
    </tr>
  );
}

/** The last day of access for an outside person. Shown for everyone who has one, and editable by those who manage people. */
function AccessEnd({ m, edit, onChange }: { m: Member; edit: boolean; onChange: (body: Record<string, string | null>) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(m.accessEndsOn ?? "");
  if (!m.accessEndsOn && !edit) return null;
  return (
    <div className="mb-1 text-sm text-gray-800">
      {m.accessEndsOn ? <p>{m.status === "disabled" ? "Access ended" : "Access ends"} on {formatDate(m.accessEndsOn)}.</p> : <p className="text-gray-700">No end date.</p>}
      {edit && !open && (
        <button type="button" onClick={() => setOpen(true)} className="min-h-11 rounded-lg px-1 font-semibold underline underline-offset-2 hover:bg-gray-100">
          {m.accessEndsOn ? "Change the end date" : "Set an end date"}
        </button>
      )}
      {edit && open && (
        <div className="mt-1 flex flex-wrap items-end gap-2">
          <label className="text-sm text-gray-700">
            Last day
            <input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="mt-1 block h-11 rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900" />
          </label>
          <button type="button" onClick={async () => { await onChange({ accessEndsOn: day || null, ...(m.status === "disabled" && day ? { status: "active" } : {}) }); setOpen(false); }} className="min-h-11 rounded-lg border border-gray-500 bg-white px-4 font-semibold text-gray-900 hover:bg-gray-100">Save</button>
          {m.accessEndsOn && <button type="button" onClick={async () => { await onChange({ accessEndsOn: null }); setOpen(false); }} className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-2 hover:bg-gray-100">Remove the end date</button>}
        </div>
      )}
    </div>
  );
}

function InviteForm({ roles, onDone, onCancel }: { roles: Role[]; onDone: (path?: string) => void; onCancel: () => void }) {
  const { api } = useUecs();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [roleId, setRoleId] = useState("");
  const [days, setDays] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const chooseRole = (id: string) => {
    setRoleId(id);
    // Outside people usually need access for a while, not for ever, so suggest it.
    const key = roles.find((r) => r.id === id)?.key ?? "";
    if (/consultant|auditor/.test(key) && !days) setDays("90");
  };
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await api.post<{ invitationPath?: string }>("/invitations", { email, fullName, roleId, accessDays: days ? Number(days) : null });
      onDone(r.invitationPath ? `${window.location.origin}${r.invitationPath}` : undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Email address" name="email" type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label="Name" name="fullName" optional value={fullName} onChange={(e) => setFullName(e.target.value)} />
        <SelectField label="Role" name="roleId" value={roleId} onChange={(e) => chooseRole(e.target.value)}>
          <option value="">Choose a role</option>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </SelectField>
        <SelectField label="How long should access last?" name="accessDays" optional value={days} onChange={(e) => setDays(e.target.value)}>
          <option value="">No end date</option>
          {[30, 90, 180, 365].map((d) => <option key={d} value={d}>{d} days from when they accept</option>)}
        </SelectField>
      </div>
      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-44"><Button type="submit" loading={busy} loadingLabel="Sending">Send invitation</Button></div>
        <div className="w-full sm:w-32"><Button variant="secondary" onClick={onCancel}>Cancel</Button></div>
      </div>
    </form>
  );
}

function Roles({ roles, onChanged }: { roles: Role[]; onChanged: () => void }) {
  const { api, state } = useUecs();
  const [open, setOpen] = useState<Role | "new" | null>(null);
  const [name, setName] = useState("");
  const [perms, setPerms] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState<{ key: string; label: string }[]>([]);
  useEffect(() => {
    api.root.get<{ permissions: { key: string; label: string }[] }>("/meta").then((m) => setAll(m.permissions)).catch(() => undefined);
  }, [api, state.kind]);
  function choose(r: Role | "new") {
    setOpen(r);
    setName(r === "new" ? "" : r.name);
    setPerms(r === "new" ? ["view.all", "dashboard.view"] : r.permissions);
    setError("");
  }
  async function save() {
    setBusy(true);
    setError("");
    try {
      if (open === "new") await api.post("/roles", { name, permissions: perms });
      else if (open) await api.put(`/roles/${open.id}`, { name, permissions: perms });
      setOpen(null);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }
  async function remove(r: Role) {
    try {
      await api.del(`/roles/${r.id}`);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
  }
  return (
    <Card title="Roles" hint="A role is a set of permissions. Change a standard role, or add one of your own.">
      {error && !open && <div className="mb-3"><Alert>{error}</Alert></div>}
      <Table caption="Roles" head={["Role", "People", "Permissions", ""]}>
        {roles.map((r) => (
          <tr key={r.id}>
            <Td strong>{r.name}{r.isSystem ? "" : " (yours)"}</Td>
            <Td className="tabular-nums">{r.members}</Td>
            <Td>{r.permissions.length}</Td>
            <Td>
              <button type="button" onClick={() => choose(r)} className="min-h-11 rounded-lg px-3 font-semibold underline underline-offset-2 hover:bg-gray-100">Change</button>
              {!r.isSystem && r.members === 0 && <button type="button" onClick={() => remove(r)} className="min-h-11 rounded-lg px-3 font-semibold text-red-800 underline underline-offset-2 hover:bg-red-50">Remove</button>}
            </Td>
          </tr>
        ))}
      </Table>
      {!open && <div className="mt-4 max-w-48"><Button variant="secondary" onClick={() => choose("new")}>Add a role</Button></div>}
      {open && (
        <div className="mt-4 space-y-3 rounded-lg bg-canvas p-4">
          <h3 className="text-lg font-semibold text-gray-900">{open === "new" ? "New role" : `Change ${open.name}`}</h3>
          {error && <Alert>{error}</Alert>}
          <TextField label="Role name" name="roleName" value={name} onChange={(e) => setName(e.target.value)} />
          <fieldset>
            <legend className="mb-1 text-base font-semibold text-gray-900">What this role can do</legend>
            {all.map((p) => <CheckboxField key={p.key} label={p.label} checked={perms.includes(p.key)} onChange={(on) => setPerms((s) => (on ? [...s, p.key] : s.filter((x) => x !== p.key)))} />)}
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <div className="w-full sm:w-44"><Button onClick={save} loading={busy} loadingLabel="Saving">Save role</Button></div>
            <div className="w-full sm:w-32"><Button variant="secondary" onClick={() => setOpen(null)}>Cancel</Button></div>
          </div>
        </div>
      )}
    </Card>
  );
}

