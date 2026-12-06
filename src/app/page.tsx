import Link from "next/link";
import SeedButton from "@/components/seed-button";

const steps = [
  {
    number: "1",
    title: "Profile",
    description: "Add and confirm the experience, projects, and skills that are yours.",
  },
  {
    number: "2",
    title: "Matches",
    description: "Rank startup opportunities against your skills and preferences.",
  },
  {
    number: "3",
    title: "Review",
    description: "Edit fact-based drafts and send tests only to your own inbox.",
  },
  {
    number: "4",
    title: "Track",
    description: "Keep notes, statuses, and follow-ups organized in one place.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-20 pt-10 sm:px-8 sm:pt-16">
      <section className="relative overflow-hidden rounded-3xl border border-orange-100 bg-gradient-to-br from-white via-amber-50/70 to-fuchsia-50/70 px-6 py-10 shadow-sm sm:px-12 sm:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-gradient-to-br from-amber-400 via-orange-500 to-fuchsia-500 opacity-20 blur-3xl"
        />
        <div className="relative max-w-3xl">
          <p className="text-sm font-semibold tracking-wide text-accent">
            Thoughtful startup outreach
          </p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-6xl">
            Find your fit. Reach out with facts.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
            Reachr helps job-seekers organize Indian startup research, find
            relevant teams, and prepare personal outreach grounded in a
            confirmed profile.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              className="rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
              href="/profile"
            >
              Set up your profile
            </Link>
            <SeedButton />
          </div>
          <p className="mt-5 text-xs leading-5 text-slate-500">
            Demo mode: test sends go only to your configured inbox. Reachr
            never sends outreach to startups.
          </p>
        </div>
      </section>

      <section
        aria-label="How Reachr works"
        className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {steps.map((step) => (
          <article
            key={step.number}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-100 via-orange-100 to-fuchsia-100 text-sm font-semibold text-accent">
              {step.number}
            </span>
            <h2 className="mt-4 text-lg font-semibold text-slate-900">
              {step.title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {step.description}
            </p>
          </article>
        ))}
      </section>

      <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6">
        <div>
          <h2 className="font-semibold text-slate-900">
            Keep your outreach grounded
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            Email drafts use only facts you confirm and details listed for each
            startup.
          </p>
        </div>
        <Link
          className="whitespace-nowrap rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-accent hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          href="/matches"
        >
          Explore matches
        </Link>
      </section>
    </div>
  );
}
