"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type FormEvent, type ReactNode, type SVGProps } from "react";
import { Alert, Button, TextField } from "@/components/ui/form";
import {
  AlertIcon, BellIcon, BuildingIcon, ChartBarIcon, ChevronDownIcon, ChevronRightIcon, ClipboardCheckIcon, CloseIcon, CubeIcon, DocumentIcon, FlagIcon, FolderIcon, HomeIcon, LogoutIcon, MenuIcon, PaperclipIcon, UploadIcon, UsersIcon,
} from "@/components/ui/icons";
import { useRailTip } from "@/components/ui/RailTip";
import { getUser } from "@/lib/session";
import { formatDate, UECS_NAME } from "@/lib/uecs";
import { Notice } from "./kit";
import { MfaGate } from "./Mfa";
import { COPY_EVENT } from "@/lib/offline";
import { UecsProvider, useUecs } from "./UecsContext";

interface NavItem {
  name: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Shown only to people who hold at least one of these permissions. */
  needs?: string[];
  platformOnly?: boolean;
  /** Shown only when the organisation's package includes this. */
  feature?: string;
}

const PUBLIC_PATHS = ["/uecs/sign-in", "/uecs/sign-up", "/uecs/forgot-password", "/uecs/join", "/uecs/terms", "/uecs/privacy"];

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [
      { name: "Dashboard", href: "/uecs", icon: HomeIcon },
      { name: "Compliance calendar", href: "/uecs/calendar", icon: ClipboardCheckIcon },
      { name: "Trends", href: "/uecs/trends", icon: ChartBarIcon, needs: ["dashboard.view"], feature: "analytics" },
      { name: "Map", href: "/uecs/map", icon: BuildingIcon, needs: ["view.all"], feature: "map" },
    ],
  },
  {
    label: "Compliance",
    items: [
      { name: "Regulatory library", href: "/uecs/library", icon: DocumentIcon },
      { name: "Applicability", href: "/uecs/applicability", icon: FlagIcon, needs: ["view.all", "applicability.assess"] },
      { name: "Obligations", href: "/uecs/obligations", icon: ClipboardCheckIcon },
      { name: "Permits", href: "/uecs/permits", icon: DocumentIcon, needs: ["view.all"] },
      { name: "Audits and inspections", href: "/uecs/audits", icon: ClipboardCheckIcon, needs: ["view.all"], feature: "audits" },
      { name: "Non-compliances", href: "/uecs/non-compliances", icon: AlertIcon, feature: "correctiveActions" },
      { name: "Corrective actions", href: "/uecs/actions", icon: AlertIcon, feature: "correctiveActions" },
      { name: "Correspondence", href: "/uecs/correspondence", icon: DocumentIcon, needs: ["view.all"], feature: "submissions" },
      { name: "Submissions", href: "/uecs/submissions", icon: UploadIcon, needs: ["view.all"], feature: "submissions" },
    ],
  },
  {
    label: "Evidence and reports",
    items: [
      { name: "Documents", href: "/uecs/documents", icon: PaperclipIcon },
      { name: "Reports", href: "/uecs/reports", icon: ChartBarIcon, needs: ["reports.view"] },
    ],
  },
  {
    label: "Organisation",
    items: [
      { name: "Licences", href: "/uecs/registers/licences", icon: FolderIcon, needs: ["view.all"] },
      { name: "Assets and fields", href: "/uecs/registers/assets", icon: BuildingIcon, needs: ["view.all"] },
      { name: "Facilities", href: "/uecs/registers/facilities", icon: BuildingIcon, needs: ["view.all"] },
      { name: "Wells and locations", href: "/uecs/registers/wells", icon: CubeIcon, needs: ["view.all"] },
      { name: "Activities", href: "/uecs/registers/activities", icon: ClipboardCheckIcon, needs: ["view.all"] },
      { name: "People and roles", href: "/uecs/people", icon: UsersIcon, needs: ["users.manage"] },
      { name: "Settings", href: "/uecs/setup", icon: ClipboardCheckIcon, needs: ["org.manage"] },
      { name: "History", href: "/uecs/history", icon: DocumentIcon, needs: ["view.all"] },
    ],
  },
  {
    label: "Impact Driver staff",
    items: [
      { name: "Customers", href: "/uecs/admin", icon: BuildingIcon, platformOnly: true },
      { name: "Library keeping", href: "/uecs/admin/library", icon: DocumentIcon, platformOnly: true },
      { name: "Packages", href: "/uecs/admin/packages", icon: FolderIcon, platformOnly: true },
    ],
  },
];

export function UecsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Sign-in and the invitation page are for people who are not signed in yet, so they sit outside the frame.
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) return <>{children}</>;
  return (
    <UecsProvider>
      <Frame>{children}</Frame>
    </UecsProvider>
  );
}

