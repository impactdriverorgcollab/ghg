import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});

import { Analytics } from "@/components/uecs/Analytics";
import { allow, calls, resetCtx, serve } from "./uecs-context-mock";

const months = ["2026-10", "2026-11", "2026-12"];
const data = (over = {}) => ({
  months: 12,
  headline: { onTimeRate: 62.5, dueSoFar: 8, avgDaysToCloseAction: 11.2, avgDaysNonComplianceOpen: null, openNonCompliances: 4, overdueActions: 2, reopenedActions: 1 },
  obligations: months.map((month, i) => ({ month, due: 4, onTime: 2 + i, late: 1, failed: 0, overdue: 1, upcoming: 0, onTimeRate: 50 })),
  actions: months.map((month) => ({ month, raised: 3, closed: 2 })),
  nonCompliances: {
    byMonth: months.map((month) => ({ month, raised: 1 })),
    byClass: [{ name: "Major non-conformity", n: 2 }, { name: "Observation", n: 1 }],
    repeats: [{ title: "Flare pit has no liner", times: 2, assets: 1, latest: "2026-12-01" }],
    busiestAssets: [{ id: "a1", name: "Alpha", nonCompliances: 3, open: 2 }],
  },
  permits: months.map((month) => ({ month, expiring: 1 })),
  reviews: [{ kind: "obligation_review", decisions: 5, avgHours: 6 }, { kind: "applicability_review", decisions: 2, avgHours: 72 }],
  ...over,
});

beforeEach(() => {
  resetCtx();
  allow("dashboard.view", "view.all");
});

describe("trends", () => {
  it("shows the headline figures with what each one counts", async () => {
    serve({ "/analytics": data(), "/r/assets": { rows: [], total: 0 } });
    render(<Analytics />);
    expect(await screen.findByText("62.5%")).toBeInTheDocument();
    expect(screen.getByText(/Of 8 that fell due in this period/)).toBeInTheDocument();
    expect(screen.getByText("11.2")).toBeInTheDocument();
    expect(screen.getByText("Open non-compliances").parentElement).toHaveTextContent("4");
  });

  it("says there is not enough data rather than showing an invented figure", async () => {
    serve({ "/analytics": data({ headline: { onTimeRate: null, dueSoFar: 0, avgDaysToCloseAction: null, avgDaysNonComplianceOpen: null, openNonCompliances: 0, overdueActions: 0, reopenedActions: 0 } }), "/r/assets": { rows: [], total: 0 } });
    render(<Analytics />);
    expect(await screen.findAllByText("Not enough yet")).toHaveLength(3);
    expect(screen.getByText("Nothing has fallen due in this period yet.")).toBeInTheDocument();
  });

  it("draws four charts, each with a text summary of its totals for screen readers", async () => {
    serve({ "/analytics": data(), "/r/assets": { rows: [], total: 0 } });
    render(<Analytics />);
    await screen.findByText("62.5%");
    const charts = screen.getAllByRole("img");
    expect(charts).toHaveLength(4);
    expect(charts[0]).toHaveAccessibleName(/Obligations by month due\. Done on time: 9\. Done late: 3/);
    expect(charts[1]).toHaveAccessibleName(/Raised: 9\. Closed \(verified\): 6/);
  });

  it("opens each chart's figures as a table, so numbers never depend on a graphic", async () => {
    serve({ "/analytics": data(), "/r/assets": { rows: [], total: 0 } });
    render(<Analytics />);
    await screen.findByText("62.5%");
    expect(screen.queryByRole("table", { name: "Obligations by month due" })).not.toBeInTheDocument();
    await userEvent.click(screen.getAllByRole("button", { name: "Show the figures" })[0]!);
    const table = await screen.findByRole("table", { name: "Obligations by month due" });
    expect(within(table).getByText("Oct 26")).toBeInTheDocument();
    expect(within(table).getAllByRole("row")).toHaveLength(4);
    await userEvent.click(screen.getByRole("button", { name: "Hide the figures" }));
    expect(screen.queryByRole("table", { name: "Obligations by month due" })).not.toBeInTheDocument();
  });

  it("lists what keeps coming back, where problems are raised, and how long reviews take", async () => {
    serve({ "/analytics": data(), "/r/assets": { rows: [], total: 0 } });
    render(<Analytics />);
    expect(await screen.findByText("Flare pit has no liner")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Alpha" })).toHaveAttribute("href", "/uecs/assets/a1");
    expect(screen.getByText("6 hours")).toBeInTheDocument();
    expect(screen.getByText("3 days")).toBeInTheDocument();
    expect(screen.getByText(/2 major non-conformity, 1 observation/)).toBeInTheDocument();
  });

  it("asks again when the period or the asset is changed", async () => {
    serve({ "/analytics": data(), "/r/assets": { rows: [{ id: "a1", name: "Alpha" }], total: 1 } });
    render(<Analytics />);
    await screen.findByText("62.5%");
    await userEvent.selectOptions(screen.getByLabelText("Period"), "24");
    await vi.waitFor(() => expect(calls.some((c) => c.path.includes("/analytics?months=24"))).toBe(true));
    await userEvent.selectOptions(await screen.findByLabelText("Asset"), "a1");
    await vi.waitFor(() => expect(calls.some((c) => c.path.includes("months=24&assetId=a1"))).toBe(true));
  });

  it("explains empty lists plainly", async () => {
    serve({ "/analytics": data({ reviews: [], nonCompliances: { byMonth: [], byClass: [], repeats: [], busiestAssets: [] } }), "/r/assets": { rows: [], total: 0 } });
    render(<Analytics />);
    expect(await screen.findByText("No problem has been raised twice.")).toBeInTheDocument();
    expect(screen.getByText("No reviews were decided in this period.")).toBeInTheDocument();
  });
});
