"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useRef } from "react";

const PAGES = [
  { href: "/dashboard", label: "Today" },
  { href: "/foods", label: "Foods" },
  { href: "/settings", label: "Settings" },
];

export function NavBar() {
  const pathname = usePathname() ?? "";
  const menu = useRef<HTMLDialogElement>(null);

  // Nobody can go anywhere before the sign-in.
  if (pathname === "/login") return null;

  const active = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const close = () => menu.current?.close();

  return (
    <header className="edge sticky top-0 z-40 flex h-[var(--bar)] items-center justify-between gap-6 bg-plum pt-[env(safe-area-inset-top)]">
      <Link href="/dashboard" className="text-[18px] font-[700] tracking-[-0.01em]">
        macro-engine
      </Link>

      <nav aria-label="Pages" className="flex items-center gap-7 max-md:hidden">
        {PAGES.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            data-tour={href === "/settings" ? "settings-link" : undefined}
            aria-current={active(href) ? "page" : undefined}
            className={`py-2 hover:underline hover:underline-offset-4 ${active(href) ? "font-[700]" : ""}`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <button
        type="button"
        aria-label="Open the menu"
        data-tour="settings-link"
        onClick={() => menu.current?.showModal()}
        className="-m-3 p-3 md:hidden"
      >
        <svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true">
          <path d="M0 6h24M0 14h24" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      </button>

      <dialog ref={menu} aria-label="Menu" className="menu md:hidden">
        <div className="edge flex h-[var(--bar)] items-center justify-between pt-[env(safe-area-inset-top)]">
          <span className="text-[18px] font-[700] tracking-[-0.01em]">macro-engine</span>
          <button type="button" aria-label="Close the menu" onClick={close} className="-m-3 p-3">
            <svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true">
              <path d="M4 2l16 16M20 2L4 18" stroke="currentColor" strokeWidth="2.2" />
            </svg>
          </button>
        </div>
        <nav aria-label="Pages" className="edge mt-8 flex flex-col">
          {PAGES.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              onClick={close}
              aria-current={active(href) ? "page" : undefined}
              className={`py-3 text-[34px] leading-tight tracking-[-0.03em] ${active(href) ? "font-[750]" : "font-[450]"}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </dialog>
    </header>
  );
}
