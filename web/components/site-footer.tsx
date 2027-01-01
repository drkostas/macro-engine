"use client";

import { usePathname } from "next/navigation";

/** Pages that fill the whole screen with one form. A footer there would only add a scroll bar. */
const FULL_SCREEN = ["/login", "/onboard", "/setup"];

export function SiteFooter() {
  const pathname = usePathname() ?? "";
  if (FULL_SCREEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return null;

  return (
    <footer className="floor edge pb-[calc(32px+env(safe-area-inset-bottom))] pt-14 text-[15px] text-soft">
      <p>
        <a href="https://github.com/drkostas/soma" className="font-[650] text-on underline underline-offset-4">
          part of soma
        </a>
        <span className="ml-2">a self-hosted dashboard for Garmin, Hevy and Strava data</span>
      </p>
    </footer>
  );
}
