"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { ApiFailure, register } from "@/lib/api";
import { Alert, Button, isStrongPassword, PasswordField, SelectField, StrengthMeter, TextField } from "@/components/ui/form";
import { BuildingIcon, CheckIcon, ChevronLeftIcon, ChevronRightIcon, ClipboardCheckIcon } from "@/components/ui/icons";
import { AuthShell } from "./AuthShell";

type AccountType = "operator" | "team";
type Phase = "type" | "form" | "done";

const STEPS = ["Security", "About you", "Organisation"] as const;

const TYPES: { value: AccountType; title: string; description: string; icon: ReactNode; bio: string }[] = [
  {
    value: "operator",
    title: "Operator",
    description: "Submit project data and receive finished ESG reports for your company.",
    icon: <BuildingIcon className="size-6" />,
    bio: "Requested JV Tool access: operator (client company).",
  },
  {
    value: "team",
    title: "Uptonville or Impact Driver team",
    description: "Review reference projects, validate results and sign off templates.",
    icon: <ClipboardCheckIcon className="size-6" />,
    bio: "Requested JV Tool access: Uptonville or Impact Driver team member.",
  },
];

const BRAND_COPY: Record<Phase, { tagline: string; blurb: string }> = {
  type: {
    tagline: "Request access to the JV Tool",
    blurb: "Create an account, then a JV administrator assigns your role. You will see the status when you sign in.",
  },
  form: {
    tagline: "Request access to the JV Tool",
    blurb: "Create an account, then a JV administrator assigns your role. You will see the status when you sign in.",
  },
  done: {
    tagline: "Your account is ready",
    blurb: "Verify your email, then sign in. A JV administrator assigns your role.",
  },
};

interface Values {
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  phone: string;
  organizationName: string;
  organizationRole: string;
  organizationSize: string;
}

type Errors = Partial<Record<keyof Values, string>>;

/** Which step each server-side field error belongs to, so a rejected submit can jump back to it. */
const FIELD_STEP: Record<string, number> = {
  email: 0, password: 0,
  firstName: 1, lastName: 1, phone: 1,
  organizationName: 2, organizationRole: 2, organizationSize: 2,
};

function validateStep(step: number, v: Values): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (!v.email.trim()) e.email = "Enter your email address.";
    else if (!/\S+@\S+\.\S+/.test(v.email)) e.email = "Enter a valid email address, like name@company.com.";
    if (!v.password) e.password = "Create a password.";
    else if (!isStrongPassword(v.password)) e.password = "Use 8 or more characters with an uppercase letter, a lowercase letter, a number and a symbol.";
    if (v.confirmPassword !== v.password) e.confirmPassword = "The passwords do not match.";
  }
  if (step === 1) {
    if (v.firstName.trim().length < 3) e.firstName = "Enter at least 3 characters.";
    if (v.lastName.trim().length < 3) e.lastName = "Enter at least 3 characters.";
  }
  if (step === 2) {
    if (v.organizationName.trim().length < 3) e.organizationName = "Enter at least 3 characters.";
    if (!v.organizationRole) e.organizationRole = "Choose your role.";
    if (!v.organizationSize) e.organizationSize = "Choose your organisation's size.";
  }
  return e;
}

