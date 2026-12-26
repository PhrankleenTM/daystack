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
    <div className="flex min-h-screen items-center justify-center bg-paper p-4">
      <div className="card w-full max-w-md p-6 sm:p-8">
      <h1 className="text-3xl font-bold text-ink mb-4">{isSignUp ? "Create your account" : "Sign in"}</h1>
      <form className="space-y-4" onSubmit={onSubmit}>
        {isSignUp ? (
          <div>
            <label className="label">Name</label>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
        ) : null}
        <div>
          <label className="label">Email</label>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="label">Password</label>
          <input className="input" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error ? <p className="text-danger" role="alert">{error}</p> : null}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "Please wait…" : isSignUp ? "Get started" : "Sign in"}
        </button>
      </form>
      <p className="mt-4 text-muted">
        {isSignUp ? "Already have an account? " : "New to Daystack? "}
        <Link className="text-primary" to={isSignUp ? "/sign-in" : "/sign-up"}>
          {isSignUp ? "Sign in" : "Sign up"}
        </Link>
      </p>
      </div>
    </div>
  );
}
