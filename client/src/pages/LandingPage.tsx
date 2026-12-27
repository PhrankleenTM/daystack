import { Link } from "react-router";
import { TAGLINE } from "@daystack/shared";

const features = [
  {
    title: "One task a day",
    body: "Open Daystack and see exactly what to study today on a 315-task DevOps roadmap.",
  },
  {
    title: "Nothing gets lost",
    body: "Unfinished tasks move to today on their own, labelled with how late they are.",
  },
  {
    title: "One gentle reminder",
    body: "Get a single email a day at the hour you choose. Tick a task off and keep going.",
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-5">
        <img src="/brand/daystack-logo.svg" alt="Daystack" className="h-9 w-auto" />
        <nav className="flex items-center gap-2">
          <Link to="/sign-in" className="btn btn-ghost">
            Sign in
          </Link>
          <Link to="/sign-up" className="btn btn-primary">
            Get started
          </Link>
        </nav>
      </header>

      <main className="animate-fade-up mx-auto max-w-5xl px-4 pb-16 pt-8">
        <section className="max-w-2xl">
          <p className="mb-3 text-sm font-semibold text-violet">Beginner to DevOps 2027</p>
          <h1 className="text-4xl font-bold text-ink sm:text-5xl">{TAGLINE}</h1>
          <p className="mt-4 text-lg text-muted">
            Daystack turns a long study roadmap into one clear task for today. Tick it off, or let it
            wait for you tomorrow.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/sign-up" className="btn btn-primary">
              Start your roadmap
            </Link>
            <Link to="/sign-in" className="btn btn-secondary">
              I already have an account
            </Link>
          </div>
        </section>

        <section aria-label="Features" className="mt-14 grid gap-4 sm:grid-cols-3">
          {features.map((feature) => (
            <article key={feature.title} className="card p-5">
              <h2 className="text-lg font-semibold text-ink">{feature.title}</h2>
              <p className="mt-2 text-muted">{feature.body}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  );
}
