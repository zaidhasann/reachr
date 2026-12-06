"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Toast from "@/components/toast";
import { getOrCreateProfileId } from "@/lib/profile-id";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export default function SeedButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [toast, setToast] = useState("");

  async function loadSample(overwrite: boolean) {
    setLoading(true);
    setToast("");
    try {
      const response = await fetch("/api/seed", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          profileId: getOrCreateProfileId(),
          ...(overwrite ? { overwrite: true } : {}),
        }),
      });
      const result: unknown = await response.json();
      if (response.status === 409 && isRecord(result) && result.code === "PROFILE_EXISTS") {
        setConfirmOverwrite(true);
        return;
      }
      if (!response.ok) {
        throw new Error(
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Could not load sample data.",
        );
      }
      setConfirmOverwrite(false);
      router.push("/matches");
      router.refresh();
    } catch (loadError) {
      setToast(
        loadError instanceof Error
          ? loadError.message
          : "Could not load sample data.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        className="rounded-xl border border-white/25 bg-white/5 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:border-pink-300 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 disabled:opacity-60"
        type="button"
        disabled={loading}
        onClick={() => void loadSample(false)}
      >
        {loading ? "Loading sample…" : "Load sample data"}
      </button>
      {confirmOverwrite ? (
        <div
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          role="alert"
        >
          <p>
            This browser already has a saved profile. Replace it with the
            fictional demo profile?
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              className="rounded-lg bg-amber-900 px-3 py-2 font-semibold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              type="button"
              disabled={loading}
              onClick={() => void loadSample(true)}
            >
              Replace profile and load sample
            </button>
            <button
              className="rounded-lg px-3 py-2 font-medium text-amber-950 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              type="button"
              onClick={() => setConfirmOverwrite(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
      {toast ? (
        <div className="fixed bottom-5 right-5 z-50 w-[min(100%-2.5rem,28rem)]">
          <Toast kind="error" message={toast} onDismiss={() => setToast("")} />
        </div>
      ) : null}
    </div>
  );
}
