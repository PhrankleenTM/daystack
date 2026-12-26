import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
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
              <ResponsiveContainer width="100%" height={240}>
                <BarChart
                  data={Object.entries(progress.phases).map(([phase, s]) => ({ phase, done: s.done }))}
                  margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="phase" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="done" name="done" fill="var(--violet)" />
                </BarChart>
              </ResponsiveContainer>
            </article>
            <article className="card p-5 lg:col-span-2">
              <h2 className="text-lg font-semibold text-ink mb-4">Last 7 days</h2>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={progress.last7} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="tasks" fill="var(--violet)" />
                </BarChart>
              </ResponsiveContainer>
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
