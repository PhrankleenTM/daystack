import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Nav } from "../components/Nav";
import { CalendarBlank, PencilSimple, Plus, Trash, UploadSimple } from "@phosphor-icons/react";

type Roadmap = { id: string; name: string; startDate: string; taskCount: number };
type RoadmapTask = { id: string; sequence: number; week: number; phase: string; title: string; weekGoal: string; resourceUrl: string; resourceStartSeconds: number; archivedAt: string | null };

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: "include", ...init, headers: { ...(init?.body instanceof FormData ? {} : { "content-type": "application/json" }), ...(init?.headers ?? {}) } });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error((data && (data.error?.message || data.error || data.message)) || `Request failed (${res.status})`);
  return data as T;
}

export function RoadmapsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [selected, setSelected] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const roadmaps = useQuery({
    queryKey: ["roadmaps"],
    queryFn: () => api<{ roadmaps: Roadmap[] }>("/api/roadmaps"),
  });

  const tasks = useQuery({
    queryKey: ["roadmap-tasks", selected],
    queryFn: () => api<{ roadmap: Roadmap; tasks: RoadmapTask[] }>(`/api/roadmaps/${selected}/tasks`),
    enabled: !!selected,
  });

  const create = useMutation({
    mutationFn: () => api<{ roadmap: Roadmap }>("/api/roadmaps", { method: "POST", body: JSON.stringify({ name, startDate }) }),
    onSuccess: (d) => { setMsg("Roadmap created."); setName(""); setSelected(d.roadmap.id); qc.invalidateQueries({ queryKey: ["roadmaps"] }); },
    onError: (e: Error) => setMsg(e.message),
  });

  const update = useMutation({
    mutationFn: (payload: { id: string; name: string; startDate: string }) => api(`/api/roadmaps/${payload.id}`, { method: "PATCH", body: JSON.stringify({ name: payload.name, startDate: payload.startDate }) }),
    onSuccess: () => { setMsg("Roadmap updated."); qc.invalidateQueries({ queryKey: ["roadmaps"] }); qc.invalidateQueries({ queryKey: ["roadmap-tasks"] }); },
    onError: (e: Error) => setMsg(e.message),
  });

  const remove = useMutation({
    mutationFn: (id: string) => api(`/api/roadmaps/${id}`, { method: "DELETE" }),
    onSuccess: () => { setMsg("Roadmap deleted."); if (selected) setSelected(null); qc.invalidateQueries({ queryKey: ["roadmaps"] }); },
    onError: (e: Error) => setMsg(e.message),
  });

  const importFile = useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const fd = new FormData();
      fd.append("file", file);
      return api<{ ok: true; created: number; updated: number; archived: number; kept: number; total: number }>(`/api/roadmaps/${id}/import`, { method: "POST", body: fd });
    },
    onSuccess: (d) => { setMsg(`Imported: ${d.created} created, ${d.updated} updated, ${d.archived} archived, ${d.kept} kept.`); qc.invalidateQueries({ queryKey: ["roadmaps"] }); qc.invalidateQueries({ queryKey: ["roadmap-tasks"] }); qc.invalidateQueries({ queryKey: ["today"] }); },
    onError: (e: Error) => setMsg(e.message),
  });

  const selectedRoadmap = roadmaps.data?.roadmaps.find((r) => r.id === selected) ?? null;

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="animate-fade-up mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-violet">Personal</p>
            <h1 className="mt-2 text-3xl font-bold text-ink">Roadmaps</h1>
            <p className="mt-1 text-muted">Create and manage independent roadmaps. Each has its own start date, tasks, and resources.</p>
          </div>
        </div>

        {msg ? <p className="mb-4 text-sm font-semibold text-violet">{msg}</p> : null}

        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="space-y-4">
            <div className="card p-5">
              <h2 className="font-semibold text-ink">New roadmap</h2>
              <div className="mt-4 space-y-3">
                <div>
                  <label className="label" htmlFor="rname">Name</label>
                  <input id="rname" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. DevOps" />
                </div>
                <div>
                  <label className="label" htmlFor="rstart">Start date</label>
                  <input id="rstart" className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <button className="btn btn-primary w-full" disabled={!name.trim() || create.isPending} onClick={() => create.mutate()}>
                  <Plus size={16} aria-hidden="true" /> Create roadmap
                </button>
              </div>
            </div>

            <div className="card p-4">
              <h2 className="font-semibold text-ink">Your roadmaps</h2>
              <div className="mt-3 space-y-2">
                {roadmaps.data?.roadmaps.map((r) => (
                  <button key={r.id} onClick={() => setSelected(r.id)} className={`w-full rounded-xl border p-3 text-left transition ${selected === r.id ? "border-violet bg-violet/5" : "border-line bg-white hover:bg-paper"}`}>
                    <p className="font-semibold text-ink">{r.name}</p>
                    <p className="mt-1 text-xs text-muted">{r.taskCount} tasks · starts {r.startDate}</p>
                  </button>
                ))}
                {roadmaps.data && roadmaps.data.roadmaps.length === 0 ? <p className="text-sm text-muted">No roadmaps yet.</p> : null}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {!selectedRoadmap ? (
              <div className="card p-8 text-muted">Select a roadmap to manage it.</div>
            ) : (
              <>
                <div className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-semibold text-ink">{selectedRoadmap.name}</h2>
                      <p className="mt-1 text-sm text-muted">Independent roadmap. Changing start date reschedules its pending tasks.</p>
                    </div>
                    <button className="btn btn-ghost text-danger" onClick={() => { if (confirm(`Delete "${selectedRoadmap.name}"? This removes its tasks and progress.`)) remove.mutate(selectedRoadmap.id); }}>
                      <Trash size={16} aria-hidden="true" /> Delete
                    </button>
                  </div>
                  <RoadmapEditor key={selectedRoadmap.id} roadmap={selectedRoadmap} onSave={(payload) => update.mutate(payload)} saving={update.isPending} />
                  <div className="mt-5 border-t border-line pt-5">
                    <h3 className="font-semibold text-ink">Import tasks</h3>
                    <p className="mt-1 text-sm text-muted">Upload JSON/CSV/XLSX into this roadmap. Completed tasks stay done when sequences stay the same.</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <label className="btn btn-secondary cursor-pointer">
                        <UploadSimple size={16} aria-hidden="true" /> {importFile.isPending ? "Importing..." : "Upload file"}
                        <input type="file" className="hidden" accept=".json,.csv,.xlsx,.xls" onChange={(e) => { const f = e.target.files?.[0]; if (f) importFile.mutate({ id: selectedRoadmap.id, file: f }); e.currentTarget.value = ""; }} />
                      </label>
                      <a className="btn btn-ghost" href="/api/roadmaps/template?format=csv">CSV template</a>
                      <a className="btn btn-ghost" href="/api/roadmaps/template?format=xlsx">XLSX template</a>
                      <a className="btn btn-ghost" href="/api/roadmaps/template?format=json">JSON template</a>
                    </div>
                  </div>
                </div>

                <div className="card overflow-x-auto p-0">
                  <div className="border-b border-line px-5 py-4">
                    <h3 className="font-semibold text-ink">Tasks</h3>
                    <p className="text-sm text-muted">{tasks.data?.tasks.length ?? 0} tasks in this roadmap.</p>
                  </div>
                  <table className="w-full min-w-[720px] text-sm">
                    <thead className="bg-paper text-left">
                      <tr className="border-b border-line">
                        <th className="px-4 py-3 font-semibold text-muted">#</th>
                        <th className="px-4 py-3 font-semibold text-muted">Title</th>
                        <th className="px-4 py-3 font-semibold text-muted">Phase</th>
                        <th className="px-4 py-3 font-semibold text-muted">Week</th>
                        <th className="px-4 py-3 font-semibold text-muted">Resource</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(tasks.data?.tasks ?? []).map((t) => (
                        <tr key={t.id} className="border-b border-line hover:bg-paper/60">
                          <td className="px-4 py-3 text-muted">{t.sequence}</td>
                          <td className="px-4 py-3 font-medium text-ink">{t.title}</td>
                          <td className="px-4 py-3 text-muted">{t.phase}</td>
                          <td className="px-4 py-3 text-muted">{t.week}</td>
                          <td className="px-4 py-3 text-muted">{t.resourceStartSeconds ? `starts ${t.resourceStartSeconds}s` : (t.resourceUrl ? "link" : "—")}</td>
                        </tr>
                      ))}
                      {tasks.data && tasks.data.tasks.length === 0 ? (
                        <tr><td className="px-4 py-8 text-muted" colSpan={5}>No tasks yet. Import a file to add tasks.</td></tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function RoadmapEditor({ roadmap, onSave, saving }: { roadmap: Roadmap; onSave: (p: { id: string; name: string; startDate: string }) => void; saving: boolean }) {
  const [name, setName] = useState(roadmap.name);
  const [startDate, setStartDate] = useState(roadmap.startDate);
  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_180px_auto] sm:items-end">
      <div>
        <label className="label" htmlFor={`name-${roadmap.id}`}>Roadmap name</label>
        <input id={`name-${roadmap.id}`} className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor={`start-${roadmap.id}`}>Start date</label>
        <div className="relative">
          <CalendarBlank size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input id={`start-${roadmap.id}`} className="input pl-9" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </div>
      </div>
      <button className="btn btn-secondary" disabled={saving || !name.trim()} onClick={() => onSave({ id: roadmap.id, name: name.trim(), startDate })}>
        <PencilSimple size={16} aria-hidden="true" /> Save
      </button>
    </div>
  );
}
