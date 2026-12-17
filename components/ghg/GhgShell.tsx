"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode, type SVGProps } from "react";
import { Alert, Button } from "@/components/ui/form";
import {
  AlertIcon, BellIcon, BuildingIcon, ChartBarIcon, ChevronDownIcon, ChevronRightIcon, ClipboardCheckIcon, CloseIcon, CubeIcon, DocumentIcon, FlagIcon, FlameIcon, HomeIcon, LogoutIcon, MenuIcon,
  PaperclipIcon, UploadIcon, UsersIcon,
} from "@/components/ui/icons";
import { useRailTip } from "@/components/ui/RailTip";
import { NotificationBell } from "./NotificationBell";
import { GHG_PLATFORM_NAME, GHG_ROLE_LABELS, type GhgRole } from "@/lib/ghg";
import { RequestCompany } from "./SignUp";
import { getUser } from "@/lib/session";
import { GhgProvider, useGhg } from "./GhgContext";

interface NavItem {
  name: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Set when the current page is decided by something other than the address, such as the area switch. */
  active?: boolean;
}

/** A few labelled groups, only screens that exist. The administration group is shown to the GHG administrator only. */
const PUBLIC_PATHS = ["/ghg/sign-in", "/ghg/sign-up", "/ghg/join", "/ghg/terms", "/ghg/privacy"];

const GROUPS: { label: string; items: NavItem[]; adminOnly?: boolean }[] = [
  {
    label: "Navigation",
    items: [
      { name: "Dashboard", href: "/ghg", icon: HomeIcon },
      { name: "Filing", href: "/ghg/submission", icon: ClipboardCheckIcon },
    ],
  },
  {
    label: "Data",
    items: [
      { name: "Facilities", href: "/ghg/facilities", icon: BuildingIcon },
      { name: "Source inventory", href: "/ghg/sources", icon: CubeIcon },
      { name: "Monthly emissions", href: "/ghg/emissions", icon: ChartBarIcon },
      { name: "Production", href: "/ghg/production", icon: FlameIcon },
      { name: "Calculation basis", href: "/ghg/calculations", icon: ClipboardCheckIcon },
      { name: "Incidents and measures", href: "/ghg/incidents", icon: AlertIcon },
      { name: "Evidence", href: "/ghg/evidence", icon: PaperclipIcon },
      { name: "Instrument data", href: "/ghg/instruments", icon: UploadIcon },
    ],
  },
  {
    label: "Leak detection",
    items: [
      { name: "LDAR overview", href: "/ghg/ldar", icon: FlameIcon },
      { name: "Surveys and leaks", href: "/ghg/ldar/surveys", icon: AlertIcon },
      { name: "Equipment data", href: "/ghg/ldar/equipment", icon: CubeIcon },
    ],
  },
  {
    label: "Reporting",
    items: [
      { name: "Report text", href: "/ghg/report", icon: DocumentIcon },
      { name: "Targets", href: "/ghg/targets", icon: FlagIcon },
      { name: "Benchmarking", href: "/ghg/benchmarking", icon: ChartBarIcon },
      { name: "Management plan", href: "/ghg/gmp", icon: DocumentIcon },
      { name: "Upload Excel", href: "/ghg/import", icon: UploadIcon },
    ],
  },
  {
    label: "Company",
    items: [
      { name: "Company setup", href: "/ghg/setup", icon: ClipboardCheckIcon },
      { name: "People and roles", href: "/ghg/people", icon: UsersIcon },
      { name: "Help", href: "/ghg/help", icon: DocumentIcon },
    ],
  },
  {
    label: "Administration",
    adminOnly: true,
    items: [
      { name: "Overview", href: "/ghg/admin", icon: HomeIcon },
      { name: "All companies", href: "/ghg/admin/portfolio", icon: ChartBarIcon },
      { name: "Operators", href: "/ghg/admin/operators", icon: BuildingIcon },
      { name: "Plans and pricing", href: "/ghg/admin/plans", icon: FlagIcon },
      { name: "Deadline reminders", href: "/ghg/admin/reminders", icon: BellIcon },
      { name: "Access and invitations", href: "/ghg/admin/people", icon: UsersIcon },
      { name: "Email log", href: "/ghg/admin/emails", icon: BellIcon },
      { name: "Audit trail", href: "/ghg/admin/audit", icon: DocumentIcon },
    ],
  },
];

export function GhgShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Sign-in and the invitation page are for people who are not signed in yet, so they sit outside the frame.
  if (PUBLIC_PATHS.some((p) => pathname.startsWith(p))) return <>{children}</>;
  return (
    <GhgProvider>
      <Frame>{children}</Frame>
    </GhgProvider>
  );
}

const iconButton =
  "grid size-11 place-items-center rounded-lg text-primary-300 transition-colors hover:bg-primary-850 hover:text-primary-50 active:bg-primary-700";

const initials = (text: string) =>
  text
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

