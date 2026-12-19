import { describe, expect, it } from "vitest";
import { formatDate, qs, words } from "@/lib/uecs";

describe("words", () => {
  it("turns a stored value into plain words", () => {
    expect(words("awaiting_verification")).toBe("Awaiting verification");
    expect(words("not_yet_due")).toBe("Not yet due");
  });
  it("copes with nothing", () => {
    expect(words(null)).toBe("");
    expect(words(undefined)).toBe("");
    expect(words("")).toBe("");
  });
});

describe("formatDate", () => {
  it("shows a day, month name and year, whatever the time zone of the computer", () => {
    expect(formatDate("2026-12-31")).toBe("31 Dec 2026");
    expect(formatDate("2027-01-01T23:30:00.000Z")).toBe("1 Jan 2027");
  });
  it("shows nothing for nothing, and leaves unreadable text alone", () => {
    expect(formatDate(null)).toBe("");
    expect(formatDate("soon")).toBe("soon");
  });
});

describe("qs", () => {
  it("builds an address query and leaves out what is empty", () => {
    expect(qs({ a: "1", b: "", c: undefined, d: null, e: false, f: 0 })).toBe("?a=1&f=0");
    expect(qs({})).toBe("");
  });
  it("encodes what a person typed", () => {
    expect(qs({ q: "a&b c" })).toBe("?q=a%26b+c");
  });
});
