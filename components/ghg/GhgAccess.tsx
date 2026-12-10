"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { SignInShell } from "@/components/auth/SignInShell";
import { Alert, Button, CheckboxField, isStrongPassword, PASSWORD_RULES, PasswordField, StrengthMeter, TextField } from "@/components/ui/form";
import { ApiFailure, login, register } from "@/lib/api";
import { adminApi, ghg, GHG_PLATFORM_NAME, type InvitationLookup } from "@/lib/ghg";
import { clearSession, getToken, getUser, safeRedirect, saveSession } from "@/lib/session";

/**
 * Where people come in. Access is by invitation only, so there is no public sign-up: the invitation email links to the
 * invitation page, which lets the person sign in or create the account for that address, then accept.
 */
export function GhgSignIn() {
  const router = useRouter();
  const asked = useSearchParams().get("redirect");
  const destination = safeRedirect(asked, "/ghg");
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
      // With no page asked for, the administrator starts in the administrator area and everyone else in their workspace.
      let go = destination;
      if (!asked) {
        try {
          if ((await ghg.me(accessToken)).isAdmin) go = "/ghg/admin";
        } catch {
          // fall back to the workspace
        }
      }
      router.push(go);
    } catch (error) {
      const f = error instanceof ApiFailure ? error : new ApiFailure("Something went wrong. Try again.", 0);
      setFormError(f.status === 400 || f.status === 401 ? "The email or password is not right. Check them and try again." : f.status === 429 ? "Too many attempts. Wait a minute, then try again." : f.message);
      setPending(false);
    }
  }

  return (
    <SignInShell>
      <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">{GHG_PLATFORM_NAME}</h1>
      <p className="mx-auto mt-1 max-w-md text-center text-sm text-gray-800 short:hidden sm:text-base">Emissions inventory reporting for upstream oil and gas operators.</p>
      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-3 short:mt-4 short:space-y-2">
        {formError && <Alert>{formError}</Alert>}
        <TextField large label="Email address" name="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
        <PasswordField large label="Password" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} error={errors.password} />
        <CheckboxField label="Keep me signed in on this device" checked={remember} onChange={setRemember} disabled={pending} />
        <Button type="submit" variant="dark" loading={pending} loadingLabel="Signing in">Sign in</Button>
      </form>
      <p className="mx-auto mt-3 max-w-md text-center text-sm text-gray-800">Do not have an account? <Link href="/ghg/sign-up" className="font-semibold underline underline-offset-2">Create one</Link>. You can explore and enter data straight away. Filing features turn on after we check your company. Or an administrator can invite you.</p>
    </SignInShell>
  );
}

type Phase = { kind: "loading" } | { kind: "ready"; look: InvitationLookup; signedInAs: string | null };

/** The page an invitation email links to. */
export function GhgJoin() {
  const router = useRouter();
  const token = useSearchParams().get("token") ?? "";
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const look = await adminApi.lookup(token);
      if (!cancelled) setPhase({ kind: "ready", look, signedInAs: getToken() ? (getUser()?.email ?? null) : null });
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function accept() {
    const t = getToken();
    if (!t || busy) return;
    setBusy(true);
    setError("");
    try {
      await adminApi.accept(t, token);
      router.replace("/ghg");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  const here = `/ghg/join?token=${encodeURIComponent(token)}`;

  return (
    <SignInShell>
      <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">{GHG_PLATFORM_NAME}</h1>
      {phase.kind === "loading" && <p role="status" className="mt-6 text-center text-base text-gray-800">Checking your invitation.</p>}
      {phase.kind === "ready" && !phase.look.valid && (
        <div className="mt-6 space-y-4">
          <Alert>{phase.look.reason}</Alert>
          <Link href="/ghg/sign-in" className="flex h-12 items-center justify-center rounded-lg bg-primary-900 text-base font-semibold text-white hover:bg-primary-850">Go to sign in</Link>
        </div>
      )}
      {phase.kind === "ready" && phase.look.valid && (
        <div className="mt-4 space-y-4">
          <p className="text-center text-base text-gray-900">
            You have been invited as <span className="font-semibold">{phase.look.roleLabel}</span>
            {phase.look.companyName ? <> for <span className="font-semibold">{phase.look.companyName}</span></> : null}. The invitation is for <span className="font-semibold break-all">{phase.look.email}</span>.
          </p>
          {error && <Alert>{error}</Alert>}

          {phase.signedInAs && phase.signedInAs.toLowerCase() === phase.look.email ? (
            <Button variant="dark" onClick={accept} loading={busy} loadingLabel="Accepting">Accept the invitation</Button>
          ) : phase.signedInAs ? (
            <div className="space-y-3">
              <Alert>You are signed in as {phase.signedInAs}, but this invitation is for {phase.look.email}. Sign out, then sign in with that address.</Alert>
              <Button variant="secondary" onClick={() => { clearSession(); setPhase({ ...phase, signedInAs: null }); }}>Sign out</Button>
            </div>
          ) : phase.look.hasAccount ? (
            <div className="space-y-3">
              <p className="text-center text-base text-gray-800">You already have an account for this address. Sign in to accept.</p>
              <Link href={`/ghg/sign-in?redirect=${encodeURIComponent(here)}`} className="flex h-12 items-center justify-center rounded-lg bg-primary-900 text-base font-semibold text-white hover:bg-primary-850">Sign in to accept</Link>
            </div>
          ) : (
            <CreateAccount email={phase.look.email} company={phase.look.companyName} signInHref={`/ghg/sign-in?redirect=${encodeURIComponent(here)}`} />
          )}
        </div>
      )}
    </SignInShell>
  );
}

function CreateAccount({ email, company, signInHref }: { email: string; company: string | null; signInHref: string }) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const ready = firstName.trim() && lastName.trim() && isStrongPassword(password) && password === confirm;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      await register({ firstName: firstName.trim(), lastName: lastName.trim(), email, password, organizationName: company ?? GHG_PLATFORM_NAME, organizationSize: "small", organizationRole: "other" });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiFailure ? (Object.values(err.fieldErrors)[0] ?? err.message) : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-3">
        <Alert tone="success">Your account is created. We sent a verification link to {email}. Open it, then come back to this page and sign in to accept the invitation.</Alert>
        <Link href={signInHref} className="flex h-12 items-center justify-center rounded-lg bg-primary-900 text-base font-semibold text-white hover:bg-primary-850">Sign in</Link>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-3">
      <p className="text-center text-base text-gray-800">Create your account to accept it. Your address is fixed to the one invited.</p>
      {error && <Alert>{error}</Alert>}
      <div className="grid grid-cols-2 gap-3">
        <TextField label="First name" name="firstName" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} />
        <TextField label="Last name" name="lastName" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} />
      </div>
      <TextField label="Email address" name="email" type="email" value={email} readOnly onChange={() => undefined} />
      <PasswordField label="Choose a password" name="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <StrengthMeter password={password} />
      <PasswordField label="Type it again" name="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} error={confirm && confirm !== password ? "The passwords do not match." : undefined} />
      <p className="text-sm text-gray-700">{PASSWORD_RULES.map((r) => r.label).join(", ")}.</p>
      <Button type="submit" variant="dark" loading={busy} loadingLabel="Creating" disabled={!ready}>Create account</Button>
      <p className="text-center text-sm text-gray-800">Already have an account? <Link href={signInHref} className="font-semibold underline underline-offset-2">Sign in</Link></p>
    </form>
  );
}
