import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Nav } from "../components/Nav";

type Progress = {
  currentStreak: number;
  bestStreak: number;
  phaseProgress: number;
  completedTasks: number;
  totalTasks: number;
  phases: Record<string, number>;
};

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
        <div className="grid gap-4 sm:grid-cols-2">
          <article className="card p-5">
            <p className="text-sm font-semibold text-muted">Current streak</p>
            <p className="text-3xl font-bold text-ink">{progress.currentStreak} days</p>
          </article>
          <article className="card p-5">
            <p className="text-sm font-semibold text-muted">Best streak</p>
            <p className="text-3xl font-bold text-ink">{progress.bestStreak} days</p>
          </article>
          <article className="card p-5 sm:col-span-2">
            <p className="text-sm font-semibold text-muted">Phase progress</p>
            <div className="mt-2 h-2 w-full rounded-full bg-line" role="progressbar" aria-valuenow={progress.phaseProgress} aria-valuemin={0} aria-valuemax={100} aria-label="Phase progress">
              <div className="h-2 rounded-full bg-violet" style={{ width: `${progress.phaseProgress}%` }} />
            </div>
            <p className="mt-1 text-sm text-muted">{progress.phaseProgress}% of the roadmap done</p>
          </article>
          <article className="card p-5 sm:col-span-2">
            <p className="text-sm font-semibold text-muted">Completed</p>
            <p className="text-lg font-semibold text-ink">
              {progress.completedTasks} of {progress.totalTasks} tasks
            </p>
          </article>
        </div>
      ) : (
        <p className="text-muted">No progress data</p>
      )}
      {progress && Object.keys(progress.phases).length > 0 ? (
        <div className="mt-6">
          <h2 className="text-lg font-semibold text-ink mb-2">By phase</h2>
          <ul className="card divide-y divide-line">
            {Object.entries(progress.phases).map(([phase, count]) => (
              <li key={phase} className="flex items-center justify-between p-3">
                <span className="text-ink">{phase}</span>
                <span className="text-muted">{count} done</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <nav className="mt-4">
        <button className="btn btn-primary" onClick={() => navigate("/today")}>
          Back to today
        </button>
      </nav>
      </main>
    </div>
  );
}
