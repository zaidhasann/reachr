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
      className="border-b border-slate-200 bg-slate-50"
    >
      <ol className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-5 py-3 sm:px-10">
        {STEPS.map((step, index) => {
          const current = index === active;
          const complete = active >= 0 && index < active;
          return (
            <li className="min-w-0 flex-1" key={step.href}>
              <Link
                className={`flex min-w-max items-center gap-2 rounded-xl px-3 py-2 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:min-w-0 ${
                  current
                    ? "bg-white font-semibold text-accent shadow-sm"
                    : complete
                      ? "text-slate-700 hover:bg-white"
                      : "text-slate-500 hover:bg-white hover:text-slate-700"
                }`}
                href={step.href}
                aria-current={current ? "step" : undefined}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                    current
                      ? "bg-accent text-white"
                      : complete
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-200 text-slate-600"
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
