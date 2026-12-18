"use client";

import { useState, type FormEvent } from "react";
import { SignInShell } from "@/components/auth/SignInShell";
import { Alert, Button, CheckboxField, TextField } from "@/components/ui/form";
import { getToken } from "@/lib/session";
import { http, UECS_NAME } from "@/lib/uecs";
import { Card, Loaded, useLoad } from "./kit";
import { useUecs, type MfaStatus } from "./UecsContext";

const msg = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong. Try again.");
const token = () => getToken() ?? "";

/** The second step of signing in. Shown before anything else until a code has been entered for this sign-in. */
export function MfaGate({ status }: { status: MfaStatus }) {
  const { reload, signOut } = useUecs();
  return (
    <SignInShell>
      <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">{UECS_NAME}</h1>
      {status.enrolled ? <EnterCode onDone={reload} /> : <Enrol onDone={reload} />}
      <button type="button" onClick={signOut} className="mx-auto mt-3 flex min-h-11 items-center text-base font-semibold text-gray-900 underline underline-offset-2">
        Sign out
      </button>
    </SignInShell>
  );
}

function EnterCode({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [recovery, setRecovery] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!code.trim()) return setError(recovery ? "Enter one of your recovery codes." : "Enter the 6 digit code from your app.");
    setBusy(true);
    setError("");
    try {
      await http.post(token(), "/mfa/verify", recovery ? { recoveryCode: code } : { code });
      onDone();
    } catch (err) {
      setError(msg(err));
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate className="mt-5 space-y-3">
      <p className="text-center text-base text-gray-900">{recovery ? "Enter one of your recovery codes. Each works once." : "Open your authenticator app and enter the 6 digit code for this account."}</p>
      {error && <Alert>{error}</Alert>}
      <TextField large label={recovery ? "Recovery code" : "6 digit code"} name="code" inputMode={recovery ? "text" : "numeric"} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
      <Button type="submit" variant="dark" loading={busy} loadingLabel="Checking">
        Continue
      </Button>
      <button type="button" onClick={() => { setRecovery((v) => !v); setCode(""); setError(""); }} className="mx-auto flex min-h-11 items-center text-base text-gray-900 underline underline-offset-2">
        {recovery ? "Use the code from my app" : "I cannot use my app"}
      </button>
    </form>
  );
}

/** First time: add the account to an authenticator app, prove it works, and keep the recovery codes. */
export function Enrol({ onDone, inPage = false }: { onDone: () => void; inPage?: boolean }) {
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function start() {
    setBusy(true);
    setError("");
    try {
      setSetup(await http.post(token(), "/mfa/setup"));
    } catch (e) {
      setError(msg(e));
    } finally {
      setBusy(false);
    }
  }
  async function confirm(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!code.trim()) return setError("Enter the 6 digit code your app shows now.");
    setBusy(true);
    setError("");
    try {
      const r = await http.post<{ recoveryCodes: string[] }>(token(), "/mfa/confirm", { code });
      setCodes(r.recoveryCodes);
    } catch (err) {
      setError(msg(err));
    } finally {
      setBusy(false);
    }
  }
  if (codes)
    return (
      <div className={inPage ? "space-y-3" : "mt-5 space-y-3"}>
        <h2 className="text-xl font-semibold text-gray-900">Keep your recovery codes</h2>
        <p className="text-base text-gray-900">If you lose your phone, each of these lets you in once. They will not be shown again. Store them somewhere safe, such as a password manager.</p>
        <ul className="grid grid-cols-2 gap-2 rounded-lg bg-white p-4 font-mono text-base text-gray-900" aria-label="Recovery codes">
          {codes.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <CheckboxField label="I have saved these codes" checked={saved} onChange={setSaved} />
        <Button variant="dark" disabled={!saved} onClick={onDone}>
          Continue
        </Button>
      </div>
    );
  return (
    <div className={inPage ? "space-y-3" : "mt-5 space-y-3"}>
      {!setup ? (
        <>
          <p className={inPage ? "text-base text-gray-900" : "text-center text-base text-gray-900"}>{inPage ? "Add a second step to your sign-in. You will need an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or Authy." : "Your role needs a second step when you sign in. Set it up now with an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or Authy."}</p>
          {error && <Alert>{error}</Alert>}
          <Button variant="dark" onClick={start} loading={busy} loadingLabel="Starting">
            Set up the code
          </Button>
        </>
      ) : (
        <form onSubmit={confirm} noValidate className="space-y-3">
          <ol className="list-decimal space-y-2 pl-5 text-base text-gray-900">
            <li>
              In your authenticator app, add an account and choose &quot;enter a setup key&quot;. On a phone you can also <a href={setup.otpauthUri} className="font-semibold underline underline-offset-2">tap here to add it</a>.
            </li>
            <li>
              The setup key is <span className="block break-all rounded-lg bg-white px-3 py-2 font-mono text-lg font-semibold tracking-wider text-gray-900">{setup.secret.match(/.{1,4}/g)?.join(" ")}</span>
            </li>
            <li>Enter the 6 digit code the app shows now.</li>
          </ol>
          {error && <Alert>{error}</Alert>}
          <TextField large label="6 digit code" name="code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
          <Button type="submit" variant="dark" loading={busy} loadingLabel="Checking">
            Turn on the code
          </Button>
        </form>
      )}
    </div>
  );
}

