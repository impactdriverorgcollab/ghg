"use client";

import { useState, type FormEvent } from "react";
import { ApiFailure } from "@/lib/api";
import { requestAccess, ROLE_LABELS, withdrawRequest, type Me } from "@/lib/jv";
import { getToken } from "@/lib/session";
import { Alert, Button, SelectField, TextAreaField, TextField } from "@/components/ui/form";
import { useMe } from "./MeContext";

const KIND_LABEL = { operator: "Operator (client company)", team: "Uptonville or Impact Driver team" } as const;
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Shown on the dashboard to an account that has no JV role yet: waiting invitation, pending request, or the request form. */
export function NoAccess({ me }: { me: Me }) {
  const { reload: onChanged } = useMe();
  const request = me.accessRequest;
  const waiting = request?.status === "pending";

  return (
    <section aria-labelledby="no-access-title" className="max-w-xl space-y-6">
      <div>
        <h1 id="no-access-title" className="mb-3 text-2xl font-semibold tracking-tight text-gray-900">
          {waiting ? "Your request is waiting" : me.invitationWaitingForVerification ? "You have been invited" : "Request access to the JV Tool"}
        </h1>
        <p className="text-base leading-relaxed text-gray-700">
          Your account is active, but no JV Tool role has been assigned to it yet. A JV administrator assigns roles.
        </p>
      </div>

      {me.invitationNotes.length > 0 && <Alert>{me.invitationNotes.join(" ")}</Alert>}

      {me.invitationWaitingForVerification && (
        <div className="rounded-lg bg-white p-5">
          <p className="mb-3 text-base text-gray-900">
            An administrator invited <span className="font-semibold">{me.email}</span> as:
          </p>
          <ul className="mb-3 space-y-1">
            {me.pendingInvitations.map((i) => (
              <li key={`${i.role}-${i.client_name}`} className="text-base text-gray-900">
                {ROLE_LABELS[i.role] ?? i.role}
                {i.client_name ? `, for ${i.client_name}` : ""}
              </li>
            ))}
          </ul>
          <p className="text-base text-gray-700">
            The invitation applies once your email address is verified. Open the verification link we sent you, then check again.
          </p>
          <div className="mt-4 max-w-48">
            <Button variant="secondary" onClick={onChanged}>
              Check again
            </Button>
          </div>
        </div>
      )}

      {waiting && request && <PendingRequest request={request} onChanged={onChanged} />}

      {!waiting && request?.status === "rejected" && (
        <Alert>
          Your last request was declined{request.decision_note ? `: ${request.decision_note}` : "."} You can send a new one below.
        </Alert>
      )}

      {me.canRequestAccess && <RequestForm onDone={onChanged} />}
    </section>
  );
}

function PendingRequest({ request, onChanged }: { request: NonNullable<Me["accessRequest"]>; onChanged: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function withdraw() {
    const token = getToken();
    if (!token || busy) return;
    setBusy(true);
    setError("");
    try {
      await withdrawRequest(token);
      onChanged();
    } catch (e) {
      setError(e instanceof ApiFailure ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-lg bg-white p-5">
      <p className="text-base font-semibold text-gray-900">{request.organisation_name}</p>
      <p className="mb-3 text-sm text-gray-700">
        {KIND_LABEL[request.kind]}. Sent {date(request.created_at)}.
      </p>
      {request.message && <p className="mb-3 text-base text-gray-700">{request.message}</p>}
      <p className="mb-4 text-base text-gray-700">You will see your roles here as soon as an administrator approves the request.</p>
      {error && (
        <div className="mb-3">
          <Alert>{error}</Alert>
        </div>
      )}
      <div className="max-w-48">
        <Button variant="secondary" onClick={withdraw} loading={busy} loadingLabel="Withdrawing">
          Withdraw request
        </Button>
      </div>
    </div>
  );
}

function RequestForm({ onDone }: { onDone: () => void }) {
  const [kind, setKind] = useState<"operator" | "team">("operator");
  const [organisation, setOrganisation] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (organisation.trim().length < 2) {
      setFieldError("Enter your organisation name.");
      return;
    }
    const token = getToken();
    if (!token) return;
    setPending(true);
    setError("");
    try {
      await requestAccess(token, { kind, organisationName: organisation.trim(), message: message.trim() || undefined });
      onDone();
    } catch (err) {
      setError(err instanceof ApiFailure ? err.message : "Something went wrong. Try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-lg bg-white p-5">
      <h2 className="text-lg font-semibold text-gray-900">Ask for access</h2>
      {error && <Alert>{error}</Alert>}
      <SelectField label="I am" name="kind" value={kind} onChange={(e) => setKind(e.target.value as "operator" | "team")}>
        <option value="operator">An operator (client company)</option>
        <option value="team">On the Uptonville or Impact Driver team</option>
      </SelectField>
      <TextField
        label="Organisation"
        name="organisation"
        autoComplete="organization"
        value={organisation}
        onChange={(e) => {
          setOrganisation(e.target.value);
          setFieldError("");
        }}
        error={fieldError}
        disabled={pending}
      />
      <TextAreaField
        label="Anything the administrator should know"
        name="message"
        optional
        hint="For example your licence or block, or who at Impact Driver asked you to register."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        disabled={pending}
      />
      <Button type="submit" loading={pending} loadingLabel="Sending request">
        Request access
      </Button>
    </form>
  );
}
