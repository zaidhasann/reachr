const steps = [
  {
    number: "01",
    title: "Build your profile",
    description: "Add the details you want to share with potential teams.",
  },
  {
    number: "02",
    title: "Find your matches",
    description: "Keep promising startup opportunities in one focused place.",
  },
  {
    number: "03",
    title: "Track your outreach",
    description: "Stay organized as conversations move forward.",
  },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-6 pb-24 pt-16 sm:px-10 sm:pt-24">
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white px-7 py-12 shadow-sm sm:px-14 sm:py-16">
        <p className="text-sm font-semibold tracking-wide text-accent">
          A calmer way to reach out
        </p>
        <h1 className="mt-5 max-w-2xl text-4xl font-semibold tracking-tight text-slate-900 sm:text-6xl">
          Make your next career move more intentional.
        </h1>
        <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
          Reachr helps you organize startup research and thoughtful outreach,
          all in one place.
        </p>
        <div className="mt-10 inline-flex items-center rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-600">
          Your workspace is ready to set up
        </div>
      </section>

      <section
        aria-label="How Reachr works"
        className="mt-12 grid gap-4 md:grid-cols-3"
      >
        {steps.map((step) => (
          <article
            key={step.number}
            className="rounded-2xl border border-slate-200 bg-white p-6"
          >
            <p className="text-sm font-semibold text-accent">{step.number}</p>
            <h2 className="mt-5 text-lg font-semibold text-slate-900">
              {step.title}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              {step.description}
            </p>
          </article>
        ))}
      </section>
    </div>
  );
}
