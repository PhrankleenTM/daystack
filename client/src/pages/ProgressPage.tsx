import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Nav } from "../components/Nav";

type PhaseStat = { done: number; total: number };
type RoadmapProgress = { id: string; name: string; done: number; total: number; phases: Record<string, PhaseStat> };
type Progress = {
  currentStreak: number;
  bestStreak: number;
  phaseProgress: number;
  completedTasks: number;
  totalTasks: number;
  phases: Record<string, PhaseStat>;
  last7: Array<{ date: string; count: number }>;
  roadmaps?: RoadmapProgress[];
};

const PIE_COLORS = ["#3f9f6f", "#e8e4dc"];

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

  const pieData = progress
    ? [
        { name: "Completed", value: progress.completedTasks },
        { name: "Remaining", value: Math.max(0, progress.totalTasks - progress.completedTasks) },
      ]
    : [];

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="animate-fade-up mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold text-ink mb-2">Progress</h1>
      <p className="text-muted mb-6">Your study progress and streaks</p>
      {isPending ? (
        <p>Loading progress...</p>
      ) : progress ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article className="card p-5">
              <p className="text-sm font-semibold text-muted">Current streak</p>
              <p className="mt-2 text-3xl font-bold text-ink">{progress.currentStreak} days</p>
            </article>
            <article className="card p-5">
              <p className="text-sm font-semibold text-muted">Best streak</p>
              <p className="mt-2 text-3xl font-bold text-ink">{progress.bestStreak} days</p>
            </article>
            <article className="card p-5">
              <p className="text-sm font-semibold text-muted">Phase progress</p>
              <div className="mt-3 h-2 w-full rounded-full bg-line" role="progressbar" aria-valuenow={progress.phaseProgress} aria-valuemin={0} aria-valuemax={100} aria-label="Phase progress">
                <div className="h-2 rounded-full bg-violet" style={{ width: `${progress.phaseProgress}%` }} />
              </div>
              <p className="mt-2 text-sm text-muted">{progress.phaseProgress}% of the roadmap</p>
            </article>
            <article className="card p-5">
              <p className="text-sm font-semibold text-muted">Completed</p>
              <p className="mt-2 text-3xl font-bold text-ink">{progress.completedTasks}</p>
              <p className="text-sm text-muted">of {progress.totalTasks} tasks</p>
            </article>
          </div>

          {progress.roadmaps && progress.roadmaps.length > 0 ? (
            <div className="mb-6">
              <h2 className="text-lg font-semibold text-ink mb-1">By roadmap</h2>
              <p className="text-sm text-muted mb-4">Each roadmap tracked independently.</p>
              <div className="grid gap-4 md:grid-cols-2">
                {progress.roadmaps.map((r) => {
                  const pct = r.total ? Math.round((r.done / r.total) * 100) : 0;
                  const phases = Object.entries(r.phases);
                  return (
                    <article key={r.id} className="card p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-semibold text-ink">{r.name}</h3>
                          <p className="mt-1 text-sm text-muted">{r.done} of {r.total} tasks done</p>
                        </div>
                        <p className="text-2xl font-bold text-violet">{pct}%</p>
                      </div>
                      <div className="mt-4 h-2 rounded-full bg-line overflow-hidden">
                        <div className="h-full rounded-full bg-violet" style={{ width: `${pct}%` }} />
                      </div>
                      {phases.length > 0 ? (
                        <div className="mt-4 space-y-2">
                          {phases.map(([name, s]) => {
                            const pp = s.total ? Math.round((s.done / s.total) * 100) : 0;
                            return (
                              <div key={name} className="flex items-center gap-3 text-xs">
                                <span className="w-28 truncate text-muted" title={name}>{name}</span>
                                <div className="h-1.5 flex-1 rounded-full bg-line overflow-hidden">
                                  <div className="h-full rounded-full bg-done" style={{ width: `${pp}%` }} />
                                </div>
                                <span className="w-10 text-right text-muted">{s.done}/{s.total}</span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="mt-4 text-sm text-muted">No tasks yet.</p>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-2">
            <article className="card p-6">
              <h2 className="text-lg font-semibold text-ink mb-1">Overall progress</h2>
              <p className="text-sm text-muted mb-4">Completed vs remaining tasks</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={70} outerRadius={110} paddingAngle={2}>
                      {pieData.map((entry, index) => (
                        <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-4 flex flex-wrap justify-center gap-4 text-sm">
                <span className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: PIE_COLORS[0] }} />Completed ({progress.completedTasks})</span>
                <span className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded-full" style={{ backgroundColor: PIE_COLORS[1] }} />Remaining ({Math.max(0, progress.totalTasks - progress.completedTasks)})</span>
              </div>
            </article>

            <article className="card p-6">
              <h2 className="text-lg font-semibold text-ink mb-1">Completed per phase</h2>
              <p className="text-sm text-muted mb-4">How many tasks you finished in each phase</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={Object.entries(progress.phases).map(([phase, s]) => ({ phase, done: s.done, total: s.total }))}
                    margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="phase" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="done" name="Done" fill="var(--violet)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </article>
          </div>

          <article className="card p-6">
            <h2 className="text-lg font-semibold text-ink mb-1">Last 7 days</h2>
            <p className="text-sm text-muted mb-4">Tasks completed each day</p>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={progress.last7} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Tasks done" fill="var(--violet)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </article>
        </div>
      ) : (
        <p className="text-muted">No progress data</p>
      )}
      <nav className="mt-6">
        <button className="btn btn-primary" onClick={() => navigate("/today")}>
          Back to today
        </button>
      </nav>
      </main>
    </div>
  );
}

