import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});

import { PackageCard, Packages } from "@/components/uecs/Packages";
import { notIncluded } from "@/components/uecs/UecsShell";
import { worthKeeping } from "@/lib/offline";
import { calls, resetCtx, serve } from "./uecs-context-mock";

const featureLabels = { audits: "Audits, inspections and checklists", map: "Map view", offlineRecords: "Offline use of records" };
const limitLabels = { users: "People", assets: "Assets" };
const pkg = (over = {}) => ({ key: "essential", name: "Essential", description: null, priceAmount: null, currency: "NGN", pricePeriod: "month", limits: {}, features: { audits: true, map: true, offlineRecords: false }, offlineDays: 0, rawOfflineDays: 0, organisations: 2, ...over });

beforeEach(() => resetCtx());

describe("staff set packages", () => {
  it("sends the price, the limits (blank means none) and what is included", async () => {
    serve({ "/admin/packages": { packages: [pkg()], featureLabels, limitLabels }, "/admin/packages/essential": { ok: true } });
    render(<Packages />);
    const card = (await screen.findByText("2 companies are on this package. No price set.")).closest("section, div")!.parentElement!;
    await userEvent.type(screen.getByLabelText(/^Amount/), "45000");
    await userEvent.type(screen.getByLabelText(/^People/), "5");
    await userEvent.click(screen.getByLabelText("Map view"));
    await userEvent.click(screen.getByLabelText("Offline use of records"));
    await userEvent.type(await screen.findByLabelText(/Days a device may keep a copy/), "14");
    await userEvent.click(screen.getByRole("button", { name: "Save Essential" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT" && c.path === "/admin/packages/essential")).toBe(true));
    const sent = calls.find((c) => c.method === "PUT")!.body as Record<string, unknown>;
    expect(sent).toMatchObject({ priceAmount: 45000, currency: "NGN", pricePeriod: "month", limits: { users: 5, assets: null }, features: { audits: true, map: false, offlineRecords: true }, offlineDays: 14 });
    expect(card).toBeTruthy();
  });

  it("only offers the days field when offline use is included", async () => {
    serve({ "/admin/packages": { packages: [pkg()], featureLabels, limitLabels } });
    render(<Packages />);
    await screen.findByText(/No price set/);
    expect(screen.queryByLabelText(/Days a device may keep a copy/)).not.toBeInTheDocument();
  });
});

describe("a company sees its package", () => {
  it("shows use against each limit and what is not included", async () => {
    serve({ "/package": { name: "Essential", description: null, priceAmount: 45000, currency: "NGN", pricePeriod: "month", limits: { users: 3 }, features: { audits: false, map: true, offlineRecords: false }, offlineDays: 0, usage: { users: 2, invited: 1, assets: 4 }, featureLabels, limitLabels } });
    render(<PackageCard />);
    expect(await screen.findByText(/3 of 3\. The limit is reached\./)).toBeInTheDocument();
    expect(screen.getByText(/4 of no limit/)).toBeInTheDocument();
    expect(screen.getByText(/Not included: audits, inspections and checklists, offline use of records/)).toBeInTheDocument();
  });
});

describe("pages a package leaves out", () => {
  it("names the page when its feature is off, and leaves the rest open", () => {
    const features = { audits: false, map: true, correctiveActions: false };
    expect(notIncluded("/uecs/audits", features)).toBe("Audits and inspections");
    expect(notIncluded("/uecs/audits/abc", features)).toBe("Audits and inspections");
    expect(notIncluded("/uecs/actions", features)).toBe("Corrective actions");
    expect(notIncluded("/uecs/map", features)).toBeNull();
    expect(notIncluded("/uecs/obligations", features)).toBeNull();
    expect(notIncluded("/uecs/audits", undefined)).toBeNull();
  });
});

describe("what may be kept offline", () => {
  it("is only the short list of read-only screens, never documents, people or history", () => {
    for (const ok of ["/me", "/meta", "/mfa/status", "/orgs/o1/obligations?limit=50", "/orgs/o1/obligations/x", "/orgs/o1/calendar", "/orgs/o1/r/permits", "/orgs/o1/dashboards/management"]) expect(worthKeeping(ok)).toBe(true);
    for (const no of ["/orgs/o1/documents", "/orgs/o1/documents/d1/download", "/orgs/o1/members", "/orgs/o1/history", "/orgs/o1/data/export", "/orgs/o1/r/licences", "/orgs/o1/audit", "/notifications"]) expect(worthKeeping(no)).toBe(false);
  });
});
