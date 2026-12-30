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

  it("never stores answers from the server, and keeps page shells only when offline use is switched on", () => {
    const sw = readFileSync("public/sw.js", "utf8");
    expect(sw).toContain('"/_next/static/"');
    expect(sw).not.toMatch(/\/api\//);
    // the only things put in a cache: built files, the precached notice, the flag, and page shells behind the offline switch
    expect(sw.match(/\.put\(/g)?.length).toBe(3);
    expect(sw).toMatch(/if \(res\.ok && url\.pathname\.startsWith\("\/uecs"\) && \(await offlineIsOn\(\)\)\)/);
    // signing out, or the package dropping offline use, removes every kept page
    expect(sw).toMatch(/data\.type === "clear"/);
  });
});
