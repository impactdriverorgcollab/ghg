"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BellIcon, ChevronDownIcon, LogoutIcon, MenuIcon } from "@/components/ui/icons";
import { admin, ROLE_LABELS, type Me } from "@/lib/jv";
import { getToken } from "@/lib/session";

const initials = (text: string) =>
  text
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "?";

export function Header({ me, email, onSidebarToggle, onSignOut }: { me: Me | null; email: string; onSidebarToggle: () => void; onSignOut: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const isAdmin = !!me?.roles.includes("jv_admin");

  // Administrators see how many access requests are waiting.
  useEffect(() => {
    const token = getToken();
    if (!isAdmin || !token) return;
    let cancelled = false;
    admin
      .requests(token, "pending")
      .then((rows) => !cancelled && setWaiting(rows.length))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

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

  const name = me?.clientName ?? (me?.internal ? "Impact Driver and Uptonville" : email);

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
        <p className="truncate text-sm font-semibold text-gray-900">JV Tool</p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        {isAdmin && (
          <Link
            href="/dashboard/access"
            aria-label={waiting > 0 ? `${waiting} access ${waiting === 1 ? "request" : "requests"} waiting` : "Access requests"}
            className="relative grid size-11 place-items-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 active:bg-gray-200"
          >
            <BellIcon className="size-5" />
            {waiting > 0 && (
              <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-primary-700 px-1 text-xs font-semibold text-white">
                {waiting > 9 ? "9+" : waiting}
              </span>
            )}
          </Link>
        )}

        <div className="mx-1 h-6 w-px bg-gray-200" role="presentation" />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="Account menu"
            className="flex min-h-11 items-center gap-2 rounded-lg pl-1 pr-2 transition-colors hover:bg-gray-100 active:bg-gray-200"
          >
            <span className="grid size-8 place-items-center rounded-lg bg-primary-700 text-xs font-semibold text-white">{initials(name || email)}</span>
            <span className="hidden max-w-40 truncate text-sm font-semibold text-gray-900 sm:block">{name}</span>
            <ChevronDownIcon className={`hidden size-4 text-gray-700 transition-transform duration-200 sm:block ${menuOpen ? "rotate-180" : ""}`} />
          </button>

          {menuOpen && (
            <div role="menu" className="absolute right-0 top-full z-30 mt-2 w-64 overflow-hidden rounded-lg bg-white shadow-menu">
              <div className="border-b border-gray-200 px-4 py-3">
                <p className="truncate text-sm font-semibold text-gray-900">{name}</p>
                <p className="truncate text-sm text-gray-700">{email}</p>
                {me && me.roles.length > 0 && <p className="mt-1 text-xs text-gray-700">{me.roles.map((r) => ROLE_LABELS[r] ?? r).join(", ")}</p>}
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
