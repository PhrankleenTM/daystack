import { useState } from "react";
import { Link } from "react-router";
import { authClient } from "../lib/auth";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (result.error) {
        setError(result.error.message ?? "Could not send reset link");
        return;
      }
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset link");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-md items-center justify-center">
        <div className="card animate-soft-pop w-full p-6 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-violet">Password reset</p>
          <h1 className="mt-2 text-3xl font-bold text-ink">Forgot your password?</h1>
          <p className="mt-2 text-muted">Enter your email and we&apos;ll send you a reset link.</p>

          {sent ? (
            <div className="mt-6 rounded-xl border border-line bg-paper p-4">
              <p className="font-semibold text-ink">Check your email</p>
              <p className="mt-1 text-sm text-muted">If an account exists for {email}, a reset link was sent.</p>
            </div>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={onSubmit}>
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
              {error ? <p className="text-danger text-sm" role="alert">{error}</p> : null}
              <button className="btn btn-primary w-full justify-center" type="submit" disabled={busy}>
                {busy ? "Please wait..." : "Send reset link"}
              </button>
            </form>
          )}

          <p className="mt-6 text-sm text-muted">
            <Link className="font-semibold text-violet hover:underline" to="/sign-in">Back to sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