function Frame({ children }: { children: ReactNode }) {
  const { state, company, setCompanyId, reload, signOut } = useGhg();
  const [isExpanded, setIsExpanded] = useState(false);
  const [email, setEmail] = useState("");

  useEffect(() => {
    // read after mount: the session lives in browser storage
    const id = setTimeout(() => setEmail(getUser()?.email ?? ""), 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!isExpanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setIsExpanded(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isExpanded]);

  const toggle = () => setIsExpanded((v) => !v);
  const pathname = usePathname();
  const router = useRouter();
  const isAdmin = state.kind === "ready" && state.access.isAdmin;
  // The first thing a company sees is its setup. Once any part of it is saved, the dashboard is the landing page again.
  const firstSetup = state.kind === "ready" && !isAdmin && company?.is_owner === true && !company.setup_saved_at;
  useEffect(() => {
    let later = false;
    try {
      later = window.sessionStorage.getItem("ghg.setup.later") === "1";
    } catch {
      // storage blocked: the setup is offered again each time
    }
    if (firstSetup && !later && pathname === "/ghg") router.replace("/ghg/setup");
  }, [firstSetup, pathname, router]);
  // The administrator has two separate areas. Everything under /ghg/admin is the administrator area; the rest is an operator's workspace.
  const adminMode = isAdmin && pathname.startsWith("/ghg/admin");
  const roles: GhgRole[] =
    state.kind === "ready" ? [...new Set(state.access.roles.filter((r) => r.role === "ghg_admin" || r.companyId === company?.id).map((r) => r.role))] : [];

  return (
    // "relative" on the frame and on main matters: screen-reader-only text (captions, hidden labels) is absolutely positioned.
    // Without a positioned ancestor it is placed against the whole document, stretches it past the window, and the entire
    // frame scrolls away leaving white space below. With it, that text stays inside main and scrolls with the content.
    <div className="relative flex h-dvh overflow-hidden bg-canvas tracking-snug text-gray-900">
      <Sidebar isExpanded={isExpanded} onToggle={toggle} onSignOut={signOut} isAdmin={isAdmin} adminMode={adminMode} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          email={email}
          roles={roles}
          onSidebarToggle={toggle}
          onSignOut={signOut}
          picker={
            adminMode ? (
              <p className="truncate text-sm font-semibold text-primary-800">Administrator area</p>
            ) : state.kind === "ready" && state.companies.length > 1 ? (
              <label className="flex min-w-0 items-center gap-2 text-sm text-gray-700">
                <span className="sr-only">Operator</span>
                <select
                  value={company?.id ?? ""}
                  onChange={(e) => setCompanyId(e.target.value)}
                  className="h-11 min-w-0 max-w-full rounded-lg border border-gray-500 bg-white px-3 text-base text-gray-900"
                >
                  {state.companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="hidden truncate text-sm text-gray-700 sm:block">{company?.name ?? ""}</p>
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
            {state.kind === "ready" && isAdmin && !adminMode && company && (
              <p className="mb-6 rounded-lg bg-amber-50 px-4 py-3 text-base text-amber-950">
                You are in the <span className="font-semibold">operator workspace</span> for {company.name}, which is what its own people see. To invite people or add operators, switch to <Link href="/ghg/admin" className="font-semibold underline underline-offset-2">Administration</Link>.
              </p>
            )}
            {state.kind === "ready" && company && !isAdmin && !company.verified && (
              <p className="mb-6 rounded-lg bg-blue-50 px-4 py-3 text-base text-blue-950">
                We are checking your company and licence details. You can explore and enter data meanwhile. The filing-ready Excel, the draft report and sign-off turn on once the check is done.
              </p>
            )}
            {state.kind === "ready" && (state.access.roles.length === 0 ? <NoGhgAccess /> : children)}
          </div>
        </main>
      </div>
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

function Sidebar({ isExpanded, onToggle, onSignOut, isAdmin, adminMode }: { isExpanded: boolean; onToggle: () => void; onSignOut: () => void; isAdmin: boolean; adminMode: boolean }) {
  const pathname = usePathname();
  const { bind, node, hide } = useRailTip(!isExpanded);
  return (
    <>
      {node}
      {isExpanded && <div className="fixed inset-0 z-30 bg-primary-900/50 md:hidden" onClick={onToggle} aria-hidden="true" />}
      <aside
        aria-label="Main"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-primary-900 transition-[width,transform] duration-200 ease-out md:relative ${
          isExpanded ? "w-64 translate-x-0" : "w-16 -translate-x-full md:translate-x-0"
        }`}
      >
        <div className={`flex h-14 shrink-0 items-center border-b border-primary-700 ${isExpanded ? "justify-between px-4" : "justify-center"}`}>
          {isExpanded ? (
            <>
              <Link href="/ghg" aria-label="GHG Reporting home" className="rounded-lg">
                <span className="text-base font-semibold text-primary-50">{GHG_PLATFORM_NAME}</span>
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

        <nav aria-label="GHG reporting" onScroll={hide} className="scrollbar-rail min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-4">
          {isAdmin && (
            <NavGroup
              label="Area"
              items={[
                { name: "Administration", href: "/ghg/admin", icon: UsersIcon, active: adminMode },
                { name: "Operator workspace", href: "/ghg", icon: BuildingIcon, active: !adminMode },
              ]}
              pathname={pathname}
              isExpanded={isExpanded}
              bind={bind}
            />
          )}
          {GROUPS.filter((g) => (isAdmin && adminMode ? g.adminOnly : !g.adminOnly)).map((g) => (
            <NavGroup key={g.label} label={g.label} items={g.items} pathname={pathname} isExpanded={isExpanded} bind={bind} />
          ))}
        </nav>

        <div className="shrink-0 border-t border-primary-700 p-2">
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            {...bind("Sign out")}
            className={`flex min-h-11 w-full items-center rounded-lg text-primary-500 transition-colors hover:bg-primary-850 active:bg-primary-700 ${isExpanded ? "gap-3 px-3" : "justify-center"}`}
          >
            <LogoutIcon className="size-5 shrink-0" />
            {isExpanded && <span className="text-sm font-semibold">Sign out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

type Bind = (text: string) => Record<string, unknown>;

function NavGroup({ label, items, pathname, isExpanded, bind }: { label: string; items: NavItem[]; pathname: string; isExpanded: boolean; bind: Bind }) {
  return (
    <div className="mb-4">
      {isExpanded ? (
        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-widest text-primary-300">{label}</p>
      ) : (
        <div className="mx-2 mb-2 border-t border-primary-700" role="presentation" />
      )}
      <ul className="space-y-1">
        {items.map((item) => {
          const active = item.active ?? (item.href === "/ghg" ? pathname === item.href : pathname.startsWith(item.href));
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                aria-label={isExpanded ? undefined : item.name}
                {...bind(item.name)}
                className={`flex min-h-11 items-center rounded-lg transition-colors ${isExpanded ? "gap-3 px-3" : "justify-center"} ${
                  active ? "bg-primary-700 text-primary-50" : "text-primary-300 hover:bg-primary-850 hover:text-primary-50 active:bg-primary-700"
                }`}
              >
                <item.icon className={`size-5 shrink-0 ${active ? "text-primary-500" : ""}`} />
                {isExpanded ? (
                  <>
                    <span className="min-w-0 text-sm font-semibold leading-snug">{item.name}</span>
                    {active && <ChevronRightIcon className="ml-auto size-4 shrink-0 opacity-60" />}
                  </>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}


function Header({ email, roles, picker, onSidebarToggle, onSignOut }: { email: string; roles: GhgRole[]; picker: ReactNode; onSidebarToggle: () => void; onSignOut: () => void }) {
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
        <button
          type="button"
          onClick={onSidebarToggle}
          aria-label="Open the menu"
          className="grid size-11 place-items-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 active:bg-gray-200 md:hidden"
        >
          <MenuIcon className="size-5" />
        </button>
        <p className="shrink-0 truncate text-sm font-semibold text-gray-900">{GHG_PLATFORM_NAME}</p>
        <div className="mx-1 hidden h-6 w-px bg-gray-200 sm:block" role="presentation" />
        <div className="min-w-0">{picker}</div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
      <NotificationBell />
      <div className="relative shrink-0" ref={menuRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="flex min-h-11 items-center gap-2 rounded-lg pl-1 pr-2 transition-colors hover:bg-gray-100 active:bg-gray-200"
        >
          <span aria-hidden="true" className="grid size-8 place-items-center rounded-lg bg-primary-700 text-xs font-semibold text-white">{initials(email)}</span>
          <span className="sr-only">Account menu, </span>
          <span className="hidden max-w-40 truncate text-sm font-semibold text-gray-900 sm:block">{email}</span>
          <ChevronDownIcon className={`hidden size-4 text-gray-700 transition-transform duration-200 sm:block ${menuOpen ? "rotate-180" : ""}`} />
        </button>
        {menuOpen && (
          <div role="menu" className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-lg bg-white shadow-menu">
            <div className="border-b border-gray-200 px-4 py-3">
              <p className="truncate text-sm font-semibold text-gray-900">{email}</p>
              {roles.length > 0 && <p className="mt-1 text-xs text-gray-700">{roles.map((r) => GHG_ROLE_LABELS[r]).join(", ")}</p>}
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={onSignOut}
              className="flex min-h-11 w-full items-center gap-3 px-4 text-sm font-semibold text-red-700 transition-colors hover:bg-red-50 active:bg-red-100"
            >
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

/** Someone with an account and no role yet: ask for their company to be set up, or wait for an invitation. */
function NoGhgAccess() {
  return (
    <div className="space-y-8">
      <RequestCompany />
      <p className="max-w-xl text-base leading-relaxed text-gray-700">
        Already invited to a company? Open the link in your invitation email instead, or ask your administrator to invite you.
      </p>
    </div>
  );
}
