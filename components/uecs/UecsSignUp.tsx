"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { SignInShell } from "@/components/auth/SignInShell";
import { Alert, Button, isStrongPassword, PasswordField, SelectField, StrengthMeter, TextField } from "@/components/ui/form";
import { ApiFailure, register } from "@/lib/api";
import { requestPasswordReset, UECS_NAME } from "@/lib/uecs";

interface Values {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
  organizationName: string;
  organizationRole: string;
  organizationSize: string;
}
type Errors = Partial<Record<keyof Values, string>>;

function validate(v: Values): Errors {
  const e: Errors = {};
  if (v.firstName.trim().length < 3) e.firstName = "Enter at least 3 characters.";
  if (v.lastName.trim().length < 3) e.lastName = "Enter at least 3 characters.";
  if (!v.email.trim()) e.email = "Enter your email address.";
  else if (!/\S+@\S+\.\S+/.test(v.email)) e.email = "Enter a valid email address, like name@company.com.";
  if (!v.password) e.password = "Create a password.";
  else if (!isStrongPassword(v.password)) e.password = "Use 8 or more characters with an uppercase letter, a lowercase letter, a number and a symbol.";
  if (v.confirmPassword !== v.password) e.confirmPassword = "The passwords do not match.";
  if (v.organizationName.trim().length < 3) e.organizationName = "Enter at least 3 characters.";
  if (!v.organizationRole) e.organizationRole = "Choose your role.";
  if (!v.organizationSize) e.organizationSize = "Choose the size of your company.";
  return e;
}

/** Creating an account. It is the same Impact Driver account as everywhere else; after verifying the email address the person signs in here. */
export function UecsSignUp() {
  const params = useSearchParams();
  const redirect = params.get("redirect");
  const [values, setValues] = useState<Values>({
    firstName: "", lastName: "", email: params.get("email")?.trim().slice(0, 254) ?? "", password: "", confirmPassword: "", phone: "",
    organizationName: "", organizationRole: "", organizationSize: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const set = (k: keyof Values) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setValues((v) => ({ ...v, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
    setFormError("");
  };
  const signIn = `/uecs/sign-in${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ""}`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    const found = validate(values);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) return form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
    setPending(true);
    setFormError("");
    try {
      await register({
        firstName: values.firstName.trim(), lastName: values.lastName.trim(), email: values.email.trim(), password: values.password,
        phone: values.phone.trim() || undefined, bio: "Created an account for the compliance platform.",
        organizationName: values.organizationName.trim(), organizationSize: values.organizationSize, organizationRole: values.organizationRole,
      });
      setDone(true);
    } catch (error) {
      const f = error instanceof ApiFailure ? error : new ApiFailure("Something went wrong. Try again.", 0);
      const mapped = Object.entries(f.fieldErrors).filter(([k]) => k in values);
      if (mapped.length) setErrors(Object.fromEntries(mapped) as Errors);
      else setFormError(f.message);
    } finally {
      setPending(false);
    }
  }

  if (done)
    return (
      <SignInShell>
        <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900">Check your email</h1>
        <p className="mx-auto mt-3 max-w-md text-center text-base text-gray-900">
          We sent a verification link to <span className="break-all font-semibold">{values.email.trim()}</span>. Open it to verify your address, then sign in.
        </p>
        <Link href={signIn} className="mt-5 flex h-12 items-center justify-center rounded-lg bg-primary-900 text-base font-semibold text-white hover:bg-primary-850">
          Go to sign in
        </Link>
      </SignInShell>
    );

  return (
    <SignInShell>
      <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">Create an account</h1>
      <p className="mx-auto mt-1 max-w-md text-center text-sm text-gray-800 sm:text-base">For {UECS_NAME.toLowerCase()}. One account, one email address.</p>
      <form ref={form} onSubmit={submit} noValidate className="mt-5 space-y-3">
        {formError && <Alert>{formError}</Alert>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField label="First name" name="firstName" autoComplete="given-name" value={values.firstName} onChange={set("firstName")} error={errors.firstName} />
          <TextField label="Last name" name="lastName" autoComplete="family-name" value={values.lastName} onChange={set("lastName")} error={errors.lastName} />
        </div>
        <TextField label="Email address" name="email" type="email" autoComplete="email" inputMode="email" value={values.email} onChange={set("email")} error={errors.email} />
        <PasswordField label="Password" name="password" autoComplete="new-password" value={values.password} onChange={set("password")} error={errors.password}>
          <StrengthMeter password={values.password} />
        </PasswordField>
        <PasswordField label="Confirm password" name="confirmPassword" autoComplete="new-password" value={values.confirmPassword} onChange={set("confirmPassword")} error={errors.confirmPassword} />
        <TextField label="Phone number" name="phone" type="tel" autoComplete="tel" inputMode="tel" optional value={values.phone} onChange={set("phone")} error={errors.phone} />
        <TextField label="Company name" name="organizationName" autoComplete="organization" value={values.organizationName} onChange={set("organizationName")} error={errors.organizationName} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField label="Your role" name="organizationRole" value={values.organizationRole} onChange={set("organizationRole")} error={errors.organizationRole}>
            <option value="">Choose your role</option>
            <option value="executive">Executive</option>
            <option value="manager">Manager</option>
            <option value="analyst">Analyst</option>
            <option value="other">Other</option>
          </SelectField>
          <SelectField label="Company size" name="organizationSize" value={values.organizationSize} onChange={set("organizationSize")} error={errors.organizationSize}>
            <option value="">Choose a size</option>
            <option value="micro">1 to 10 people</option>
            <option value="small">11 to 50 people</option>
            <option value="medium">51 to 250 people</option>
            <option value="large">251 or more</option>
          </SelectField>
        </div>
        <Button type="submit" variant="dark" loading={pending} loadingLabel="Creating">
          Create account
        </Button>
        <p className="text-center text-sm text-gray-800">
          By creating an account you agree to the <Link href="/uecs/terms" className="font-semibold underline underline-offset-2">terms</Link> and accept the <Link href="/uecs/privacy" className="font-semibold underline underline-offset-2">privacy notice</Link>.
        </p>
      </form>
      <p className="mt-2 text-center text-sm text-gray-800">
        Already have an account? <Link href={signIn} className="font-semibold underline underline-offset-2">Sign in</Link>
      </p>
    </SignInShell>
  );
}

/** Asks for a reset link. The reset page itself comes from the link in the email. */
export function UecsForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!/\S+@\S+\.\S+/.test(email)) return setError("Enter a valid email address, like name@company.com.");
    setPending(true);
    setError("");
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <SignInShell>
      <h1 className="text-center text-3xl font-semibold tracking-tight text-gray-900">Reset your password</h1>
      {sent ? (
        <div className="mt-4 space-y-4">
          <p className="text-center text-base text-gray-900">If an account exists for <span className="break-all font-semibold">{email.trim()}</span>, we have sent a link to choose a new password.</p>
          <Link href="/uecs/sign-in" className="flex h-12 items-center justify-center rounded-lg bg-primary-900 text-base font-semibold text-white hover:bg-primary-850">Back to sign in</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5 space-y-3">
          <p className="text-center text-base text-gray-900">Enter the email address of your account and we will send you a link.</p>
          {error && <Alert>{error}</Alert>}
          <TextField large label="Email address" name="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" variant="dark" loading={pending} loadingLabel="Sending">Send the link</Button>
          <p className="text-center text-sm text-gray-800"><Link href="/uecs/sign-in" className="font-semibold underline underline-offset-2">Back to sign in</Link></p>
        </form>
      )}
    </SignInShell>
  );
}
