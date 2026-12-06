"use client";

export default function Toast({
  kind,
  message,
  onDismiss,
}: {
  kind: "success" | "error";
  message: string;
  onDismiss: () => void;
}) {
  return (
    <div
      className={`flex items-start justify-between gap-4 rounded-xl border px-4 py-3 text-sm shadow-lg ${
        kind === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-900"
          : "border-red-200 bg-red-50 text-red-900"
      }`}
      role={kind === "success" ? "status" : "alert"}
    >
      <p className="leading-6">{message}</p>
      <button
        className="shrink-0 rounded px-1 text-lg leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
      >
        ×
      </button>
    </div>
  );
}
