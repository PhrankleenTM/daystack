import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { authClient } from "../lib/auth";

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") ?? "";
  const urlError = params.get("error");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!token) {
      setError("Reset link is missing or invalid.");
      return;
    }
    setBusy(true);
    try {
      const result = await authClient.resetPassword({ newPassword: password, token });
      if (result.error) {
        setError(result.error.message ?? "Could not reset password");
        return;
      }
      navigate("/sign-in");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-md items-center justify-center">
        <div className="card animate-soft-pop w-full p-6 sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-violet">Password reset</p>
          <h1 className="mt-2 text-3xl font-bold text-ink">Set a new password</h1>
          <p className="mt-2 text-muted">Choose a new password for your account.</p>

          {urlError ? (
            <div className="mt-6 rounded-xl border border-line bg-paper p-4">
              <p className="font-semibold text-ink">This reset link is invalid or expired.</p>
              <p className="mt-1 text-sm text-muted">Please request a new one.</p>
              <Link className="btn btn-secondary mt-4" to="/forgot-password">Request new link</Link>
            </div>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={onSubmit}>
              <div>
                <label className="label" htmlFor="password">New password</label>
                <input id="password" className="input" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" required />
              </div>
              {error ? <p className="text-danger text-sm" role="alert">{error}</p> : null}
              <button className="btn btn-primary w-full justify-center" type="submit" disabled={busy}>
                {busy ? "Please wait..." : "Reset password"}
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
