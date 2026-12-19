import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});
vi.mock("next/navigation", () => ({ usePathname: () => "/uecs", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

import { canOpen } from "@/components/uecs/UecsShell";

const can = (...have: string[]) => (...p: string[]) => p.length === 0 || p.some((x) => have.includes(x));

describe("which pages a role may open by typing the address", () => {
  it("lets everyone into the dashboard, notifications and their account", () => {
    for (const path of ["/uecs", "/uecs/notifications", "/uecs/account"]) expect(canOpen(path, can(), false)).toBe(true);
  });
  it("keeps a contractor out of people, settings, permits and reports", () => {
    const contractor = can("view.assigned", "obligations.work", "actions.work", "documents.upload");
    for (const path of ["/uecs/people", "/uecs/setup", "/uecs/permits", "/uecs/permits/abc", "/uecs/reports", "/uecs/registers/assets", "/uecs/trends"]) expect(canOpen(path, contractor, false)).toBe(false);
    for (const path of ["/uecs/obligations", "/uecs/obligations/abc", "/uecs/actions", "/uecs/documents", "/uecs/calendar"]) expect(canOpen(path, contractor, false)).toBe(true);
  });
  it("lets an administrator into people and settings", () => {
    const admin = can("view.all", "users.manage", "org.manage", "reports.view", "dashboard.view");
    for (const path of ["/uecs/people", "/uecs/setup", "/uecs/reports", "/uecs/trends"]) expect(canOpen(path, admin, false)).toBe(true);
  });
  it("opens the staff pages only to staff, including the library keeping page under it", () => {
    const anyone = can("view.all", "org.manage", "users.manage");
    expect(canOpen("/uecs/admin", anyone, false)).toBe(false);
    expect(canOpen("/uecs/admin/library", anyone, false)).toBe(false);
    expect(canOpen("/uecs/admin", can(), true)).toBe(true);
    expect(canOpen("/uecs/admin/library", can(), true)).toBe(true);
  });
  it("does not mistake a page that merely starts with the same letters", () => {
    expect(canOpen("/uecs/peoples", can(), false)).toBe(true);
  });
});
