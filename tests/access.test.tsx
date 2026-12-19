import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), search: new URLSearchParams() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: nav.push, replace: nav.replace }), useSearchParams: () => nav.search, usePathname: () => "/uecs/sign-in" }));
vi.mock("next/image", () => ({ default: () => null }));
const api = vi.hoisted(() => ({ login: vi.fn(), register: vi.fn() }));
vi.mock("@/lib/api", async () => {
  const real = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...real, login: api.login, register: api.register };
});
const reset = vi.hoisted(() => ({ requestPasswordReset: vi.fn() }));
vi.mock("@/lib/uecs", async () => {
  const real = await vi.importActual<typeof import("@/lib/uecs")>("@/lib/uecs");
  return { ...real, requestPasswordReset: reset.requestPasswordReset };
});

import { UecsSignIn } from "@/components/uecs/UecsAccess";
import { UecsForgotPassword, UecsSignUp } from "@/components/uecs/UecsSignUp";
import { ApiFailure } from "@/lib/api";

beforeEach(() => {
  nav.push.mockReset();
  nav.search = new URLSearchParams();
  api.login.mockReset();
  api.register.mockReset();
  reset.requestPasswordReset.mockReset();
});

describe("sign in", () => {
  it("asks for what is missing, and does not call the server", async () => {
    render(<UecsSignIn />);
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText("Enter your email address.")).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
    expect(api.login).not.toHaveBeenCalled();
  });

  it("checks the shape of the email address", async () => {
    render(<UecsSignIn />);
    await userEvent.type(screen.getByLabelText("Email address"), "not-an-email");
    await userEvent.type(screen.getByLabelText(/Password/), "x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(screen.getByText(/Enter a valid email address/)).toBeInTheDocument();
  });

  it("says the email or password is not right, without saying which", async () => {
    api.login.mockRejectedValue(new ApiFailure("Invalid credentials", 400));
    render(<UecsSignIn />);
    await userEvent.type(screen.getByLabelText("Email address"), "me@example.test");
    await userEvent.type(screen.getByLabelText(/Password/), "wrong");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The email or password is not right");
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("tells the person to wait when there have been too many attempts", async () => {
    api.login.mockRejectedValue(new ApiFailure("slow down", 429));
    render(<UecsSignIn />);
    await userEvent.type(screen.getByLabelText("Email address"), "me@example.test");
    await userEvent.type(screen.getByLabelText(/Password/), "x");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts");
  });

  it("signs in, keeps the session where the person chose, and goes to the dashboard", async () => {
    api.login.mockResolvedValue({ accessToken: "tok", user: { id: "u1", email: "me@example.test", profile: { firstName: "Ada" } } });
    render(<UecsSignIn />);
    await userEvent.type(screen.getByLabelText("Email address"), "me@example.test");
    await userEvent.type(screen.getByLabelText(/Password/), "Secret#123");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/uecs"));
    expect(window.sessionStorage.getItem("jv.accessToken")).toBe("tok");
    expect(window.localStorage.getItem("jv.accessToken")).toBeNull();
  });

  it("remembers the device when asked", async () => {
    api.login.mockResolvedValue({ accessToken: "tok", user: { id: "u1", email: "me@example.test" } });
    render(<UecsSignIn />);
    await userEvent.type(screen.getByLabelText("Email address"), "me@example.test");
    await userEvent.type(screen.getByLabelText(/Password/), "Secret#123");
    await userEvent.click(screen.getByLabelText("Keep me signed in on this device"));
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(window.localStorage.getItem("jv.accessToken")).toBe("tok"));
  });

  it("returns to the page the person asked for, but never to another website", async () => {
    api.login.mockResolvedValue({ accessToken: "tok", user: { id: "u1", email: "me@example.test" } });
    nav.search = new URLSearchParams({ redirect: "/uecs/obligations/abc" });
    const { unmount } = render(<UecsSignIn />);
    await userEvent.type(screen.getByLabelText("Email address"), "me@example.test");
    await userEvent.type(screen.getByLabelText(/Password/), "Secret#123");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/uecs/obligations/abc"));
    unmount();
    nav.push.mockReset();
    nav.search = new URLSearchParams({ redirect: "https://evil.example/steal" });
    render(<UecsSignIn />);
    await userEvent.type(screen.getByLabelText("Email address"), "me@example.test");
    await userEvent.type(screen.getByLabelText(/Password/), "Secret#123");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/uecs"));
  });

  it("links to sign-up, password reset, and the terms", () => {
    render(<UecsSignIn />);
    expect(screen.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/uecs/forgot-password");
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/uecs/sign-up");
    expect(screen.getByRole("link", { name: "terms" })).toHaveAttribute("href", "/uecs/terms");
  });
});

async function fillSignUp(over: Partial<Record<string, string>> = {}) {
  const v = { first: "Adaobi", last: "Okafor", email: "ada@example.test", password: "Str0ng#Pass1", confirm: "Str0ng#Pass1", company: "Demo Oil Ltd", ...over };
  await userEvent.type(screen.getByLabelText("First name"), v.first);
  await userEvent.type(screen.getByLabelText("Last name"), v.last);
  await userEvent.clear(screen.getByLabelText("Email address"));
  await userEvent.type(screen.getByLabelText("Email address"), v.email);
  await userEvent.type(screen.getByLabelText("Password"), v.password);
  await userEvent.type(screen.getByLabelText("Confirm password"), v.confirm);
  await userEvent.type(screen.getByLabelText("Company name"), v.company);
  await userEvent.selectOptions(screen.getByLabelText("Your role"), "manager");
  await userEvent.selectOptions(screen.getByLabelText("Company size"), "small");
}

describe("sign up", () => {
  it("names every field that needs attention and does not send anything", async () => {
    render(<UecsSignUp />);
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getAllByText("Enter at least 3 characters.").length).toBe(3);
    expect(screen.getByText("Choose your role.")).toBeInTheDocument();
    expect(screen.getByText("Choose the size of your company.")).toBeInTheDocument();
    expect(api.register).not.toHaveBeenCalled();
  });

  it("refuses a weak password and one that does not match", async () => {
    render(<UecsSignUp />);
    await fillSignUp({ password: "weak", confirm: "other" });
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(screen.getByText(/Use 8 or more characters/)).toBeInTheDocument();
    expect(screen.getByText("The passwords do not match.")).toBeInTheDocument();
    expect(api.register).not.toHaveBeenCalled();
  });

  it("creates the account and says to check the email", async () => {
    api.register.mockResolvedValue({ message: "ok" });
    render(<UecsSignUp />);
    await fillSignUp();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(api.register).toHaveBeenCalledWith(expect.objectContaining({ email: "ada@example.test", organizationRole: "manager", organizationSize: "small", organizationName: "Demo Oil Ltd" }));
    expect(screen.getByRole("link", { name: "Go to sign in" })).toHaveAttribute("href", "/uecs/sign-in");
  });

  it("fills in an invited address and returns to the invitation after signing in", async () => {
    nav.search = new URLSearchParams({ email: "invited@example.test", redirect: "/uecs/join?token=abc" });
    api.register.mockResolvedValue({ message: "ok" });
    render(<UecsSignUp />);
    expect(screen.getByLabelText("Email address")).toHaveValue("invited@example.test");
    await fillSignUp({ email: "invited@example.test" });
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("link", { name: "Go to sign in" })).toHaveAttribute("href", `/uecs/sign-in?redirect=${encodeURIComponent("/uecs/join?token=abc")}`);
  });

  it("shows the server's complaint beside the field it is about", async () => {
    api.register.mockRejectedValue(new ApiFailure("invalid", 422, { email: "That email address is already registered." }));
    render(<UecsSignUp />);
    await fillSignUp();
    await userEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("That email address is already registered.")).toBeInTheDocument();
  });
});

describe("forgot password", () => {
  it("gives the same answer for any address, so it cannot be used to find who has an account", async () => {
    reset.requestPasswordReset.mockResolvedValue(undefined);
    render(<UecsForgotPassword />);
    await userEvent.type(screen.getByLabelText("Email address"), "nobody@example.test");
    await userEvent.click(screen.getByRole("button", { name: "Send the link" }));
    expect(await screen.findByText(/If an account exists for/)).toBeInTheDocument();
    expect(reset.requestPasswordReset).toHaveBeenCalledWith("nobody@example.test");
  });
  it("checks the address first", async () => {
    render(<UecsForgotPassword />);
    await userEvent.type(screen.getByLabelText("Email address"), "nope");
    await userEvent.click(screen.getByRole("button", { name: "Send the link" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address");
    expect(reset.requestPasswordReset).not.toHaveBeenCalled();
  });
});