export function RegisterForm() {
  // An invitation email links here with the invited address already filled in.
  const invitedEmail = useSearchParams().get("email")?.trim().slice(0, 254) ?? "";
  const [phase, setPhase] = useState<Phase>("type");
  const [type, setType] = useState<AccountType>("operator");
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>({
    email: invitedEmail, password: "", confirmPassword: "",
    firstName: "", lastName: "", phone: "",
    organizationName: "", organizationRole: "", organizationSize: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const lastShown = useRef(`${"type"}:${0}`);

  // Move focus to the new heading when the screen or step really changes (not on first load, and not on
  // the repeat effect run that React strict mode adds in development).
  useEffect(() => {
    const key = `${phase}:${step}`;
    if (lastShown.current === key) return;
    lastShown.current = key;
    headingRef.current?.focus();
  }, [phase, step]);

  const set =
    (name: keyof Values) =>
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      setValues((v) => ({ ...v, [name]: e.target.value }));
      setErrors((er) => ({ ...er, [name]: undefined }));
      setFormError("");
    };

  // Called from event handlers only: finds the first field with an error by its name and focuses it.
  const focusFirst = (found: Errors) => {
    const first = (Object.keys(found) as (keyof Values)[])[0];
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  };

  async function next() {
    if (pending) return;
    const found = validateStep(step, values);
    setErrors(found);
    if (Object.keys(found).length > 0) return focusFirst(found);
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      return;
    }

    setPending(true);
    setFormError("");
    try {
      await register({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        email: values.email.trim(),
        password: values.password,
        phone: values.phone.trim() || undefined,
        bio: TYPES.find((t) => t.value === type)?.bio,
        organizationName: values.organizationName.trim(),
        organizationSize: values.organizationSize,
        organizationRole: values.organizationRole,
      });
      setPhase("done");
    } catch (error) {
      const failure = error instanceof ApiFailure ? error : new ApiFailure("Something went wrong. Try again.", 0);
      const mapped = Object.entries(failure.fieldErrors).filter(([k]) => k in FIELD_STEP);
      if (mapped.length > 0) {
        const serverErrors: Errors = {};
        for (const [k, msg] of mapped) serverErrors[k as keyof Values] = msg;
        setErrors(serverErrors);
        setStep(Math.min(...mapped.map(([k]) => FIELD_STEP[k])));
        setTimeout(() => focusFirst(serverErrors), 0);
      } else {
        setFormError(failure.message);
      }
    } finally {
      setPending(false);
    }
  }

  const copy = BRAND_COPY[phase];
  const footer = (
    <>
      Already have an account?{" "}
      <Link href="/login" className="font-semibold text-primary-700 underline underline-offset-2 hover:text-primary-900">
        Sign in
      </Link>
    </>
  );

  // ---- Confirmation
  if (phase === "done") {
    return (
      <AuthShell tagline={copy.tagline} blurb={copy.blurb} footer={footer}>
        <div className="mb-5 flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
          <CheckIcon className="size-6" />
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="mb-3 text-2xl font-semibold tracking-tight text-gray-900 outline-none">
          Account created
        </h1>
        <p className="mb-3 text-base leading-relaxed text-gray-700">
          We sent a verification link to <span className="font-semibold">{values.email.trim()}</span>. Open it to verify your email.
        </p>
        <p className="mb-8 text-base leading-relaxed text-gray-700">
          After you sign in you can ask for access, or use the invitation an administrator already sent to this email. A JV administrator decides your role.
        </p>
        <Link
          href="/login"
          className="flex h-12 w-full items-center justify-center rounded-lg bg-primary-700 text-base font-semibold text-white transition duration-200 hover:bg-primary-900 active:bg-primary-900"
        >
          Go to sign in
        </Link>
      </AuthShell>
    );
  }

  // ---- Account type
  if (phase === "type") {
    return (
      <AuthShell tagline={copy.tagline} blurb={copy.blurb} footer={footer}>
        <h1 ref={headingRef} tabIndex={-1} className="mb-2 text-2xl font-semibold tracking-tight text-gray-900 outline-none">
          Create your account
        </h1>
        <p className="mb-8 text-base text-gray-700">Choose the option that describes you.</p>
        <ul className="space-y-4">
          {TYPES.map((t) => (
            <li key={t.value}>
              <button
                type="button"
                onClick={() => {
                  setType(t.value);
                  setStep(0);
                  setPhase("form");
                }}
                className="group flex min-h-20 w-full items-center gap-4 rounded-lg border border-gray-500 bg-white p-4 text-left transition-colors duration-200 hover:border-primary-700 hover:bg-gray-50 active:bg-gray-100"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-primary-700 transition-colors group-hover:bg-primary-700 group-hover:text-white">
                  {t.icon}
                </span>
                <span className="flex-1">
                  <span className="block text-base font-semibold text-gray-900">{t.title}</span>
                  <span className="mt-0.5 block text-sm text-gray-700">{t.description}</span>
                </span>
                <ChevronRightIcon className="size-5 shrink-0 text-gray-600" />
              </button>
            </li>
          ))}
        </ul>
      </AuthShell>
    );
  }

  // ---- Steps
  const heading = [
    { title: "Create your sign-in", sub: "Use your work email address." },
    { title: "Tell us who you are", sub: "We use this to set up your account." },
    { title: "Your organisation", sub: "This tells the JV team which company you belong to." },
  ][step];

  return (
    <AuthShell tagline={copy.tagline} blurb={copy.blurb} footer={footer}>
      <button
        type="button"
        onClick={() => (step > 0 ? setStep(step - 1) : setPhase("type"))}
        className="-ml-2 mb-4 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm text-gray-700 transition-colors hover:bg-gray-100 hover:text-gray-900 active:bg-gray-200"
      >
        <ChevronLeftIcon className="size-4" />
        {step > 0 ? "Back" : "Change account type"}
      </button>

      <ol className="mb-6 flex items-center gap-2" aria-label="Progress">
        {STEPS.map((label, i) => (
          <Fragment key={label}>
            <li aria-current={i === step ? "step" : undefined} className="flex items-center gap-2">
              <span
                className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                  i < step ? "bg-emerald-700 text-white" : i === step ? "bg-primary-700 text-white" : "bg-gray-100 text-gray-700"
                }`}
              >
                {i < step ? <CheckIcon className="size-3.5" /> : i + 1}
              </span>
              <span className={`hidden text-sm sm:block ${i === step ? "font-semibold text-gray-900" : "text-gray-600"}`}>{label}</span>
              <span className="sr-only">{i < step ? "completed" : i === step ? "current step" : ""}</span>
            </li>
            {i < STEPS.length - 1 && <li aria-hidden="true" className={`h-px flex-1 ${i < step ? "bg-emerald-700" : "bg-gray-300"}`} />}
          </Fragment>
        ))}
      </ol>

      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-primary-600">
        {TYPES.find((t) => t.value === type)?.title} · Step {step + 1} of {STEPS.length}
      </p>
      <h1 ref={headingRef} tabIndex={-1} className="mb-1 text-2xl font-semibold tracking-tight text-gray-900 outline-none">
        {heading.title}
      </h1>
      <p className="mb-6 text-base text-gray-700">{heading.sub}</p>

      <form
        ref={formRef}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void next();
        }}
        className="space-y-5"
      >
        {formError && <Alert>{formError}</Alert>}

        {step === 0 && (
          <>
            <TextField label="Email address" name="email" type="email" autoComplete="email" inputMode="email" placeholder="name@company.com" value={values.email} onChange={set("email")} error={errors.email} />
            <PasswordField label="Password" name="password" autoComplete="new-password" placeholder="Create a password" value={values.password} onChange={set("password")} error={errors.password}>
              <StrengthMeter password={values.password} />
            </PasswordField>
            <PasswordField label="Confirm password" name="confirmPassword" autoComplete="new-password" placeholder="Repeat the password" value={values.confirmPassword} onChange={set("confirmPassword")} error={errors.confirmPassword}>
              {values.confirmPassword && values.confirmPassword === values.password && !errors.confirmPassword && (
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-emerald-800">
                  <CheckIcon className="size-4" />
                  The passwords match.
                </p>
              )}
            </PasswordField>
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField label="First name" name="firstName" autoComplete="given-name" value={values.firstName} onChange={set("firstName")} error={errors.firstName} />
              <TextField label="Last name" name="lastName" autoComplete="family-name" value={values.lastName} onChange={set("lastName")} error={errors.lastName} />
            </div>
            <TextField label="Phone" name="phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="+234 800 000 0000" optional value={values.phone} onChange={set("phone")} error={errors.phone} />
          </>
        )}

        {step === 2 && (
          <>
            <TextField label="Organisation name" name="organizationName" autoComplete="organization" placeholder="Your company" value={values.organizationName} onChange={set("organizationName")} error={errors.organizationName} />
            <SelectField label="Your role" name="organizationRole" value={values.organizationRole} onChange={set("organizationRole")} error={errors.organizationRole}>
              <option value="">Choose your role</option>
              <option value="executive">Executive</option>
              <option value="manager">Manager</option>
              <option value="analyst">Analyst</option>
              <option value="other">Other</option>
            </SelectField>
            <SelectField label="Organisation size" name="organizationSize" value={values.organizationSize} onChange={set("organizationSize")} error={errors.organizationSize}>
              <option value="">Choose a size</option>
              <option value="micro">1 to 10 people</option>
              <option value="small">11 to 50 people</option>
              <option value="medium">51 to 250 people</option>
              <option value="large">251 or more</option>
            </SelectField>
          </>
        )}

        <Button type="submit" loading={pending} loadingLabel="Creating account">
          {step === STEPS.length - 1 ? (
            "Create account"
          ) : (
            <>
              Continue
              <ChevronRightIcon className="size-4" />
            </>
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
