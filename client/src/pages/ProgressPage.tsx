import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Nav } from "../components/Nav";

type PhaseStat = { done: number; total: number };
type Progress = {
  currentStreak: number;
  bestStreak: number;
  phaseProgress: number;
  completedTasks: number;
  totalTasks: number;
  phases: Record<string, PhaseStat>;
  last7: Array<{ date: string; count: number }>;
};

function ProgressRing({ percent }: { percent: number }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28" role="img" aria-label={`Phase progress ${percent} percent`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--line)" strokeWidth="12" />
      <circle
        cx="60"
        cy="60"
        r={r}
        fill="none"
        stroke="var(--violet)"
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - percent / 100)}
        transform="rotate(-90 60 60)"
      />
      <text x="60" y="58" textAnchor="middle" dominantBaseline="middle" fontSize="20" fontWeight="700" fill="var(--ink)">
        {percent}%
      </text>
      <text x="60" y="76" textAnchor="middle" dominantBaseline="middle" fontSize="10" fill="var(--muted)">
        done
      </text>
    </svg>
  );
}

export function ProgressPage() {
  const navigate = useNavigate();
  const { data: progress, isPending } = useQuery({
    queryKey: ["progress"],
    queryFn: async (): Promise<Progress> => {
      const res = await fetch("/api/progress", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch progress");
      return res.json();
    },
  });

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-3xl font-bold text-ink mb-4">Progress</h1>
      <p className="text-muted mb-4">Your study progress and streaks</p>
      {isPending ? (
        <p>Loading progress…</p>
      ) : progress ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <article className="card p-5">
              <p className="text-sm font-semibold text-muted">Current streak</p>
              <p className="text-3xl font-bold text-ink">{progress.currentStreak} days</p>
            </article>
            <article className="card p-5">
              <p className="text-sm font-semibold text-muted">Best streak</p>
              <p className="text-3xl font-bold text-ink">{progress.bestStreak} days</p>
            </article>
            <article className="card p-5">
              <p className="text-sm font-semibold text-muted">Phase progress</p>
              <div className="mt-2 h-2 w-full rounded-full bg-line" role="progressbar" aria-valuenow={progress.phaseProgress} aria-valuemin={0} aria-valuemax={100} aria-label="Phase progress">
                <div className="h-2 rounded-full bg-violet" style={{ width: `${progress.phaseProgress}%` }} />
              </div>
              <p className="mt-1 text-sm text-muted">{progress.phaseProgress}% of the roadmap done</p>
            </article>
            <article className="card p-5">
              <p className="text-sm font-semibold text-muted">Completed</p>
              <p className="text-lg font-semibold text-ink">
                {progress.completedTasks} of {progress.totalTasks} tasks
              </p>
            </article>
          </div>

          <div className="mt-6 grid gap-4 lg:grid-cols-3">
            <article className="card p-5">
              <h2 className="text-lg font-semibold text-ink mb-4">Phase progress</h2>
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <ProgressRing percent={progress.phaseProgress} />
                <ul className="flex-1 space-y-2">
                  {Object.entries(progress.phases).map(([phase, s]) => (
                    <li key={phase} className="flex items-center justify-between gap-2">
                      <span className="text-ink">{phase}</span>
                      <span className="text-sm text-muted">
                        {s.done}/{s.total} done
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
            <article className="card p-5 lg:col-span-2">
              <h2 className="text-lg font-semibold text-ink mb-4">Completed per phase</h2>
              <ul className="card divide-y divide-line">
                {Object.entries(progress.phases).map(([phase, s]) => (
                  <li key={phase} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-ink">{phase}</span>
                      <span className="text-sm text-muted">
                        {s.done}/{s.total}
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full rounded-full bg-line" role="progressbar" aria-valuenow={s.done} aria-valuemin={0} aria-valuemax={s.total} aria-label={`${phase} completion`}>
                      <div className="h-2 rounded-full bg-violet" style={{ width: s.total ? `${(s.done / s.total) * 100}%` : "0%" }} />
                    </div>
                  </li>
                ))}
              </ul>
            </article>
            <article className="card p-5 lg:col-span-2">
              <h2 className="text-lg font-semibold text-ink mb-4">Last 7 days</h2>
              <div className="flex items-end gap-3">
                {(() => {
                  const max = Math.max(1, ...progress.last7.map((d) => d.count));
                  return progress.last7.map((d) => (
                    <div key={d.date} className="flex flex-1 flex-col items-center gap-1 text-xs">
                      <span className="text-muted">{d.count}</span>
                      <div className="flex h-24 w-full items-end justify-center">
                        <div className="w-3 rounded-t-sm bg-violet" style={{ height: d.count > 0 ? `${Math.max(8, (d.count / max) * 100)}%` : "0%" }} />
                      </div>
                      <span className="text-muted">{d.date.slice(5)}</span>
                    </div>
                  ));
                })()}
              </div>
            </article>
          </div>
        </>
      ) : (
        <p className="text-muted">No progress data</p>
      )}
      <nav className="mt-4">
        <button className="btn btn-primary" onClick={() => navigate("/today")}>
          Back to today
        </button>
      </nav>
      </main>
    </div>
  );
}
