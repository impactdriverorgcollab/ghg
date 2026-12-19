import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});
vi.mock("next/image", () => ({ default: () => null }));
const http = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock("@/lib/uecs", async () => {
  const real = await vi.importActual<typeof import("@/lib/uecs")>("@/lib/uecs");
  return { ...real, http: { ...real.http, post: http.post, get: http.get } };
});

import { MfaGate, MfaCard } from "@/components/uecs/Mfa";
import { ctx, resetCtx, serve } from "./uecs-context-mock";

const status = (over = {}) => ({ required: true, enrolled: true, verified: false, pending: true, canTurnOff: false, recoveryCodesLeft: 10, ...over });

beforeEach(() => {
  resetCtx();
  http.post.mockReset();
  window.sessionStorage.setItem("jv.accessToken", "tok");
});

describe("the sign-in code step", () => {
  it("asks for the 6 digit code and sends it", async () => {
    http.post.mockResolvedValue({ verified: true });
    render(<MfaGate status={status()} />);
    await userEvent.type(screen.getByLabelText("6 digit code"), "123456");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(http.post).toHaveBeenCalledWith("tok", "/mfa/verify", { code: "123456" });
    await waitFor(() => expect(ctx.reload).toHaveBeenCalled());
  });

  it("does not send an empty code", async () => {
    render(<MfaGate status={status()} />);
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the 6 digit code");
    expect(http.post).not.toHaveBeenCalled();
  });

  it("shows a wrong code as a wrong code, and stays on the step", async () => {
    http.post.mockRejectedValue(new Error("That code is not right. Check the time on your phone and try again."));
    render(<MfaGate status={status()} />);
    await userEvent.type(screen.getByLabelText("6 digit code"), "000000");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That code is not right");
    expect(ctx.reload).not.toHaveBeenCalled();
  });

  it("lets a person who lost their phone use a recovery code", async () => {
    http.post.mockResolvedValue({ verified: true, recoveryCodesLeft: 9 });
    render(<MfaGate status={status()} />);
    await userEvent.click(screen.getByRole("button", { name: "I cannot use my app" }));
    await userEvent.type(screen.getByLabelText("Recovery code"), "abcd-2345");
    await userEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(http.post).toHaveBeenCalledWith("tok", "/mfa/verify", { recoveryCode: "abcd-2345" });
  });

  it("can always sign out from this step", async () => {
    render(<MfaGate status={status()} />);
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(ctx.signOut).toHaveBeenCalled();
  });
});

describe("setting the code up", () => {
  it("shows the setup key in groups, checks the first code, then shows recovery codes that must be acknowledged", async () => {
    http.post.mockImplementation(async (_t: string, path: string) => {
      if (path === "/mfa/setup") return { secret: "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", otpauthUri: "otpauth://totp/x" };
      return { recoveryCodes: ["aaaa-bbbb", "cccc-dddd"] };
    });
    render(<MfaGate status={status({ enrolled: false })} />);
    await userEvent.click(screen.getByRole("button", { name: "Set up the code" }));
    expect(await screen.findByText("ABCD EFGH IJKL MNOP QRST UVWX YZ23 4567")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "tap here to add it" })).toHaveAttribute("href", "otpauth://totp/x");
    await userEvent.type(screen.getByLabelText("6 digit code"), "654321");
    await userEvent.click(screen.getByRole("button", { name: "Turn on the code" }));
    expect(await screen.findByRole("heading", { name: "Keep your recovery codes" })).toBeInTheDocument();
    expect(screen.getByText("aaaa-bbbb")).toBeInTheDocument();
    const go = screen.getByRole("button", { name: "Continue" });
    expect(go).toBeDisabled();
    await userEvent.click(screen.getByLabelText("I have saved these codes"));
    expect(go).toBeEnabled();
    await userEvent.click(go);
    expect(ctx.reload).toHaveBeenCalled();
  });

  it("does not move on while the first code is wrong", async () => {
    http.post.mockImplementation(async (_t: string, path: string) => {
      if (path === "/mfa/setup") return { secret: "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567", otpauthUri: "otpauth://totp/x" };
      throw new Error("That code is not right.");
    });
    render(<MfaGate status={status({ enrolled: false })} />);
    await userEvent.click(screen.getByRole("button", { name: "Set up the code" }));
    await userEvent.type(await screen.findByLabelText("6 digit code"), "111111");
    await userEvent.click(screen.getByRole("button", { name: "Turn on the code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("not right");
    expect(screen.queryByRole("heading", { name: "Keep your recovery codes" })).not.toBeInTheDocument();
  });
});

describe("on the account page", () => {
  it("offers to turn it on when it is off and not required", async () => {
    serve({ "/mfa/status": status({ required: false, enrolled: false, pending: false }) });
    render(<MfaCard />);
    expect(await screen.findByText("Off.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Turn it on" })).toBeInTheDocument();
  });
  it("says a role that requires it cannot turn it off", async () => {
    serve({ "/mfa/status": status({ verified: true, pending: false, canTurnOff: false }) });
    render(<MfaCard />);
    expect(await screen.findByText(/On\. 10 recovery codes left/)).toBeInTheDocument();
    expect(screen.getByText(/cannot be turned off/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Turn it off" })).not.toBeInTheDocument();
  });
  it("lets someone who opted in turn it off, with a current code", async () => {
    serve({ "/mfa/status": status({ verified: true, pending: false, canTurnOff: true }), "/mfa/disable": { enrolled: false } });
    render(<MfaCard />);
    await userEvent.click(await screen.findByRole("button", { name: "Turn it off" }));
    await userEvent.type(screen.getByLabelText("Enter a current code to turn it off"), "123456");
    await userEvent.click(screen.getAllByRole("button", { name: "Turn it off" })[0]!);
    await waitFor(() => expect(ctx.api.root.post).toHaveBeenCalledWith("/mfa/disable", { code: "123456" }));
  });
});