const iconButton = "grid size-11 place-items-center rounded-lg text-primary-300 transition-colors hover:bg-primary-850 hover:text-primary-50 active:bg-primary-700";
const initials = (text: string) =>
  text
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

function Frame({ children }: { children: ReactNode }) {
  const gate = useUecs().state;
  if (gate.kind === "mfa") return <MfaGate status={gate.status} />;
  return <FrameInner>{children}</FrameInner>;
}

function FrameInner({ children }: { children: ReactNode }) {
  const { state, org, setOrgId, reload, signOut, can } = useUecs();
  const [isExpanded, setIsExpanded] = useState(false);
  const pathname = usePathname();
  const [email, setEmail] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setEmail(getUser()?.email ?? ""), 0);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsExpanded(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isExpanded]);
  const [copyFrom, setCopyFrom] = useState<number | null>(null);
  useEffect(() => {
    const onCopy = (e: Event) => setCopyFrom((e as CustomEvent<{ savedAt: number }>).detail.savedAt);
    const onOnline = () => setCopyFrom(null);
    window.addEventListener(COPY_EVENT, onCopy);
    window.addEventListener("online", onOnline);
    return () => {
      window.removeEventListener(COPY_EVENT, onCopy);
      window.removeEventListener("online", onOnline);
    };
  }, []);
  const ready = state.kind === "ready";
  const orgs = ready ? state.me.organisations : [];
  const platform = ready && state.me.platformAdmin;
  const features = org?.packageInfo?.features;
  const allowed = canOpen(pathname, can, platform);
  const missing = notIncluded(pathname, features);

  return (
    <div className="relative flex h-dvh overflow-hidden bg-canvas tracking-snug text-gray-900">
      <Sidebar isExpanded={isExpanded} onToggle={() => setIsExpanded((v) => !v)} onSignOut={signOut} platform={platform} hasOrg={!!org} features={features} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          email={email}
          roleName={org?.role_name}
          onSidebarToggle={() => setIsExpanded((v) => !v)}
          onSignOut={signOut}
          picker={
            orgs.length > 1 ? (
              <label className="flex min-w-0 items-center gap-2 text-sm text-gray-700">
                <span className="sr-only">Organisation</span>
                <select value={org?.id ?? ""} onChange={(e) => setOrgId(e.target.value)} className="h-11 min-w-0 max-w-full rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900">
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="hidden truncate text-sm text-gray-700 sm:block">{org?.name ?? ""}</p>
            )
          }
        />
        <main className="scrollbar-page relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
            {state.kind === "loading" && <PageSkeleton />}
            {state.kind === "error" && (
              <div className="max-w-md space-y-4">
                <h1 className="text-2xl font-semibold tracking-tight text-gray-900">We could not check your access</h1>
                <Alert>{state.message}</Alert>
                <div className="max-w-48">
                  <Button onClick={reload}>Try again</Button>
                </div>
              </div>
            )}
            {ready && copyFrom !== null && <Notice tone="warn">You are offline. This is the copy saved on {formatDate(new Date(copyFrom).toISOString().slice(0, 10))} at {new Date(copyFrom).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}. Nothing can be changed until you are back online.</Notice>}
            {ready && state.codeReminder && <Notice tone="warn">Set up your sign-in code. Next time you sign in you will be asked for a 6 digit code from an authenticator app. <Link href="/uecs/account" className="font-semibold underline underline-offset-2">Set it up now</Link></Notice>}
            {ready && org?.access_ends_on && <Notice tone="warn">Your access to {org.name} ends on {formatDate(org.access_ends_on)}. Ask an administrator if you need more time.</Notice>}
            {ready && org?.status === "suspended" && <Notice tone="warn">This organisation is suspended. You can read everything, but nothing can be changed until Impact Driver lifts the suspension.</Notice>}
            {ready && !org && !(platform && pathname.startsWith("/uecs/admin")) && <NoOrganisation platform={platform} />}
            {ready && (org || (platform && pathname.startsWith("/uecs/admin"))) && (missing ? <NotIncluded what={missing} plan={org?.packageInfo?.name ?? "current"} /> : allowed ? children : <NoAccess />)}
          </div>
        </main>
      </div>
    </div>
  );
}

/** A page the person's role does not allow, reached by typing the address. The menu already hides it. */
export function canOpen(pathname: string, can: (...p: string[]) => boolean, platform: boolean) {
  const items = GROUPS.flatMap((g) => g.items).filter((i) => i.href !== "/uecs" && (pathname === i.href || pathname.startsWith(i.href + "/")));
  const best = items.sort((a, b) => b.href.length - a.href.length)[0];
  if (!best) return true;
  if (best.platformOnly) return platform;
  return !best.needs || can(...best.needs);
}

