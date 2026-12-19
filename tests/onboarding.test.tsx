import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});

import { OnboardingCard, OnboardingToggle } from "@/components/uecs/Onboarding";
import { allow, ctx, resetCtx, serve } from "./uecs-context-mock";

const step = (key: string, label: string, done: boolean, extra = {}) => ({ key, label, hint: `${label} hint`, href: `/uecs/${key}`, done, optional: false, blocked: null, ...extra });
const list = (over = {}) => ({
  steps: [step("details", "Add your company details", true), step("licence", "Add a licence", false), step("assess", "Decide which requirements apply", false, { blocked: "Impact Driver is still preparing the regulatory library." }), step("permit", "Record your permits", false, { optional: true })],
  done: 1,
  total: 3,
  complete: false,
  dismissed: false,
  ...over,
});

beforeEach(() => resetCtx());

describe("the first-run checklist", () => {
  it("shows progress, links the steps still to do, and marks the next one", async () => {
    allow("org.manage");
    serve({ "/onboarding": list() });
    render(<OnboardingCard />);
    expect(await screen.findByText("Get started: 1 of 3 steps done")).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Setup progress" })).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByRole("link", { name: "Add a licence" })).toHaveAttribute("href", "/uecs/licence");
    expect(screen.getByText("Next")).toBeInTheDocument();
    // a finished step is not a link, and says it is done to a screen reader
    expect(screen.queryByRole("link", { name: "Add your company details" })).not.toBeInTheDocument();
    expect(screen.getByText("Add your company details")).toBeInTheDocument();
    expect(screen.getByText("Done:")).toBeInTheDocument();
    expect(screen.getByText("Optional")).toBeInTheDocument();
  });

  it("explains a wait that is not the company's doing", async () => {
    allow("org.manage");
    serve({ "/onboarding": list() });
    render(<OnboardingCard />);
    expect(await screen.findByText("Impact Driver is still preparing the regulatory library.")).toBeInTheDocument();
  });

  it("can be hidden", async () => {
    allow("org.manage");
    serve({ "/onboarding": list(), "PUT-ignored": {} });
    render(<OnboardingCard />);
    await userEvent.click(await screen.findByRole("button", { name: "Hide for now" }));
    expect(ctx.api.put).toHaveBeenCalledWith("/onboarding", { dismissed: true });
  });

  it("says setup is complete when it is", async () => {
    allow("org.manage");
    serve({ "/onboarding": list({ done: 3, complete: true }) });
    render(<OnboardingCard />);
    expect(await screen.findByText("Setup is complete")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hide this" })).toBeInTheDocument();
  });

  it("is not shown once hidden, or to people who do not set the company up", async () => {
    allow("org.manage");
    serve({ "/onboarding": list({ dismissed: true }) });
    const { container, unmount } = render(<OnboardingCard />);
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(ctx.api.get).toHaveBeenCalled();
    unmount();
    resetCtx();
    allow("view.all");
    serve({ "/onboarding": list() });
    const second = render(<OnboardingCard />);
    expect(second.container).toBeEmptyDOMElement();
    expect(ctx.api.get).not.toHaveBeenCalled();
  });
});

describe("bringing the checklist back", () => {
  it("offers it only after it was hidden", async () => {
    allow("org.manage");
    serve({ "/onboarding": list({ dismissed: true }) });
    render(<OnboardingToggle />);
    await userEvent.click(await screen.findByRole("button", { name: "Show it again" }));
    expect(ctx.api.put).toHaveBeenCalledWith("/onboarding", { dismissed: false });
  });
  it("shows nothing while it is visible", async () => {
    allow("org.manage");
    serve({ "/onboarding": list() });
    const { container } = render(<OnboardingToggle />);
    await vi.waitFor(() => expect(container).toBeEmptyDOMElement());
    expect(ctx.api.get).toHaveBeenCalled();
  });
});
