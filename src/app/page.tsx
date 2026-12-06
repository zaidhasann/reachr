import Link from "next/link";
import SeedButton from "@/components/seed-button";

const steps = [
  {
    number: "01",
    label: "Find your signal",
    title: "Start with what is true",
    description:
      "Turn your CV into editable facts. Nothing goes into a draft until you confirm it.",
    numberStyle: "bg-amber-200 text-amber-950",
    edgeStyle: "border-t-amber-400",
  },
  {
    number: "02",
    label: "Follow the fit",
    title: "See where you connect",
    description:
      "Rank Indian startups against your skills, preferred sectors, and cities.",
    numberStyle: "bg-orange-200 text-orange-950",
    edgeStyle: "border-t-orange-500",
  },
  {
    number: "03",
    label: "Make the intro",
    title: "Write with receipts",
    description:
      "Review the facts used in each editable draft before it leaves your screen.",
    numberStyle: "bg-pink-200 text-pink-950",
    edgeStyle: "border-t-pink-500",
  },
  {
    number: "04",
    label: "Keep the spark",
    title: "Stay on the thread",
    description:
      "Track statuses, notes, and follow-ups without losing the context.",
    numberStyle: "bg-violet-200 text-violet-950",
    edgeStyle: "border-t-violet-500",
  },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-20 pt-8 sm:px-8 sm:pt-12">
      <section className="relative isolate grid overflow-hidden rounded-[2rem] bg-[#15121c] text-white shadow-2xl shadow-violet-950/15 md:grid-cols-[1.05fr_0.95fr]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-32 -top-40 h-96 w-96 rounded-full bg-fire-gradient opacity-20 blur-[100px]"
        />
        <div className="relative z-10 px-6 py-10 sm:px-10 sm:py-14 lg:px-14">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-100">
            <span className="h-2 w-2 rounded-full bg-fire-gradient" />
            A fact-first outreach desk
          </p>
          <h1 className="mt-7 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-6xl">
            Your next move
            <span className="mt-1 block text-fire-bright">
              starts with a spark.
            </span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
            Find Indian startups where your experience fits. Shape a thoughtful
            introduction from facts you have checked yourself.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              className="rounded-xl bg-fire-gradient px-5 py-3 text-sm font-bold text-slate-900 shadow-lg shadow-pink-950/20 transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#15121c]"
              href="/profile"
            >
              Build your profile
              <svg
                aria-hidden="true"
                className="ml-1 inline h-4 w-4"
                viewBox="0 0 16 16"
                fill="none"
              >
                <path
                  d="M4.5 11.5 11.5 4.5M5 4.5h6.5V11"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                />
              </svg>
            </Link>
            <SeedButton />
          </div>
          <p className="mt-6 flex items-center gap-2 text-xs leading-5 text-slate-400">
            <span className="h-px w-6 bg-gradient-to-r from-amber-300 via-pink-400 to-violet-400" />
            Tests go to your inbox only. No startup emails are sent.
          </p>
        </div>

        <div
          aria-hidden="true"
          className="relative hidden min-h-[28rem] items-center justify-center overflow-hidden md:flex"
        >
          <div className="absolute inset-8 rounded-full border border-dashed border-white/10 motion-safe:animate-[spin_70s_linear_infinite] motion-reduce:animate-none" />
          <div className="absolute inset-16 rounded-full border border-white/10" />
          <div className="absolute inset-[22%] rounded-full bg-fire-gradient opacity-50 blur-[70px]" />
          <svg
            className="relative h-[21rem] w-[18rem] drop-shadow-[0_24px_50px_rgba(217,70,239,0.28)]"
            viewBox="0 0 220 260"
            fill="none"
          >
            <defs>
              <linearGradient
                id="reachr-flame-outer"
                x1="42"
                y1="26"
                x2="184"
                y2="244"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#ffdf2b" />
                <stop offset=".32" stopColor="#ff9026" />
                <stop offset=".68" stopColor="#f3418c" />
                <stop offset="1" stopColor="#a46bf5" />
              </linearGradient>
              <linearGradient
                id="reachr-flame-inner"
                x1="84"
                y1="102"
                x2="145"
                y2="224"
                gradientUnits="userSpaceOnUse"
              >
                <stop stopColor="#fff4b8" />
                <stop offset=".48" stopColor="#ff73a9" />
                <stop offset="1" stopColor="#7f35c9" />
              </linearGradient>
            </defs>
            <path
              d="M115 12c-8 29-29 41-24 68-14-10-19-24-15-40C52 64 43 91 49 119c-13 18-19 42-7 65 10 39 40 65 75 64 37-1 67-28 73-64 8-27-1-51-20-72 1-20-10-42-27-57 2 20-7 34-21 45 4-27-1-58-7-88Zm-2 86c8 21 6 36 0 50-8-7-11-18-9-29-16 17-28 35-26 56 1 27 17 42 39 42 24 0 40-17 39-41-1-17-12-31-26-42 2 15-3 23-11 29 4-23 0-44-6-65Z"
              fill="url(#reachr-flame-outer)"
              stroke="rgba(255,255,255,0.72)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M113 111c3 17 2 28-2 39-7-5-9-12-8-19-11 12-18 25-16 39 1 17 11 28 27 28 17 0 28-12 27-29-1-11-8-21-17-28 1 10-2 15-7 19 2-17 0-32-4-49Z"
              fill="url(#reachr-flame-inner)"
            />
          </svg>
          <span className="absolute left-[8%] top-[24%] rounded-full border border-white/10 bg-[#211b2a]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-200">
            01 / Signal
          </span>
          <span className="absolute right-[5%] top-[38%] rounded-full border border-white/10 bg-[#211b2a]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-pink-200">
            02 / Fit
          </span>
          <span className="absolute bottom-[18%] left-[20%] rounded-full border border-white/10 bg-[#211b2a]/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-200">
            03 / Reach
          </span>
        </div>
      </section>

      <section aria-label="The Reachr workflow" className="mt-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-pink-700">
              The field guide
            </p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
              From signal to follow-through.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-slate-600">
            A considered route into a conversation—not another spray-and-pray
            mailer.
          </p>
        </div>
        <div className="relative grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div
            aria-hidden="true"
            className="absolute left-8 right-8 top-0 hidden h-1 rounded-full bg-fire-gradient opacity-60 lg:block"
          />
          {steps.map((step) => (
            <article
              className={`relative rounded-2xl border border-slate-200 border-t-4 ${step.edgeStyle} bg-white/85 p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg`}
              key={step.number}
            >
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl text-xs font-extrabold ${step.numberStyle}`}
                >
                  {step.number}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
                  {step.label}
                </span>
              </div>
              <h3 className="mt-5 text-base font-semibold text-slate-900">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                {step.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-200/80 bg-gradient-to-r from-amber-50 via-rose-50 to-violet-50 p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-fire-gradient" />
          <div>
            <h2 className="font-semibold text-slate-900">
              One rule: every claim has a source.
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              Drafts use confirmed profile details and facts listed by the
              startup. Test sends are only for your own inbox.
            </p>
          </div>
        </div>
        <Link
          className="whitespace-nowrap rounded-xl border border-slate-300 bg-white/80 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-pink-500 hover:text-fire focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          href="/matches"
        >
          Open the match desk
          <svg
            aria-hidden="true"
            className="ml-1 inline h-4 w-4"
            viewBox="0 0 16 16"
            fill="none"
          >
            <path
              d="M4.5 11.5 11.5 4.5M5 4.5h6.5V11"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.5"
            />
          </svg>
        </Link>
      </section>
    </div>
  );
}
