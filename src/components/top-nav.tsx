import Link from "next/link";

const navItems = [
  { label: "Profile", href: "/profile" },
  { label: "Matches", href: "/matches" },
  { label: "Emails", href: "/emails" },
  { label: "Tracker", href: "/tracker" },
];

export default function TopNav() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 sm:px-10">
        <Link
          href="/"
          className="text-lg font-semibold tracking-tight text-slate-900"
          aria-label="Reachr home"
        >
          reachr<span className="text-accent">.</span>
        </Link>
        <nav
          aria-label="Main navigation"
          className="flex max-w-[calc(100vw-120px)] items-center gap-1 overflow-x-auto"
        >
          {navItems.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-4"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
