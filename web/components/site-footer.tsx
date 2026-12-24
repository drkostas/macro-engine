"use client";

import { usePathname } from "next/navigation";

/** Pages that fill the whole screen with one form. A footer there would only add a scroll bar. */
const FULL_SCREEN = ["/login", "/onboard", "/setup"];

export function SiteFooter() {
  const pathname = usePathname() ?? "";
  if (FULL_SCREEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;

  return (
    <footer className="mx-auto mt-8 max-w-6xl border-t border-border px-4 py-4 text-center text-xs text-text-muted">
      <a
        href="https://github.com/drkostas/soma"
        className="inline-block rounded bg-teal/20 px-2 py-0.5 font-medium text-teal"
      >
        part of soma
      </a>{" "}
      <span className="mt-1.5 block sm:mt-0 sm:inline">
        a self-hosted dashboard for Garmin, Hevy and Strava data
      </span>
    </footer>
  );
}
