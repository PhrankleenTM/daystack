import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { authClient } from "../lib/auth";

export function AuthPage() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isSignUp = pathname === "/sign-up";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ name, email, password })
        : await authClient.signIn.email({ email, password });
      if (result.error) {
        setError(result.error.message ?? "Authentication failed");
        return;
      }
      navigate("/today");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center justify-center">
        <div className="animate-soft-pop grid w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-white shadow-sm lg:grid-cols-2">
          <div className="hidden flex-col justify-between bg-violet/5 p-10 lg:flex">
            <Link to="/" className="inline-flex items-center gap-3">
              <img src="/brand/daystack-mark.svg" alt="" className="h-10 w-10" />
              <span className="text-xl font-bold text-ink">Daystack</span>
            </Link>
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-violet">Build the habit</p>
              <h2 className="mt-3 text-4xl font-bold leading-tight text-ink">
                One day.
                <br />
                One task.
                <br />
                Real progress.
              </h2>
              <p className="mt-4 max-w-sm text-muted">
                Your DevOps roadmap, broken into daily steps you can actually finish.
              </p>
            </div>
            <p className="text-sm text-muted">Stack one day at a time.</p>
          </div>

          <div className="p-6 sm:p-10">
            <Link to="/" className="inline-flex items-center gap-2 lg:hidden">
              <img src="/brand/daystack-mark.svg" alt="" className="h-9 w-9" />
              <span className="text-lg font-bold text-ink">Daystack</span>
            </Link>

            <div className="mt-8 lg:mt-0">
              <p className="text-sm font-semibold uppercase tracking-wide text-violet">
                {isSignUp ? "Get started" : "Welcome back"}
              </p>
              <h1 className="mt-2 text-3xl font-bold text-ink">
                {isSignUp ? "Create your account" : "Sign in to Daystack"}
              </h1>
              <p className="mt-2 text-muted">
                {isSignUp
                  ? "Start your roadmap and make today count."
                  : "Pick up where you left off."}
              </p>
            </div>

            <form className="mt-8 space-y-5" onSubmit={onSubmit}>
              {isSignUp ? (
                <div>
                  <label className="label" htmlFor="name">Name</label>
                  <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" required />
                </div>
              ) : null}
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="label mb-0" htmlFor="password">Password</label>
                  {!isSignUp ? (
                    <Link className="text-sm font-semibold text-violet hover:underline" to="/forgot-password">Forgot password?</Link>
                  ) : null}
                </div>
                <input id="password" className="input mt-2" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" required />
              </div>
              {error ? <p className="text-danger text-sm" role="alert">{error}</p> : null}
              <button className="btn btn-primary w-full justify-center py-3 text-base" type="submit" disabled={busy}>
                {busy ? "Please wait..." : isSignUp ? "Create account" : "Sign in"}
              </button>
            </form>

            <p className="mt-6 text-sm text-muted">
              {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
              <Link className="font-semibold text-violet hover:underline" to={isSignUp ? "/sign-in" : "/sign-up"}>
                {isSignUp ? "Sign in" : "Create one"}
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
