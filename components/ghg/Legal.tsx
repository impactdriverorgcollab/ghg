import Link from "next/link";
import type { ReactNode } from "react";
import { GHG_PLATFORM_NAME } from "@/lib/ghg";

/**
 * The terms of use and privacy notice. Plain words, written from what the product does. These are drafts: a lawyer must check them
 * against Nigerian data protection law and the commercial terms before anyone relies on them, and the page says so.
 */
function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-canvas px-4 py-10">
      <article className="mx-auto max-w-2xl space-y-6 rounded-2xl bg-white p-6 sm:p-10">
        <p className="text-base font-semibold text-gray-900">{GHG_PLATFORM_NAME}</p>
        <h1 className="text-3xl font-semibold tracking-tight text-gray-900">{title}</h1>
        <p role="note" className="rounded-lg bg-amber-50 px-4 py-3 text-base text-amber-950">This is a draft. It has not yet been checked by a lawyer against Nigerian data protection law, and the commercial terms are still to be agreed.</p>
        {children}
        <p className="text-base text-gray-700"><Link href="/ghg/sign-up" className="font-semibold underline underline-offset-2">Back to sign up</Link></p>
      </article>
    </main>
  );
}
const H = ({ children }: { children: ReactNode }) => <h2 className="text-xl font-semibold text-gray-900">{children}</h2>;
const P = ({ children }: { children: ReactNode }) => <p className="text-base leading-relaxed text-gray-800">{children}</p>;

export function Terms() {
  return (
    <Page title="Terms of use">
      <H>What this service is</H>
      <P>{GHG_PLATFORM_NAME} helps an upstream oil and gas company prepare its quarterly greenhouse gas report in NUPRC&apos;s format. It collects the company&apos;s data, checks it, keeps the evidence, takes it through review and approval by different people, and produces the Excel file and a draft report.</P>
      <H>What it does not do</H>
      <P>It does not send anything to NUPRC. Your company sends its own report. It does not calculate or prove that emissions figures are right, and it does not certify that you comply with any regulation. Your company stays responsible for what it submits.</P>
      <H>Accounts and people</H>
      <P>Use your work email address. Keep your password to yourself. The person who sets a company up can invite colleagues and gives each a role. They are responsible for who they invite. Review and approval need three different people, and a sign-off is a person&apos;s own account and typed name.</P>
      <H>Your data</H>
      <P>The data you enter is your company&apos;s. We use it to run the service for you. Other companies cannot see it. The administrator of the service can see it to run the service, check your company and help you.</P>
      <H>Plans</H>
      <P>A new company starts on the free Explore plan, which has limits on facilities and people and does not include the filing-ready Excel, the draft report or sign-off. Those turn on after we have checked your company and licence details, on a paid plan agreed with you. No payment is taken in the tool.</P>
      <H>Contact</H>
      <P>Questions about these terms: emp@impactdriver.org.</P>
    </Page>
  );
}

export function Privacy() {
  return (
    <Page title="Privacy notice">
      <H>What we collect, and why</H>
      <P>Your name, work email address and role, so we know who you are and what to show you. Your company&apos;s name, registration number and licence details, so we can check the company before filing features turn on. The emissions figures, facility details, incidents, evidence files and report text your company enters, because that is the service. A record of who did what and when, so every change can be traced.</P>
      <H>Who can see it</H>
      <P>People in your company can see your company&apos;s data according to their role. The service administrator can see it to run the service. Other companies cannot. We do not use one company&apos;s data to compare it with another.</P>
      <H>Emails</H>
      <P>We email you to say something needs your attention, such as an invitation or a review waiting. Emails never contain figures, findings or comments.</P>
      <H>Files</H>
      <P>Uploaded files are checked and stored privately. Files that fail the checks are refused.</P>
      <H>How long we keep it</H>
      <P>Approved quarters are kept with their locked copies so they can be checked later. The exact retention period is still to be agreed and will be stated here.</P>
      <H>Your choices</H>
      <P>You can ask what we hold about you, ask for corrections, or ask us to remove your account. Write to emp@impactdriver.org.</P>
    </Page>
  );
}