/** The name of the menu item, when the address belongs to something the organisation's package does not include. */
export function notIncluded(pathname: string, features?: Record<string, boolean>) {
  if (!features) return null;
  const items = GROUPS.flatMap((g) => g.items).filter((i) => i.feature && (pathname === i.href || pathname.startsWith(i.href + "/")));
  const best = items.sort((a, b) => b.href.length - a.href.length)[0];
  return best && features[best.feature!] === false ? best.name : null;
}

function NotIncluded({ what, plan }: { what: string; plan: string }) {
  return (
    <div className="max-w-md space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight text-gray-900">{what} is not in your package</h1>
      <p className="text-base text-gray-700">Your {plan} package does not include it. Records you already made stay as they are. To add it, ask Impact Driver to change your package.</p>
      <Link href="/uecs" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">Go to the dashboard</Link>
    </div>
  );
}

function NoAccess() {
  return (
    <div className="max-w-md space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight text-gray-900">You do not have access to this page</h1>
      <p className="text-base text-gray-700">Your role does not include it. If you need it, ask your organisation&apos;s administrator to change your role.</p>
      <Link href="/uecs" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-2">Go to the dashboard</Link>
    </div>
  );
}

function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-6 motion-reduce:animate-none" role="status" aria-label="Loading">
      <div className="h-8 w-64 rounded-lg bg-gray-200" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-lg bg-white" />
        ))}
      </div>
      <div className="h-56 rounded-lg bg-white" />
    </div>
  );
}

