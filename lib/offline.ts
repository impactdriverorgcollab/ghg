/**
 * Offline copies of records, for the organisations whose package includes offline use (Impact Driver staff switch it on, and set how
 * many days a device may keep a copy).
 *
 * What is kept: the answers of a short list of read-only screens (obligations, the calendar, permits, the management dashboard) and the
 * three calls that start the app, as they were the last time the person looked at them online. Nothing is ever changed offline.
 *
 * Protection: a copy belongs to the person who is signed in and is removed when they sign out, when it is older than the allowed days,
 * when the package stops including offline use, and whenever the app starts with nobody signed in. It is stored in the browser on this
 * device, without extra encryption, so it is only as safe as the device itself.
 */
const DB = "uecs-offline";
const STORE = "copies";
const DAY = 86_400_000;

const DAYS_KEY = "uecs.offlineDays";
// remembered between visits, so the app can start with no connection before it has asked the server what the package allows
let days = (() => {
  try {
    return typeof window === "undefined" ? 0 : Math.max(0, Number(window.localStorage.getItem(DAYS_KEY)) || 0);
  } catch {
    return 0;
  }
})();
export const offlineOn = () => days > 0;

/** The address (without the query) of a read-only answer that may be kept. */
const KEEP = [
  /^\/me$/,
  /^\/meta$/,
  /^\/mfa\/status$/,
  /^\/orgs\/[^/]+\/(obligations|calendar|permit-overview|package)$/,
  /^\/orgs\/[^/]+\/obligations\/[^/]+$/,
  /^\/orgs\/[^/]+\/dashboards\/management$/,
  /^\/orgs\/[^/]+\/r\/(permits|permit_conditions)(\/[^/]+)?$/,
];
export const worthKeeping = (path: string) => KEEP.some((re) => re.test(path.split("?")[0]));

function open(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => {
      db.close();
      resolve(req ? (req.result as T) : null);
    };
    tx.onerror = tx.onabort = () => {
      db.close();
      resolve(null);
    };
  });
}

const who = () => {
  try {
    return (JSON.parse(window.localStorage.getItem("jv.user") ?? window.sessionStorage.getItem("jv.user") ?? "null")?.email ?? "").toLowerCase();
  } catch {
    return "";
  }
};
const key = (path: string) => `${who()}|${path}`;

export async function remember(path: string, body: unknown) {
  if (!offlineOn() || !who() || !worthKeeping(path)) return;
  await run("readwrite", (s) => s.put({ savedAt: Date.now(), body }, key(path)));
}

export interface Copy {
  body: unknown;
  savedAt: number;
}

export async function recall(path: string): Promise<Copy | null> {
  if (!offlineOn() || !who() || !worthKeeping(path)) return null;
  const c = await run<Copy>("readonly", (s) => s.get(key(path)));
  if (!c || Date.now() - c.savedAt > days * DAY) return null;
  // a code step that was waiting when the copy was made is not something to skip offline
  if (path === "/mfa/status" && (c.body as { pending?: boolean })?.pending) return null;
  return c;
}

export async function forgetAll() {
  days = 0;
  try {
    window.localStorage.removeItem(DAYS_KEY);
  } catch {
    // nothing to forget
  }
  await run("readwrite", (s) => s.clear());
  tellWorker({ type: "clear" });
}

function tellWorker(message: { type: string; on?: boolean }) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.ready.then((r) => r.active?.postMessage(message)).catch(() => undefined);
}

/** Set from what the package allows. Zero removes everything kept. */
export async function setOfflineDays(n: number) {
  days = Math.max(0, Math.floor(n) || 0);
  try {
    window.localStorage.setItem(DAYS_KEY, String(days));
  } catch {
    // not remembered; the next visit asks the server again
  }
  if (days === 0) await forgetAll();
  else tellWorker({ type: "offline", on: true });
}

/** Called when the app starts and nobody is signed in: nothing may be left behind. */
export async function forgetIfSignedOut() {
  if (!who()) await forgetAll();
}

export const COPY_EVENT = "uecs-offline-copy";
export function announceCopy(savedAt: number) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(COPY_EVENT, { detail: { savedAt } }));
}
