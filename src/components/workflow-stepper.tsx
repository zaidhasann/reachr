"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const STEPS = [
  { number: 1, label: "Profile", href: "/profile", paths: ["/profile"] },
  { number: 2, label: "Matches", href: "/matches", paths: ["/matches", "/startup"] },
  { number: 3, label: "Review", href: "/emails", paths: ["/emails"] },
  { number: 4, label: "Track", href: "/tracker", paths: ["/tracker"] },
];

function activeStep(pathname: string): number {
  const index = STEPS.findIndex(({ paths }) =>
    paths.some((path) => pathname.startsWith(path)),
  );
  return index;
}

export default function WorkflowStepper() {
  const pathname = usePathname();
  const active = activeStep(pathname);

  return (
    <nav
      aria-label="Outreach workflow"
      className="border-b border-white/10 bg-[#15121c]"
    >
      <ol className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3 sm:px-8">
        {STEPS.map((step, index) => {
          const current = index === active;
          const complete = active >= 0 && index < active;
          return (
            <li className="min-w-0 flex-1" key={step.href}>
              <Link
                className={`flex min-w-max items-center gap-2 rounded-xl px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-w-0 ${
                  current
                    ? "bg-white/10 font-semibold text-fire-bright shadow-sm ring-1 ring-white/10"
                    : complete
                      ? "text-amber-200 hover:bg-white/5"
                      : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                }`}
                href={step.href}
                aria-current={current ? "step" : undefined}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    current
                      ? "bg-fire-gradient text-slate-900 shadow-[0_0_18px_rgba(236,72,153,0.3)]"
                      : complete
                        ? "bg-gradient-to-br from-amber-300 via-pink-400 to-violet-400 text-slate-900"
                        : "bg-white/10 text-slate-400"
                  }`}
                >
                  {step.number}
                </span>
                <span>{step.label}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
