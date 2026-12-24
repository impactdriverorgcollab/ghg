"use client";

import { useEffect } from "react";

/** Registers the service worker that lets the app be installed and shows an offline notice. Only in a built app, never in development. */
export function RegisterWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // the app works the same without it
    });
  }, []);
  return null;
}
