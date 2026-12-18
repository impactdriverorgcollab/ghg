"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { SignInShell } from "@/components/auth/SignInShell";
import { Alert, Button, CheckboxField, PasswordField, TextField } from "@/components/ui/form";
import { ApiFailure, login } from "@/lib/api";
import { clearSession, getToken, getUser, safeRedirect, saveSession } from "@/lib/session";
import { http, UECS_NAME } from "@/lib/uecs";

const CORE_APP_URL = process.env.NEXT_PUBLIC_CORE_APP_URL;
const CORE_REGISTER = process.env.NEXT_PUBLIC_CORE_APP_URL ? `${process.env.NEXT_PUBLIC_CORE_APP_URL}/register` : "/register";

/** Where people come in. The account is the same one used across Impact Driver. */
export function UecsSignIn() {
  const router = useRouter();
  const asked = useSearchParams().get("redirect");
  const destination = safeRedirect(asked, "/uecs");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const found: typeof errors = {};
    if (!email.trim()) found.email = "Enter your email address.";
    else if (!/\S+@\S+\.\S+/.test(email)) found.email = "Enter a valid email address, like name@company.com.";
    if (!password) found.password = "Enter your password.";
    setErrors(found);
    if (found.email || found.password) return;
    setPending(true);
    setFormError("");
    try {
      const { accessToken, user } = await login(email.trim(), password);
      saveSession(accessToken, { id: user.id, email: user.email, firstName: user.profile?.firstName ?? undefined }, remember);
      router.push(destination);
    } catch (error) {
      const f = error instanceof ApiFailure ? error : new ApiFailure("Something went wrong. Try again.", 0);
      setFormError(f.status === 400 || f.status === 401 ? "The email or password is not right. Check them and try again." : f.status === 429 ? "Too many attempts. Wait a minute, then try again." : f.message);
      setPending(false);
    }
  }

  return (
    <SignInShell>
      <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">{UECS_NAME}</h1>
      <p className="mx-auto mt-1 max-w-md text-center text-sm text-gray-800 short:hidden sm:text-base">Obligations, permits, evidence and corrective actions for upstream operators.</p>
      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-3 short:mt-4 short:space-y-2">
        {formError && <Alert>{formError}</Alert>}
        <TextField large label="Email address" name="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <PasswordField
          large
          label="Password"
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          labelAside={
            CORE_APP_URL ? (
              <a href={`${CORE_APP_URL}/forgot-password`} className="inline-flex min-h-11 items-center text-sm text-primary-600 underline underline-offset-2 hover:text-primary-900">
                Forgot password?
              </a>
            ) : undefined
          }
        />
        <CheckboxField label="Keep me signed in on this device" checked={remember} onChange={setRemember} disabled={pending} />
        <Button type="submit" variant="dark" loading={pending} loadingLabel="Signing in">
          Sign in
        </Button>
      </form>
      <p className="mx-auto mt-3 max-w-md text-center text-sm text-gray-800">
        By signing in you agree to the <Link href="/uecs/terms" className="font-semibold underline underline-offset-2">terms</Link> and accept the <Link href="/uecs/privacy" className="font-semibold underline underline-offset-2">privacy notice</Link>.
      </p>
      <p className="mx-auto mt-3 max-w-md text-center text-sm text-gray-800">
        New here? <a href={CORE_REGISTER} className="font-semibold underline underline-offset-2">Create an account</a>, then sign in. If your company already uses this system, ask its administrator for an invitation.
      </p>
    </SignInShell>
  );
}

type Look = { organisation: string; email: string; fullName: string | null; roleName: string; expiresAt: string };
type Phase = { kind: "loading" } | { kind: "bad"; message: string } | { kind: "ready"; look: Look; signedInAs: string | null };

/** The page an invitation email links to. */
export function UecsJoin() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const look = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? ""}/uecs/invitations/lookup?token=${encodeURIComponent(token)}`).then(async (r) => {
          const body = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(body.message ?? "This invitation is not valid any more. Ask for a new one.");
          return body as Look;
        });
        if (!off) {
          setName(look.fullName ?? "");
          setPhase({ kind: "ready", look, signedInAs: getToken() ? (getUser()?.email ?? null) : null });
        }
      } catch (e) {
        if (!off) setPhase({ kind: "bad", message: e instanceof Error ? e.message : "This invitation is not valid any more. Ask for a new one." });
      }
    })();
    return () => {
      off = true;
    };
  }, [token]);

  async function accept() {
    const t = getToken();
    if (!t || busy) return;
    setBusy(true);
    setError("");
    try {
      await http.post(t, "/invitations/accept", { token, fullName: name });
      router.replace("/uecs");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }
  const here = `/uecs/join?token=${encodeURIComponent(token)}`;

  return (
    <SignInShell>
      <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">{UECS_NAME}</h1>
      {phase.kind === "loading" && (
        <p role="status" className="mt-6 text-center text-base text-gray-800">
          Checking your invitation.
        </p>
      )}
      {phase.kind === "bad" && (
        <div className="mt-6 space-y-4">
          <Alert>{phase.message}</Alert>
          <Link href="/uecs/sign-in" className="flex h-12 items-center justify-center rounded-lg bg-primary-900 text-base font-semibold text-white hover:bg-primary-850">
            Go to sign in
          </Link>
        </div>
      )}
      {phase.kind === "ready" && (
        <div className="mt-4 space-y-4">
          <p className="text-center text-base text-gray-900">
            You have been invited to <span className="font-semibold">{phase.look.organisation}</span> as <span className="font-semibold">{phase.look.roleName}</span>. The invitation is for <span className="break-all font-semibold">{phase.look.email}</span>.
          </p>
          {error && <Alert>{error}</Alert>}
          {phase.signedInAs && phase.signedInAs.toLowerCase() === phase.look.email.toLowerCase() ? (
            <>
              <TextField label="Your name" name="fullName" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
              <Button variant="dark" onClick={accept} loading={busy} loadingLabel="Accepting">
                Accept the invitation
              </Button>
            </>
          ) : phase.signedInAs ? (
            <div className="space-y-3">
              <Alert>
                You are signed in as {phase.signedInAs}, but this invitation is for {phase.look.email}. Sign out, then sign in with that address.
              </Alert>
              <Button
                variant="secondary"
                onClick={() => {
                  clearSession();
                  setPhase({ ...phase, signedInAs: null });
                }}
              >
                Sign out
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Link href={`/uecs/sign-in?redirect=${encodeURIComponent(here)}`} className="flex h-12 items-center justify-center rounded-lg bg-primary-900 text-base font-semibold text-white hover:bg-primary-850">
                Sign in to accept
              </Link>
              <p className="text-center text-sm text-gray-800">
                No account yet? <a href={CORE_REGISTER} className="font-semibold underline underline-offset-2">Create one with {phase.look.email}</a>, then come back to this link.
              </p>
            </div>
          )}
        </div>
      )}
    </SignInShell>
  );
}
