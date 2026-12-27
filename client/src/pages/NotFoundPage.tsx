import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <main className="animate-fade-up mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-bold text-ink">Page not found</h1>
      <p className="mt-3 text-muted">That page does not exist or has moved.</p>
      <Link to="/" className="btn btn-primary mt-6">
        Back to home
      </Link>
    </main>
  );
}
