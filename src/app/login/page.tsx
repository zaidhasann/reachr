import LoginForm from "@/components/login-form";
import { safeNextPath } from "@/lib/safe-next-path";

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string | string[]; error?: string | string[] };
}) {
  return (
    <div className="mx-auto max-w-lg px-5 py-16 sm:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <p className="text-sm font-semibold tracking-wide text-fire">
          Your outreach desk
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Sign in to Reachr
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          We&apos;ll email you a secure sign-in link. Your profile and outreach
          tracker stay private to your account.
        </p>
        <LoginForm
          nextPath={safeNextPath(
            Array.isArray(searchParams.next)
              ? searchParams.next[0]
              : searchParams.next,
          )}
          callbackError={
            ["missing_code", "sign_in_failed"].includes(
              Array.isArray(searchParams.error)
                ? searchParams.error[0] ?? ""
                : searchParams.error ?? "",
            )
              ? "That sign-in link could not be verified. Request a fresh link and try again."
              : ""
          }
        />
      </div>
    </div>
  );
}
