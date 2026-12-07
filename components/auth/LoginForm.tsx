"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ApiFailure, login } from "@/lib/api";
import { safeRedirect, saveSession } from "@/lib/session";
import { Alert, Button, CheckboxField, PasswordField, TextField } from "@/components/ui/form";
import { SignInShell } from "./SignInShell";

const CORE_APP_URL = process.env.NEXT_PUBLIC_CORE_APP_URL;

function loginMessage(error: ApiFailure): string {
  if (error.status === 400 || error.status === 401) return "The email or password is not right. Check them and try again.";
  if (error.status === 429) return "Too many attempts. Wait a minute, then try again.";
  return error.message;
}

export function LoginForm() {
  const router = useRouter();
  const destination = safeRedirect(useSearchParams().get("redirect"));

  // The Figma design asks for the company. Sign in is by email and password, so it is only a reminder on screen.
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const clear = (field: "email" | "password") => {
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFormError("");
  };

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (pending) return;

    const found: typeof errors = {};
    if (!email.trim()) found.email = "Enter your email address.";
    else if (!/\S+@\S+\.\S+/.test(email)) found.email = "Enter a valid email address, like name@company.com.";
    if (!password) found.password = "Enter your password.";
    setErrors(found);
    if (found.email) return emailRef.current?.focus();
    if (found.password) return passwordRef.current?.focus();

    setPending(true);
    setFormError("");
    try {
      const { accessToken, user } = await login(email.trim(), password);
      saveSession(accessToken, { id: user.id, email: user.email, firstName: user.profile?.firstName ?? undefined }, remember);
      router.push(destination);
    } catch (error) {
      const failure = error instanceof ApiFailure ? error : new ApiFailure("Something went wrong. Try again.", 0);
      const fields = failure.fieldErrors;
      if (fields.email || fields.password) {
        setErrors({ email: fields.email, password: fields.password });
      } else {
        setFormError(loginMessage(failure));
      }
      setPending(false); // the typed values stay in place
    }
  }

  return (
    <SignInShell>
      <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">Impact Platform</h1>
      <p className="mx-auto mt-1 max-w-md text-center text-sm text-gray-800 short:hidden sm:text-base">Environmental &amp; regulatory tracking, built for real project experience.</p>

      <form onSubmit={onSubmit} noValidate className="mt-5 space-y-3 short:mt-4 short:space-y-2">
        {formError && <Alert>{formError}</Alert>}

        <TextField
          large
          label="Company"
          name="company"
          autoComplete="organization"
          placeholder="Your company name"
          optional
          value={company}
          onChange={(e: ChangeEvent<HTMLInputElement>) => setCompany(e.target.value)}
          disabled={pending}
        />

        <TextField
          large
          ref={emailRef}
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="name@company.com"
          value={email}
          onChange={(e: ChangeEvent<HTMLInputElement>) => {
            setEmail(e.target.value);
            clear("email");
          }}
          error={errors.email}
          disabled={pending}
        />

        <PasswordField
          large
          ref={passwordRef}
          label="Password"
          name="password"
          autoComplete="current-password"
          placeholder="Your password"
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            clear("password");
          }}
          error={errors.password}
          disabled={pending}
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
        Access is by invitation from Impact Driver. Contact your account lead if you need a login.
      </p>
    </SignInShell>
  );
}
