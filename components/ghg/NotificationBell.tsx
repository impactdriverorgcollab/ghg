"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BellIcon } from "@/components/ui/icons";
import { notificationApi } from "@/lib/ghg";
import { getToken } from "@/lib/session";

/** The bell in the top bar. It shows how many notices are unread, as a number so it does not depend on colour. It checks again every minute. */
export function NotificationBell() {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    let off = false;
    const check = () => {
      const token = getToken();
      if (!token) return;
      notificationApi.count(token).then((r) => { if (!off) setUnread(r.unread); }).catch(() => undefined);
    };
    check();
    const timer = setInterval(check, 60_000);
    const onRead = () => check();
    window.addEventListener("ghg-notifications-changed", onRead);
    return () => {
      off = true;
      clearInterval(timer);
      window.removeEventListener("ghg-notifications-changed", onRead);
    };
  }, []);
  return (
    <Link href="/ghg/notifications" aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"} className="relative grid size-11 place-items-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 active:bg-gray-200">
      <BellIcon className="size-5" />
      {unread > 0 && <span className="absolute right-1 top-1 grid min-w-5 place-items-center rounded-full bg-primary-700 px-1 text-xs font-semibold text-white">{unread > 99 ? "99+" : unread}</span>}
    </Link>
  );
}