/** On the account page: the state of the code, and a way to start or stop it. */
export function MfaCard() {
  const { api } = useUecs();
  const [res, reload] = useLoad(() => api.root.get<MfaStatus>("/mfa/status"), []);
  const [starting, setStarting] = useState(false);
  const [offCode, setOffCode] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  async function off() {
    setError("");
    try {
      await api.root.post("/mfa/disable", { code: offCode });
      setAsking(false);
      setOffCode("");
      reload();
    } catch (e) {
      setError(msg(e));
    }
  }
  return (
    <Card title="Sign-in code" hint="A second step when you sign in: a 6 digit code from an app on your phone.">
      <Loaded resource={res} reload={reload}>
        {(s) => (
          <div className="space-y-3">
            <p className="text-base text-gray-900">
              {s.enrolled ? `On. ${s.recoveryCodesLeft} recovery code${s.recoveryCodesLeft === 1 ? "" : "s"} left.` : "Off."}
              {s.required && !s.enrolled ? " Your role requires it." : ""}
            </p>
            {!s.enrolled && !starting && (
              <div className="max-w-56">
                <Button onClick={() => setStarting(true)}>Turn it on</Button>
              </div>
            )}
            {!s.enrolled && starting && <Enrol inPage onDone={() => { setStarting(false); reload(); }} />}
            {s.enrolled && s.canTurnOff && !asking && (
              <div className="max-w-56">
                <Button variant="secondary" onClick={() => setAsking(true)}>Turn it off</Button>
              </div>
            )}
            {s.enrolled && !s.canTurnOff && <p className="text-sm text-gray-700">Your role requires a sign-in code, so it cannot be turned off.</p>}
            {asking && (
              <div className="space-y-3 rounded-lg bg-canvas p-3">
                {error && <Alert>{error}</Alert>}
                <TextField label="Enter a current code to turn it off" name="offCode" inputMode="numeric" autoComplete="one-time-code" value={offCode} onChange={(e) => setOffCode(e.target.value)} />
                <div className="flex flex-wrap gap-3">
                  <div className="w-full sm:w-40"><Button onClick={off}>Turn it off</Button></div>
                  <div className="w-full sm:w-32"><Button variant="secondary" onClick={() => setAsking(false)}>Cancel</Button></div>
                </div>
              </div>
            )}
          </div>
        )}
      </Loaded>
    </Card>
  );
}
