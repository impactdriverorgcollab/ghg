/** Plain-language names for what the audit trail records. Shared by the filing page and the administrator's audit trail. */
export const ACTION_LABEL: Record<string, string> = {
  review_requested: "Asked for review",
  reviewed: "Reviewed",
  returned_for_changes: "Returned for changes",
  finding_waived: "Waived a finding",
  approved: "Approved",
  reopened: "Reopened",
  submitted: "Recorded that it was sent to NUPRC",
  certificate_recorded: "Recorded the NUPRC certificate",
  section_saved: "Edited report text",
  record_created: "Added a monthly row",
  record_updated: "Changed a monthly row",
  record_deleted: "Removed a monthly row",
  source_created: "Added a source",
  source_updated: "Changed a source",
  source_deleted: "Removed a source",
  excel_exported: "Downloaded the Excel",
  excel_imported: "Imported an Excel",
  report_generated: "Downloaded the report (PDF)",
  report_word_generated: "Downloaded the report (Word)",
  role_granted: "Gave someone a role",
  role_revoked: "Removed someone's role",
  invitation_sent: "Invited someone",
  invitation_resent: "Sent an invitation again",
  invitation_revoked: "Withdrew an invitation",
  invitation_accepted: "Accepted an invitation",
  bootstrap_admin: "Became the first administrator",
  email_requeued: "Sent an email again",
  production_saved: "Saved production",
  incident_created: "Added an incident",
  incident_updated: "Changed an incident",
  mars_created: "Added a MARS notification",
  mars_updated: "Changed a MARS notification",
  mitigation_created: "Added a reduction measure",
  mitigation_updated: "Changed a reduction measure",
  verification_created: "Added a verification",
  verification_updated: "Changed a verification",
  verification_deleted: "Removed a verification",
  gwp_basis_set: "Set the conversion basis",
  evidence_added: "Attached evidence",
  evidence_removed: "Removed evidence",
  target_created: "Added a reduction target",
  target_deleted: "Removed a reduction target",
};

export const actionLabel = (action: string) => ACTION_LABEL[action] ?? action.replace(/_/g, " ");

/** The few facts worth showing beside an entry. Never a figure. */
export function detailText(d: Record<string, unknown>) {
  const bits: string[] = [];
  if (typeof d.year === "number" && typeof d.quarter === "number") bits.push(`Q${d.quarter} ${d.year}`);
  if (typeof d.reason === "string") bits.push(`reason: ${d.reason}`);
  if (typeof d.facility === "string") bits.push(d.facility);
  if (typeof d.rule === "string") bits.push(`check: ${d.rule}`);
  if (typeof d.email === "string") bits.push(d.email);
  if (typeof d.role === "string") bits.push(`role: ${d.role.replace(/_/g, " ")}`);
  return bits.length ? `. ${bits.join(", ")}` : "";
}
