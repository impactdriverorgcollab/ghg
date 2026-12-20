import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});

import { PlacesMap } from "@/components/uecs/Map";
import { allow, resetCtx, serve } from "./uecs-context-mock";

const point = (over = {}) => ({ kind: "asset", id: "a1", name: "Alpha plant", latitude: 4.8, longitude: 7.0, type: null, status: null, assetId: "a1", assetName: "Alpha plant", standing: "attention", overdue: 2, openNonCompliances: 1, expiredPermits: 0, renewalDue: 1, ...over });
const data = (over = {}) => ({ points: [point(), point({ kind: "well", id: "w1", name: "Well 7", standing: "ok", overdue: 0, openNonCompliances: 0, renewalDue: 0 })], counts: { attention: 1, watch: 0, ok: 1 }, missing: { assets: 0, facilities: 0, wells: 0 }, ...over });

beforeEach(() => {
  resetCtx();
  allow("view.all");
});

describe("map", () => {
  it("lists every place as text and names the standing, not just the colour", async () => {
    serve({ "/map": data(), "/r/assets": { rows: [], total: 0 } });
    render(<PlacesMap />);
    expect(await screen.findByRole("button", { name: /Alpha plant, asset, needs attention/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Well 7, well or location, on track/ })).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("shows details and a link to the asset when a place is chosen", async () => {
    serve({ "/map": data(), "/r/assets": { rows: [], total: 0 } });
    render(<PlacesMap />);
    await userEvent.click(await screen.findByRole("button", { name: /Alpha plant, asset/ }));
    expect(screen.getByText(/2 overdue obligations/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the asset" })).toHaveAttribute("href", "/uecs/assets/a1");
  });

  it("counts places that have no coordinates instead of guessing", async () => {
    serve({ "/map": data({ missing: { assets: 1, facilities: 2, wells: 0 } }), "/r/assets": { rows: [], total: 0 } });
    render(<PlacesMap />);
    expect(await screen.findByText(/3 registered places have no coordinates/)).toBeInTheDocument();
  });
});
