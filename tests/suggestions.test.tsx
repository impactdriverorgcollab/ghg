import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});
vi.mock("next/navigation", () => ({ usePathname: () => "/uecs", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), useSearchParams: () => new URLSearchParams() }));

import { Suggestions } from "@/components/uecs/Suggestions";
import { calls, ctx, resetCtx, serve } from "./uecs-context-mock";

const s = (over = {}) => ({ requirementId: "r1", requirementTitle: "Report flaring volumes", instrument: "Flaring Regulations", section: "4.2", assetId: "a1", assetName: "Alpha", confidence: "applies", reasons: ["The asset is in production, which this requirement covers."], criteria: null, ...over });
const result = (rows: unknown[], counts = { applies: 1, not_applies: 1, unclear: 1 }) => ({ counts, total: rows.length, rows });

beforeEach(() => resetCtx());

describe("suggested decisions", () => {
  it("shows each suggestion with its reason, and counts for the three kinds", async () => {
    serve({
      "/applicability/suggestions": result([s(), s({ requirementId: "r2", requirementTitle: "Keep a spill log", confidence: "not_applies", reasons: ["The asset is in exploration, but this requirement covers production."] }), s({ requirementId: "r3", requirementTitle: "Train staff", confidence: "unclear", reasons: ["The library does not limit this requirement."], criteria: "All operators." })]),
      "/r/assets": { rows: [], total: 0 },
    });
    render(<Suggestions />);
    expect(await screen.findByText("The asset is in production, which this requirement covers.")).toBeInTheDocument();
    expect(screen.getByText("The asset is in exploration, but this requirement covers production.")).toBeInTheDocument();
    expect(screen.getByText("The library also says: All operators.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Looks like it applies/ })).toHaveTextContent("1");
  });

  it("accepts one suggestion, tells the person it is only a draft, and refreshes", async () => {
    serve({ "/applicability/suggestions": (_p: string, body?: unknown) => (body ? { id: "x" } : result([s()])), "/r/assets": { rows: [], total: 0 } });
    render(<Suggestions />);
    await userEvent.click(await screen.findByRole("button", { name: "Use this suggestion" }));
    expect(ctx.api.post).toHaveBeenCalledWith("/applicability/suggestions", { requirementId: "r1", assetId: "a1" });
    expect(await screen.findByText(/A draft decision was created/)).toHaveTextContent("then send it for review");
  });

  it("gives no button for one the library cannot answer, only a way to decide it", async () => {
    serve({ "/applicability/suggestions": result([s({ confidence: "unclear", reasons: ["Nothing to match."] })], { applies: 0, not_applies: 0, unclear: 1 }), "/r/assets": { rows: [], total: 0 } });
    render(<Suggestions />);
    expect(await screen.findByRole("link", { name: "Decide it yourself" })).toHaveAttribute("href", "/uecs/library/r1");
    expect(screen.queryByRole("button", { name: "Use this suggestion" })).not.toBeInTheDocument();
  });

  it("creates drafts for all that look like they apply, and says each still needs a second person", async () => {
    serve({ "/applicability/suggestions": (p: string, body?: unknown) => (p.endsWith("/all") ? { created: 3 } : body ? { id: "x" } : result([s()], { applies: 3, not_applies: 0, unclear: 0 })), "/r/assets": { rows: [], total: 0 } });
    render(<Suggestions />);
    await userEvent.click(await screen.findByRole("button", { name: "Create drafts for all that look like they apply" }));
    expect(await screen.findByText(/3 draft decisions were created/)).toHaveTextContent("second person's review");
  });

  it("filters by one of the three kinds when its count is chosen", async () => {
    serve({ "/applicability/suggestions": result([s()]), "/r/assets": { rows: [], total: 0 } });
    render(<Suggestions />);
    await userEvent.click(await screen.findByRole("button", { name: /Looks like it does not apply/ }));
    await waitFor(() => expect(calls.filter((c) => c.method === "GET").some((c) => c.path.includes("confidence=not_applies"))).toBe(true));
  });

  it("explains an empty list", async () => {
    serve({ "/applicability/suggestions": result([], { applies: 0, not_applies: 0, unclear: 0 }), "/r/assets": { rows: [], total: 0 } });
    render(<Suggestions />);
    expect(await screen.findByText("Nothing to suggest")).toBeInTheDocument();
  });

  it("shows a refusal from the server and refreshes the list", async () => {
    serve({
      "/applicability/suggestions": (_p: string, body?: unknown) => {
        if (body) throw new Error("That suggestion is no longer available. Someone may have already decided it.");
        return result([s()]);
      },
      "/r/assets": { rows: [], total: 0 },
    });
    render(<Suggestions />);
    await userEvent.click(await screen.findByRole("button", { name: "Use this suggestion" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no longer available");
  });
});
