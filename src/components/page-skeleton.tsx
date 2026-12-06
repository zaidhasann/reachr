export default function PageSkeleton() {
  return (
    <div
      className="mx-auto max-w-7xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14"
      aria-label="Loading page"
      role="status"
    >
      <div className="animate-pulse">
        <div className="h-3 w-28 rounded bg-slate-200" />
        <div className="mt-4 h-9 max-w-lg rounded bg-slate-200" />
        <div className="mt-3 h-4 max-w-2xl rounded bg-slate-200" />
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
          <div className="h-96 rounded-2xl border border-slate-200 bg-white" />
        </div>
      </div>
      <span className="sr-only">Loading page content…</span>
    </div>
  );
}
