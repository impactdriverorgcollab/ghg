import Link from "next/link";
import { PageTitle } from "./ui";

const Step = ({ title, children, to, label }: { title: string; children: React.ReactNode; to?: string; label?: string }) => (
  <section className="mb-4 rounded-lg bg-white p-5">
    <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
    <div className="mt-2 space-y-2 text-base text-gray-900">{children}</div>
    {to && <p className="mt-3"><Link href={to} className="inline-flex min-h-11 items-center text-base font-semibold underline underline-offset-2">{label ?? "Open it"}</Link></p>}
  </section>
);

/** A guide in plain words, in the order a company meets the platform. It says what each part is for and what the platform does not do. */
export function Help() {
  return (
    <div>
      <PageTitle title="Help">How the platform works, in the order you will use it. It prepares your NUPRC filing and keeps the proof. It does not send anything to NUPRC, and it does not calculate or prove your emissions: the figures are yours.</PageTitle>

      <Step title="1. Set up your company" to="/ghg/setup" label="Open Company setup">
        <p>Fill in your company, your licences and how you report today. Your company registration number and Tax Identification Number are needed. An administrator checks your company before the filing features turn on. You can enter data while you wait.</p>
      </Step>
      <Step title="2. Add your facilities and sources" to="/ghg/facilities" label="Open Facilities">
        <p>A facility is an asset you report on. Add them one by one, or upload a list from Excel. Then list what emits at each one under Source inventory: flares, vents, engines and so on.</p>
        <p>How many facilities you can add depends on your plan.</p>
      </Step>
      <Step title="3. Enter the monthly emissions" to="/ghg/emissions" label="Open Monthly emissions">
        <p>One row for each facility, month, category and source, in tonnes of CO2 equivalent. Enter CO2, methane and nitrous oxide. The total is worked out for you. If you leave a gas empty it stays empty and is shown as missing. It is never filled in for you.</p>
        <p>You can also upload NUPRC&apos;s own Excel on the Upload Excel page. Nothing is saved until every row is correct.</p>
      </Step>
      <Step title="4. Say how each figure was obtained, and attach proof" to="/ghg/evidence" label="Open Evidence">
        <p>Each figure can be tagged: estimated, factor-based, metered, field-surveyed, satellite-corroborated or third-party verified. You can tag a whole group at once. Attach files that support a figure, such as meter readings or survey reports. Files are checked for viruses and locked with the quarter.</p>
      </Step>
      <Step title="5. Add production and, if you have them, meter files" to="/ghg/production" label="Open Production">
        <p>Production in barrels of oil equivalent lets the platform show intensity (kilograms of CO2e per barrel). Upload many months at once from the template. Under Instrument data you can bring in a flare or fuel gas meter file, or a leak survey log. Partly covered months are shown with their coverage and are only saved if you choose.</p>
      </Step>
      <Step title="6. Check, review and approve" to="/ghg/submission" label="Open Filing">
        <p>Filing shows what is complete and what needs attention. Each finding names the clause it comes from. Someone asks for a review, a reviewer checks it, and an approver signs. A different person must approve than the one who prepared it. Approving locks a copy that can no longer change. An approver can reopen it with a reason.</p>
      </Step>
      <Step title="7. Download your files" to="/ghg/submission" label="Open Filing">
        <p>From Filing you can download NUPRC&apos;s Excel filled in, the report as PDF or Word, and one package that holds everything for the quarter with a list of checksums. A quarter that is not approved yet is marked DRAFT. You submit to NUPRC yourself and record the date.</p>
      </Step>
      <Step title="8. Leak detection and the emissions management plan">
        <p>Leak detection records surveys, leaks, repairs and re-surveys, with repair deadlines worked out from the methane guidelines, and fills NUPRC&apos;s own workbook. The management plan follows NUPRC&apos;s ten sections, takes its numbers from your inventory and is signed by an approver.</p>
        <p><Link href="/ghg/ldar" className="underline underline-offset-2">Leak detection</Link> and <Link href="/ghg/gmp" className="underline underline-offset-2">Management plan</Link>.</p>
      </Step>
      <Step title="9. Your plan and payment" to="/ghg/setup" label="Open Company setup, Team and plan">
        <p>Plans set how many facilities you can add and which features are included. Choose a plan and pay by card or bank transfer. Your plan starts when the payment is confirmed. It runs for a year, so a year of figures stays together.</p>
      </Step>
      <Step title="10. Notifications and reminders" to="/ghg/notifications" label="Open Notifications">
        <p>The bell shows what needs you: a review asked for, a quarter approved or returned, a payment confirmed, or the submission date drawing near. They carry no figures.</p>
      </Step>
      <Step title="What the platform will not do">
        <ul className="list-disc space-y-1 pl-5">
          <li>It does not send anything to NUPRC, and it does not certify that you comply.</li>
          <li>It does not calculate emissions or tell you whether a figure is true. It checks that figures are complete, consistent, supported and signed.</li>
          <li>It does not guess a missing value. A gap stays a gap and is shown as &quot;Not provided&quot;.</li>
          <li>It is not a substitute for your responsible officer&apos;s review.</li>
        </ul>
      </Step>
    </div>
  );
}
