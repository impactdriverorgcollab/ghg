import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

describe("installable app", () => {
  it("opens the compliance platform and offers icons that exist", () => {
    const m = manifest();
    expect(m.start_url).toBe("/uecs");
    expect(m.display).toBe("standalone");
    for (const icon of m.icons ?? []) expect(() => readFileSync(`public${icon.src}`)).not.toThrow();
  });

  it("never stores pages or answers from the server, only the app's own built files", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toContain('"/_next/static/"');
    expect(sw).not.toMatch(/\/api\//);
    // the only thing put in a cache is a built file or a precached shell file
    expect(sw.match(/cache\.put\(/g)?.length).toBe(1);
  });
});
