"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { label: "Profile", href: "/profile" },
  { label: "Matches", href: "/matches" },
  { label: "Emails", href: "/emails" },
  { label: "Tracker", href: "/tracker" },
];

export default function TopNav() {
  const pathname = usePathname();

  function isActive(href: string): boolean {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function linkClass(href: string): string {
    return `rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 ${
      isActive(href)
        ? "bg-fire-gradient text-slate-900 shadow-sm"
        : "text-slate-300 hover:bg-white/10 hover:text-white"
    }`;
  }

  return (
    <header className="border-b border-white/10 bg-[#15121c] text-white">
      <div className="mx-auto max-w-6xl px-5 py-3 sm:px-8">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Link
              href="/"
              className="shrink-0 text-xl font-bold tracking-tight text-white"
              aria-label="Reachr home"
            >
              reachr<span className="text-fire-bright">.</span>
            </Link>
            <span className="hidden border-l border-white/15 pl-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400 lg:inline">
              Find your signal
            </span>
          </div>
          <nav
            aria-label="Main navigation"
            className="hidden items-center gap-1 sm:flex"
          >
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={linkClass(item.href)}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <nav
          aria-label="Mobile navigation"
          className="mt-3 grid grid-cols-4 gap-1 sm:hidden"
        >
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className={`${linkClass(item.href)} px-1.5 text-center text-xs`}
              aria-current={isActive(item.href) ? "page" : undefined}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
