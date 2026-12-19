import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});
vi.mock("next/navigation", () => ({ usePathname: () => "/uecs", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), useSearchParams: () => new URLSearchParams() }));

import { ObligationDetail } from "@/components/uecs/Obligations";
import { allow, ctx, resetCtx, serve } from "./uecs-context-mock";

const detail = (over = {}) => ({
  id: "o1", ref: "OBL-0001", title: "Annual environmental report", sourceType: "requirement", instrumentLabel: "Some Regulations", section: "4.2",
  assetLabel: "Alpha", responsibleLabel: "Olu", reviewerLabel: null, frequency: "annual", dueDate: "2027-03-31", status: "not_yet_due", storedStatus: "not_yet_due",
  evidenceCount: 0, description: null, evidenceRequired: "Signed report", submissionRequired: true, internalTargetDate: null, internallyApproved: false, reviewComment: null,
  submissionReference: null, submittedOn: null, acknowledgedOn: null, periodLabel: "2027", responsibleId: "me", daysToDue: 100, source: null, history: [], approvals: [], evidence: [], ...over,
});
const buttons = () => screen.getAllByRole("button").map((b) => b.textContent?.trim());

beforeEach(() => resetCtx());

describe("what each role is offered on an obligation", () => {
  it("lets the person responsible start it and send it for review, but not approve it", async () => {
    allow("view.assigned", "obligations.work");
    serve({ "/obligations/o1": detail() });
    render(<ObligationDetail id="o1" />);
    await screen.findByText("Annual environmental report");
    expect(buttons()).toEqual(expect.arrayContaining(["Start work", "Send for review"]));
    expect(buttons()).not.toContain("Approve");
    expect(buttons()).not.toContain("Close with an outcome");
    expect(buttons()).not.toContain("Change details");
  });

  it("offers a reviewer Approve and Return when it is waiting for review, and nothing else to do", async () => {
    allow("view.all", "obligations.review");
    serve({ "/obligations/o1": detail({ status: "awaiting_review", storedStatus: "awaiting_review", responsibleId: "someone-else" }) });
    render(<ObligationDetail id="o1" />);
    await screen.findByText("Annual environmental report");
    expect(buttons()).toEqual(expect.arrayContaining(["Approve", "Return for changes"]));
    expect(buttons()).not.toContain("Start work");
    expect(buttons()).not.toContain("Send for review");
  });

  it("gives someone who is neither owner, manager nor reviewer no workflow buttons at all", async () => {
    allow("view.all");
    serve({ "/obligations/o1": detail({ responsibleId: "someone-else" }) });
    render(<ObligationDetail id="o1" />);
    await screen.findByText("Annual environmental report");
    expect(screen.queryByRole("button", { name: "Start work" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Send for review/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Upload" })).not.toBeInTheDocument();
  });

  it("lets a manager change details and close it with an outcome", async () => {
    allow("view.all", "obligations.manage", "obligations.work");
    serve({ "/obligations/o1": detail({ status: "in_progress", storedStatus: "in_progress" }) });
    render(<ObligationDetail id="o1" />);
    await screen.findByText("Annual environmental report");
    expect(buttons()).toEqual(expect.arrayContaining(["Change details", "Close with an outcome"]));
  });

  it("offers recording the submission only after internal approval, and the acknowledgement only after the submission", async () => {
    allow("obligations.manage");
    serve({ "/obligations/o1": detail({ status: "in_progress", storedStatus: "in_progress", internallyApproved: false }) });
    const first = render(<ObligationDetail id="o1" />);
    await screen.findByText("Annual environmental report");
    expect(buttons()).not.toContain("Record the submission");
    first.unmount();
    serve({ "/obligations/o1": detail({ status: "in_progress", storedStatus: "in_progress", internallyApproved: true }) });
    const second = render(<ObligationDetail id="o1" />);
    await screen.findByText("Annual environmental report");
    expect(buttons()).toContain("Record the submission");
    expect(buttons()).not.toContain("Record the regulator's acknowledgement");
    second.unmount();
    serve({ "/obligations/o1": detail({ status: "submitted", storedStatus: "submitted", internallyApproved: true }) });
    render(<ObligationDetail id="o1" />);
    await screen.findByText("Annual environmental report");
    expect(buttons()).toContain("Record the regulator's acknowledgement");
  });

  it("warns that a late obligation is overdue, and still shows its real stage", async () => {
    allow("view.all");
    serve({ "/obligations/o1": detail({ status: "overdue", storedStatus: "in_progress", dueDate: "2026-11-30" }) });
    render(<ObligationDetail id="o1" />);
    expect(await screen.findByText(/This was due on 30 Nov 2026 and is still open/)).toBeInTheDocument();
    expect(screen.getAllByText("Overdue").length).toBeGreaterThan(0);
  });

  it("sends a step to the right address with the note the person wrote", async () => {
    allow("view.all", "obligations.review");
    serve({ "/obligations/o1": detail({ status: "awaiting_review", storedStatus: "awaiting_review", responsibleId: "someone-else" }) });
    render(<ObligationDetail id="o1" />);
    await userEvent.click(await screen.findByRole("button", { name: "Return for changes" }));
    await userEvent.type(screen.getByLabelText("What needs to change"), "Add the signature page");
    serve({ "/obligations/o1": detail({ status: "in_progress", storedStatus: "in_progress", responsibleId: "someone-else" }), "/obligations/o1/return": { id: "o1", status: "in_progress" } });
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await vi.waitFor(() => expect(ctx.api.post).toHaveBeenCalledWith("/obligations/o1/return", { note: "Add the signature page" }));
  });
});
