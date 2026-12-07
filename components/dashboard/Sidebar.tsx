"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, SVGProps } from "react";
import { ChartBarIcon, ChevronRightIcon, CloseIcon, CubeIcon, FolderIcon, HomeIcon, LogoutIcon, MenuIcon, UsersIcon } from "@/components/ui/icons";
import { useRailTip } from "@/components/ui/RailTip";
import type { Me } from "@/lib/jv";
import { hasRole } from "./MeContext";

interface NavItem {
  name: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

/** What each account sees in the menu. Anything the account cannot use is not listed. */
export function navFor(me: Me | null): { main: NavItem[]; admin: NavItem[] } {
  const main: NavItem[] = [{ name: "Dashboard", href: "/dashboard", icon: HomeIcon }];
  const admin: NavItem[] = [];
  if (me && me.roles.length > 0) main.push({ name: "Projects", href: "/dashboard/projects", icon: FolderIcon });
  if (me && me.internal) main.push({ name: "Engines", href: "/dashboard/engines", icon: CubeIcon });
  if (me && hasRole(me, "client_executive")) main.push({ name: "Reports", href: "/dashboard/reports", icon: ChartBarIcon });
  if (me && hasRole(me, "jv_admin")) admin.push({ name: "Manage access", href: "/dashboard/access", icon: UsersIcon });
  return { main, admin };
}

const iconButton =
  "grid size-11 place-items-center rounded-lg text-primary-300 transition-colors hover:bg-primary-850 hover:text-primary-50 active:bg-primary-700";

export function Sidebar({ me, isExpanded, onToggle, onSignOut }: { me: Me | null; isExpanded: boolean; onToggle: () => void; onSignOut: () => void }) {
  const pathname = usePathname();
  const { main, admin } = navFor(me);
  const { bind, node, hide } = useRailTip(!isExpanded);

  return (
    <>
      {node}
      {isExpanded && <div className="fixed inset-0 z-30 bg-primary-900/50 md:hidden" onClick={onToggle} aria-hidden="true" />}

      <aside
        aria-label="Main"
        className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-primary-900 transition-[width,transform] duration-200 ease-out md:relative ${
          isExpanded ? "w-60 translate-x-0" : "w-16 -translate-x-full md:translate-x-0"
        }`}
      >
        <div className={`flex h-14 shrink-0 items-center border-b border-primary-700 ${isExpanded ? "justify-between px-4" : "justify-center"}`}>
          {isExpanded ? (
            <>
              <Link href="/dashboard" aria-label="Dashboard home" className="rounded-lg">
                <Image src="/images/logo-light.png" alt="Impact Driver" width={110} height={28} className="h-7 w-auto" style={{ width: "auto" }} />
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

        <nav aria-label="Dashboard" onScroll={hide} className="scrollbar-rail min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-4">
          <NavGroup label="Navigation" items={main} pathname={pathname} isExpanded={isExpanded} bind={bind} />
          {admin.length > 0 && <NavGroup label="Administration" items={admin} pathname={pathname} isExpanded={isExpanded} bind={bind} />}
        </nav>

        <div className="shrink-0 border-t border-primary-700 p-2">
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            {...bind("Sign out")}
            className={`flex min-h-11 w-full items-center rounded-lg text-primary-500 transition-colors hover:bg-primary-850 active:bg-primary-700 ${
              isExpanded ? "gap-3 px-3" : "justify-center"
            }`}
          >
            <LogoutIcon className="size-5 shrink-0" />
            {isExpanded && <span className="text-sm font-semibold">Sign out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

function NavGroup({ label, items, pathname, isExpanded, bind }: { label: string; items: NavItem[]; pathname: string; isExpanded: boolean; bind: (text: string) => Record<string, unknown> }) {
  return (
    <div className="mb-4">
      {isExpanded ? (
        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-widest text-primary-300">{label}</p>
      ) : (
        <div className="mx-2 mb-2 border-t border-primary-700" role="presentation" />
      )}
      <ul className="space-y-1">
        {items.map((item) => {
          const active = item.href === "/dashboard" ? pathname === item.href : pathname.startsWith(item.href);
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

