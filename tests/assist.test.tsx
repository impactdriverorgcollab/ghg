import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});

import { ChangeSummaryCard, ReadPermitCard } from "@/components/uecs/Assist";
import { allow, calls, resetCtx, serve } from "./uecs-context-mock";

const reading = {
  details: { permitNumber: "EP/123", issuingAuthority: "NUPRC", issueDate: "2025-01-10", expiryDate: null },
  conditions: [
    { conditionNo: "4.1", title: "Quarterly report", conditionText: "Submit a report each quarter.", frequency: "quarterly", evidenceRequired: null, submissionRequired: true },
    { conditionNo: null, title: "Pit", conditionText: "Keep the pit lined.", frequency: "event_driven", evidenceRequired: null, submissionRequired: false },
  ],
  note: "A suggestion read from the document. Check every line against the original before saving.",
};

beforeEach(() => {
  resetCtx();
  allow("permits.manage");
});

describe("reading a permit", () => {
  it("shows nothing when the platform has not switched it on", async () => {
    serve({ "/assist/status": { available: false, allowedByOrganisation: true }, "/documents": { rows: [], total: 0 } });
    const { container } = render(<ReadPermitCard permitId="p1" onAdded={() => {}} />);
    await waitFor(() => expect(calls.some((c) => c.path === "/assist/status")).toBe(true));
    expect(container).toBeEmptyDOMElement();
  });

  it("says the organisation must allow it, and offers no way to send a document", async () => {
    serve({ "/assist/status": { available: true, allowedByOrganisation: false }, "/documents": { rows: [{ id: "d1", title: "Permit scan" }], total: 1 } });
    render(<ReadPermitCard permitId="p1" onAdded={() => {}} />);
    expect(await screen.findByText(/has not allowed this/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Read this document" })).not.toBeInTheDocument();
  });

  it("saves nothing until the person adds the ticked suggestions, and adds only those", async () => {
    serve({
      "/assist/status": { available: true, allowedByOrganisation: true },
      "/documents/d1/read-permit": reading,
      "/documents": { rows: [{ id: "d1", title: "Permit scan" }], total: 1 },
      "/r/permit_conditions": { id: "c1" },
    });
    const onAdded = vi.fn();
    render(<ReadPermitCard permitId="p1" onAdded={onAdded} />);
    await userEvent.selectOptions(await screen.findByLabelText("Document to read"), "d1");
    await userEvent.click(screen.getByRole("button", { name: "Read this document" }));
    expect(await screen.findByText("Keep the pit lined.")).toBeInTheDocument();
    expect(screen.getByText("EP/123")).toBeInTheDocument();
    expect(calls.filter((c) => c.method === "POST" && c.path === "/r/permit_conditions")).toHaveLength(0);
    await userEvent.click(screen.getByLabelText("Add condition 2"));
    await userEvent.click(screen.getByRole("button", { name: "Add 1 selected condition" }));
    await waitFor(() => expect(onAdded).toHaveBeenCalled());
    const saved = calls.filter((c) => c.method === "POST" && c.path === "/r/permit_conditions");
    expect(saved).toHaveLength(1);
    expect(saved[0]!.body).toMatchObject({ permitId: "p1", title: "Quarterly report", conditionNo: "4.1", frequency: "quarterly", submissionRequired: true });
  });
});

describe("summary of a change", () => {
  it("shows the suggestion with the reminder that a person must check it", async () => {
    serve({ "/library/requirements/r2/summarise-change": { summary: "The frequency changed from annual to quarterly.", changedFields: ["frequency"], note: "A person must check it." } });
    render(<ChangeSummaryCard requirementId="r2" />);
    await userEvent.click(screen.getByRole("button", { name: "Suggest a summary" }));
    expect(await screen.findByText(/changed from annual to quarterly/)).toBeInTheDocument();
    expect(screen.getByText("A person must check it.")).toBeInTheDocument();
  });
});