function Sidebar({ isExpanded, onToggle, onSignOut, platform, hasOrg, features }: { isExpanded: boolean; onToggle: () => void; onSignOut: () => void; platform: boolean; hasOrg: boolean; features?: Record<string, boolean> }) {
  const pathname = usePathname();
  const { can } = useUecs();
  const { bind, node, hide } = useRailTip(!isExpanded);
  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => (i.platformOnly ? platform : hasOrg && (!i.needs || can(...i.needs)) && !(i.feature && features?.[i.feature] === false))),
  })).filter((g) => g.items.length > 0);
  return (
    <>
      {node}
      {isExpanded && <div className="fixed inset-0 z-30 bg-primary-900/50 md:hidden" onClick={onToggle} aria-hidden="true" />}
      <aside aria-label="Main" className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-primary-900 transition-[width,transform] duration-200 ease-out md:relative ${isExpanded ? "w-64 translate-x-0" : "w-16 -translate-x-full md:translate-x-0"}`}>
        <div className={`flex h-14 shrink-0 items-center border-b border-primary-700 ${isExpanded ? "justify-between px-4" : "justify-center"}`}>
          {isExpanded ? (
            <>
              <Link href="/uecs" aria-label={`${UECS_NAME} home`} className="rounded-lg">
                <span className="text-base font-semibold text-primary-50">{UECS_NAME}</span>
              </Link>
              <button type="button" onClick={onToggle} aria-label="Collapse the menu" className={iconButton}>
                <CloseIcon className="size-5" />
              </button>
            </>
          ) : (
            <button type="button" onClick={onToggle} aria-label="Expand the menu" className={iconButton}>
              <MenuIcon className="size-5" />
            </button>
          )}
        </div>
        <nav aria-label={UECS_NAME} onScroll={hide} className="scrollbar-rail min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-4">
          {groups.map((g) => (
            <div key={g.label} className="mb-4">
              {isExpanded ? <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-widest text-primary-300">{g.label}</p> : <div className="mx-2 mb-2 border-t border-primary-700" role="presentation" />}
              <ul className="space-y-1">
                {g.items.map((item) => {
                  const active = item.href === "/uecs" ? pathname === item.href : pathname.startsWith(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        // Pages load when they are opened. Pre-loading the whole menu in the background competes with the page the person is waiting for, which hurts on a slow connection.
                        prefetch={false}
                        aria-current={active ? "page" : undefined}
                        aria-label={isExpanded ? undefined : item.name}
                        {...bind(item.name)}
                        className={`flex min-h-11 items-center rounded-lg transition-colors ${isExpanded ? "gap-3 px-3" : "justify-center"} ${active ? "bg-primary-700 text-primary-50" : "text-primary-300 hover:bg-primary-850 hover:text-primary-50 active:bg-primary-700"}`}
                      >
                        <item.icon className={`size-5 shrink-0 ${active ? "text-primary-500" : ""}`} />
                        {isExpanded && (
                          <>
                            <span className="min-w-0 text-sm font-semibold leading-snug">{item.name}</span>
                            {active && <ChevronRightIcon className="ml-auto size-4 shrink-0 opacity-60" />}
                          </>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
        <div className="shrink-0 border-t border-primary-700 p-2">
          <button type="button" onClick={onSignOut} aria-label="Sign out" {...bind("Sign out")} className={`flex min-h-11 w-full items-center rounded-lg text-primary-300 transition-colors hover:bg-primary-850 active:bg-primary-700 ${isExpanded ? "gap-3 px-3" : "justify-center"}`}>
            <LogoutIcon className="size-5 shrink-0" />
            {isExpanded && <span className="text-sm font-semibold">Sign out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

function Bell() {
  const { api, org } = useUecs();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let off = false;
    const check = () => api.root.get<{ unread: number }>("/notifications/count").then((r) => !off && setUnread(r.unread)).catch(() => undefined);
    void check();
    const timer = setInterval(check, 60_000);
    window.addEventListener("uecs-notifications-changed", check);
    return () => {
      off = true;
      clearInterval(timer);
      window.removeEventListener("uecs-notifications-changed", check);
    };
  }, [api, org?.id]);
  return (
    <Link href="/uecs/notifications" aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"} className="relative grid size-11 place-items-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 active:bg-gray-200">
      <BellIcon className="size-5" />
      {unread > 0 && <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-primary-700 px-1 text-xs font-semibold text-white">{unread > 99 ? "99+" : unread}</span>}
    </Link>
  );
}

function Header({ email, roleName, picker, onSidebarToggle, onSignOut }: { email: string; roleName?: string; picker: ReactNode; onSidebarToggle: () => void; onSignOut: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);
  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-gray-200 bg-white px-4">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={onSidebarToggle} aria-label="Open the menu" className="grid size-11 place-items-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 active:bg-gray-200 md:hidden">
          <MenuIcon className="size-5" />
        </button>
        <p className="shrink-0 truncate text-sm font-semibold text-gray-900">{UECS_NAME}</p>
        <div className="mx-1 hidden h-6 w-px bg-gray-200 sm:block" role="presentation" />
        <div className="min-w-0">{picker}</div>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Bell />
        <div className="relative shrink-0" ref={menuRef}>
          <button type="button" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-haspopup="menu" className="flex min-h-11 items-center gap-2 rounded-lg pl-1 pr-2 transition-colors hover:bg-gray-100 active:bg-gray-200">
            <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-primary-700 text-xs font-semibold text-white">
              {initials(email)}
            </span>
            <span className="sr-only">Account menu, </span>
            <span className="hidden max-w-40 truncate text-sm font-semibold text-gray-900 sm:block">{email}</span>
            <ChevronDownIcon className={`hidden size-4 text-gray-700 transition-transform duration-200 sm:block ${menuOpen ? "rotate-180" : ""}`} />
          </button>
          {menuOpen && (
            <div role="menu" className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-lg bg-white shadow-menu">
              <div className="border-b border-gray-200 px-4 py-3">
                <p className="truncate text-sm font-semibold text-gray-900">{email}</p>
                {roleName && <p className="mt-1 text-xs text-gray-700">{roleName}</p>}
              </div>
              <Link href="/uecs/account" role="menuitem" onClick={() => setMenuOpen(false)} className="flex min-h-11 w-full items-center gap-3 px-4 text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-100 active:bg-gray-200">
                Your account and sessions
              </Link>
              <button type="button" role="menuitem" onClick={onSignOut} className="flex min-h-11 w-full items-center gap-3 px-4 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 active:bg-red-100">
                <LogoutIcon className="size-5" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/** Someone with an account and no organisation: they set up their company, or wait for an invitation. */
function NoOrganisation({ platform }: { platform: boolean }) {
  const { api, reload } = useUecs();
  const router = useRouter();
  const [name, setName] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) return setError("Enter the name of your company.");
    setBusy(true);
    setError("");
    try {
      await api.root.post("/orgs", { name, fullName });
      reload();
      router.replace("/uecs/setup");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }
  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-gray-900">Set up your company</h1>
        <p className="mt-1 text-base text-gray-700">You are not part of a company on this system yet. If you were invited, open the link in your invitation email. Otherwise, create your company here and invite your team afterwards.</p>
      </div>
      {platform && <Notice>You are Impact Driver staff. Customers are set up under Customers in the menu, where you can invite their first administrator.</Notice>}
      <form onSubmit={submit} noValidate className="space-y-4 rounded-lg bg-white p-5">
        {error && <Alert>{error}</Alert>}
        <TextField label="Company name" name="name" autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Your name" name="fullName" autoComplete="name" optional value={fullName} onChange={(e) => setFullName(e.target.value)} />
        <div className="max-w-56">
          <Button type="submit" loading={busy} loadingLabel="Creating">
            Create company
          </Button>
        </div>
      </form>
    </div>
  );
}
