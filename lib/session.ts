/**
 * Browser session storage. "Remember me" decides where the token lives:
 * ticked = localStorage (survives closing the browser), unticked = sessionStorage (cleared with the tab).
 * Only call these from client components.
 */
const TOKEN_KEY = "jv.accessToken";
const USER_KEY = "jv.user";

interface StoredUser {
  id: string;
  email: string;
  firstName?: string;
}

export function saveSession(token: string, user: StoredUser, remember: boolean) {
  clearSession();
  const store = remember ? window.localStorage : window.sessionStorage;
  store.setItem(TOKEN_KEY, token);
  store.setItem(USER_KEY, JSON.stringify({ id: user.id, email: user.email, firstName: user.firstName }));
}

export function getToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY) ?? window.sessionStorage.getItem(TOKEN_KEY);
}

export function getUser(): StoredUser | null {
  const raw = window.localStorage.getItem(USER_KEY) ?? window.sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function clearSession() {
  // offline copies belong to the session that made them
  if (typeof indexedDB !== "undefined") void import("./offline").then((m) => m.forgetAll());
  for (const store of [window.localStorage, window.sessionStorage]) {
    store.removeItem(TOKEN_KEY);
    store.removeItem(USER_KEY);
  }
}

/** Only allow same-site paths as a post-login destination, so a crafted link cannot send people elsewhere. */
export function safeRedirect(value: string | null, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  return value;
}
