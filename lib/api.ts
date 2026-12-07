/**
 * Calls to the Impact Driver backend. The JV Tool shares its sign-in with the core platform
 * (POST /auth/login, POST /auth/register) and adds its own routes under /jv.
 */
const API = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiFailure extends Error {
  constructor(
    message: string,
    public status: number,
    /** Validation messages keyed by field name, when the server gave them. */
    public fieldErrors: Record<string, string> = {},
  ) {
    super(message);
  }
}

const NETWORK_MESSAGE =
  "We could not reach the server. Check your connection and try again.";

/** Turns the backend's error bodies (VineJS list, keyed object, or message) into one shape. */
function readFieldErrors(body: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  const errors = (body as { errors?: unknown })?.errors;
  if (Array.isArray(errors)) {
    for (const e of errors) {
      if (e && typeof e === "object" && "field" in e && "message" in e) {
        const { field, message } = e as { field: string; message: string };
        if (field && !out[field]) out[field] = message;
      }
    }
  } else if (errors && typeof errors === "object") {
    for (const [field, value] of Object.entries(errors)) {
      const message = Array.isArray(value) ? value[0] : value;
      if (typeof message === "string" && !out[field]) out[field] = message;
    }
  }
  return out;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
  } catch {
    throw new ApiFailure(NETWORK_MESSAGE, 0);
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // an empty or non-JSON body is handled below
  }
  if (!res.ok) {
    const fieldErrors = readFieldErrors(body);
    const message =
      (body as { message?: string })?.message ??
      Object.values(fieldErrors)[0] ??
      "Something went wrong. Try again.";
    throw new ApiFailure(message, res.status, fieldErrors);
  }
  return body as T;
}

export interface SessionUser {
  id: string;
  email: string;
  emailVerifiedAt?: string | null;
  profile?: { firstName?: string | null } | null;
}

interface AuthResponse {
  data: { user: SessionUser; accessToken: string };
}

export async function login(email: string, password: string) {
  const res = await call<AuthResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  return res.data;
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
  bio?: string;
  organizationName: string;
  organizationSize: string;
  organizationRole: string;
}

export async function register(payload: RegisterPayload) {
  return call<{ message: string }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
