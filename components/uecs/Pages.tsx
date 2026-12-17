"use client";

import { Register } from "./kit";
import { useUecs } from "./UecsContext";

/** The register screens. They are client components because each passes a link builder to the shared Register. */
export const PermitsPage = () => <Register entity="permits" title="Permits and approvals" intro="Every permit, approval and consent, with its expiry. Open one to see its conditions and start a renewal." detailHref={(r) => `/uecs/permits/${r.id}`} columns={["ref", "title", "permitType", "assetId", "status", "expiryDate"]} />;
export const AuditsPage = () => <Register entity="audits" title="Audits and inspections" intro="Planned and completed audits and inspections. Open one to record its findings." detailHref={(r) => `/uecs/audits/${r.id}`} columns={["ref", "title", "kind", "assetId", "scheduledDate", "status"]} />;
export const NonCompliancesPage = () => <Register entity="non_compliances" title="Non-compliances" intro="Where the company fell short of a requirement, and what is being done about it." detailHref={(r) => `/uecs/non-compliances/${r.id}`} columns={["ref", "title", "sourceType", "classificationId", "assetId", "identifiedDate", "status"]} />;
export const CorrespondencePage = () => <Register entity="correspondence" title="Correspondence" intro="Letters and messages to and from regulators. Mark the ones that need a reply and say when." detailHref={(r) => `/uecs/correspondence/${r.id}`} columns={["ref", "direction", "subject", "regulatorId", "correspondenceDate", "responseDueDate", "status"]} />;
export const SubmissionsPage = () => <Register entity="submissions" title="Submissions to regulators" intro="Reports and filings from first draft to the regulator's acknowledgement." detailHref={(r) => `/uecs/submissions/${r.id}`} columns={["ref", "title", "regulatorId", "dueDate", "submittedOn", "status"]} />;

/** Licences, assets, facilities, wells, activities, departments and the finding classes. */
export function RegisterByName({ entity }: { entity: string }) {
  const { entity: meta, state } = useUecs();
  const def = meta(entity);
  if (state.kind !== "ready") return null;
  if (!def) return <p className="text-base text-gray-900">That register does not exist.</p>;
  const asset = entity === "assets";
  return <Register entity={entity} title={def.plural} intro={INTRO[entity]} detailHref={asset ? (r) => `/uecs/assets/${r.id}` : undefined} />;
}

const INTRO: Record<string, string> = {
  licences: "The licences and leases your company holds. Assets and permits link to them.",
  assets: "Your fields and locations. Open one to see its compliance picture.",
  facilities: "Flow stations, plants, terminals and other facilities, each at one asset.",
  wells: "Wells and other locations, each at one asset.",
  activities: "What is going on at each asset: drilling, production, maintenance and so on. Requirements can apply by activity.",
  departments: "The teams people belong to.",
  finding_classifications: "The classes your company uses for audit findings, such as major and minor. Rename them, add your own, or switch one off.",
};
