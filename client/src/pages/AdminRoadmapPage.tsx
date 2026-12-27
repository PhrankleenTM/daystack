import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Nav } from "../components/Nav";
import { Pencil, Trash } from "@phosphor-icons/react";

type AdminTask = {
  id: string;
  sequence: number;
  week: number;
  phase: string;
  title: string;
  weekGoal: string;
  resourceUrl: string | null;
};

export function AdminRoadmapPage() {
  const queryClient = useQueryClient();
  const [week, setWeek] = useState(0);
  const [phase, setPhase] = useState("");
  const [title, setTitle] = useState("");
  const [weekGoal, setWeekGoal] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<string>("");

  // Fetch tasks
  const { data: { tasks = [] } = {}, isPending } = useQuery({
    queryKey: ["admin-tasks", search],
    queryFn: async (): Promise<{ tasks: AdminTask[] }> => {
      const res = await fetch(`/api/admin/tasks?searchValue=${search}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch tasks");
      return res.json();
    },
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/tasks", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ week, phase, title, weekGoal, resourceUrl }),
      });
      if (!res.ok) throw new Error("Failed to create task");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tasks"] });
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editingId) throw new Error("No task being edited");
      const res = await fetch(`/api/admin/tasks/${editingId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ week, phase, title, weekGoal, resourceUrl }),
      });
      if (!res.ok) throw new Error("Failed to update task");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tasks"] });
      setEditingId(null);
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/admin/tasks/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete task");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tasks"] });
    },
  });

  // Reorder mutation
  const reorderMutation = useMutation({
    mutationFn: async (orders: Array<{ id: string; sequence: number }>) => {
      const res = await fetch("/api/admin/tasks/order", {
        method: "PUT",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(orders),
      });
      if (!res.ok) throw new Error("Failed to reorder tasks");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-tasks"] });
    },
  });

  const importMutation = useMutation({
    mutationFn: async (file: File) => {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/admin/roadmap/import", {
        method: "POST",
        credentials: "include",
        body: form,
      });
      const text = await res.text();
      let body: { error?: string; errors?: Array<{ rowNumber: number; message: string }>; created?: number; updated?: number; archived?: number; kept?: number; total?: number } | null = null;
      try { body = JSON.parse(text); } catch { /* non-JSON response */ }
      if (!res.ok) {
        const detail = Array.isArray(body?.errors)
          ? `: ${body.errors.slice(0, 3).map((e) => `row ${e.rowNumber} (${e.message})`).join("; ")}`
          : "";
        throw new Error((body?.error ?? `Import failed (${res.status})`) + detail);
      }
      return body as { created: number; updated: number; archived: number; kept: number; total: number };
    },
    onSuccess: (data) => {
      setImportResult(`Imported ${data.total} rows: ${data.created} created, ${data.updated} updated, ${data.archived} archived, ${data.kept} kept.`);
      queryClient.invalidateQueries({ queryKey: ["admin-tasks"] });
    },
    onError: (err: Error) => {
      setImportResult(err.message);
    },
  });

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="animate-fade-up mx-auto max-w-5xl px-4 py-6">
      <h1 className="text-3xl font-bold text-ink mb-4">
        Admin Roadmap
      </h1>
      <p className="text-muted mb-4">Manage the 315-task DevOps roadmap</p>

      <div className="mb-6 card p-5">
        <h2 className="text-lg font-semibold text-ink mb-3">Import roadmap</h2>
        <p className="text-muted mb-3">
          Upload a .json, .csv, or .xlsx file. Rows are matched by <code>sequence</code> (updated if it exists, created if not).
        </p>
        <div className="flex flex-wrap gap-2 mb-3">
          <a className="btn btn-secondary" href="/api/admin/roadmap/template?format=json">Download JSON template</a>
          <a className="btn btn-secondary" href="/api/admin/roadmap/template?format=csv">Download CSV template</a>
          <a className="btn btn-secondary" href="/api/admin/roadmap/template?format=xlsx">Download XLSX template</a>
        </div>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!importFile) {
              setImportResult("Choose a file first.");
              return;
            }
            setImportResult("");
            try {
              await importMutation.mutateAsync(importFile);
            } catch {
              // message is set by onError
            }
          }}
        >
          <div>
            <label className="label" htmlFor="roadmap-file">Roadmap file</label>
            <input
              id="roadmap-file"
              className="input"
              type="file"
              accept=".json,.csv,.xlsx,.xls"
              onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={importMutation.isPending}>
            {importMutation.isPending ? "Importing…" : "Import"}
          </button>
        </form>
        {importResult ? <p className="mt-3 text-sm text-muted">{importResult}</p> : null}
      </div>

      <div className="mb-6 card p-5">
        <h2 className="text-lg font-semibold text-ink mb-3">Add New Task</h2>
        <form className="space-y-4" onSubmit={async (e) => {
          e.preventDefault();
          await createMutation.mutateAsync();
        }}>
          <div>
            <label className="label">Week</label>
            <input
              className="input"
              type="number"
              value={week}
              onChange={(e) => setWeek(Number(e.target.value))}
              min="0"
              max="52"
            />
          </div>
          <div>
            <label className="label">Phase</label>
            <input
              className="input"
              value={phase}
              onChange={(e) => setPhase(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Title</label>
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Week Goal</label>
            <input
              className="input"
              value={weekGoal}
              onChange={(e) => setWeekGoal(e.target.value)}
            />
          </div>
          <div>
            <label className="label">Resource URL</label>
            <input
              className="input"
              value={resourceUrl}
              onChange={(e) => setResourceUrl(e.target.value)}
              placeholder="https://example.com"
            />
          </div>
          <button type="submit" className="btn btn-primary">
            {editingId ? "Update" : "Add"} Task
          </button>
        </form>
      </div>

      <div className="mb-6 card p-5">
        <h2 className="text-lg font-semibold text-ink mb-3">Search Tasks</h2>
        <div className="flex flex-wrap gap-3">
          <input
            className="input max-w-md"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="btn btn-secondary" onClick={() => queryClient.invalidateQueries({ queryKey: ["admin-tasks"] })}>
            Refresh
          </button>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="bg-paper text-left">
            <tr className="border-b border-line">
              <th className="px-4 py-3 font-semibold text-muted">Week</th>
              <th className="px-4 py-3 font-semibold text-muted">Phase</th>
              <th className="px-4 py-3 font-semibold text-muted">Title</th>
              <th className="px-4 py-3 font-semibold text-muted">Week Goal</th>
              <th className="px-4 py-3 font-semibold text-muted">Resource</th>
              <th className="px-4 py-3 font-semibold text-muted">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id} className="border-b border-line align-top hover:bg-paper/60">
                <td className="px-4 py-3 text-ink whitespace-nowrap">{task.week}</td>
                <td className="px-4 py-3 text-ink whitespace-nowrap">{task.phase}</td>
                <td className="px-4 py-3 text-ink">{task.title}</td>
                <td className="px-4 py-3 text-muted">{task.weekGoal}</td>
                <td className="px-4 py-3">
                  {task.resourceUrl ? (
                    <a className="text-violet underline" href={task.resourceUrl} target="_blank" rel="noopener">
                      {task.resourceUrl.slice(0, 36)}{task.resourceUrl.length > 36 ? "..." : ""}
                    </a>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      className="btn btn-ghost text-sm"
                      onClick={() => {
                        setEditingId(task.id);
                        setWeek(task.week);
                        setPhase(task.phase);
                        setTitle(task.title);
                        setWeekGoal(task.weekGoal);
                        setResourceUrl(task.resourceUrl ?? "");
                      }}
                    >
                      <Pencil size={14} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      className="btn btn-ghost text-sm"
                      onClick={() => {
                        const index = tasks.findIndex((t) => t.id === task.id);
                        const above = tasks[index - 1];
                        if (above) {
                          reorderMutation.mutate([
                            { id: task.id, sequence: above.sequence },
                            { id: above.id, sequence: task.sequence },
                          ]);
                        }
                      }}
                    >
                      Move up
                    </button>
                    <button
                      className="btn btn-ghost text-sm text-danger"
                      onClick={() => {
                        if (confirm(`Delete task ${task.title}?`)) {
                          deleteMutation.mutate(task.id);
                        }
                      }}
                    >
                      <Trash size={14} aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingId && (
        <div className="mt-4">
          <h3 className="text-semibold mb-3">Edit Task</h3>
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              await updateMutation.mutateAsync();
            }}
          >
            <input type="hidden" defaultValue={editingId} disabled />
            <div>
              <label className="label">Week</label>
              <input
                className="input"
                type="number"
                defaultValue={week}
                onChange={(e) => setWeek(Number(e.target.value))}
                min="0"
                max="52"
              />
            </div>
            <div>
              <label className="label">Phase</label>
              <input
                className="input"
                defaultValue={phase}
                onChange={(e) => setPhase(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Title</label>
              <input
                className="input"
                defaultValue={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Week Goal</label>
              <input
                className="input"
                defaultValue={weekGoal}
                onChange={(e) => setWeekGoal(e.target.value)}
              />
            </div>
            <div>
              <label className="label">Resource URL</label>
              <input
                className="input"
                defaultValue={resourceUrl}
                onChange={(e) => setResourceUrl(e.target.value)}
                placeholder="https://example.com"
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Save Changes
            </button>
            <button
              className="btn btn-link text-danger"
              onClick={() => {
                setEditingId(null);
              }}
            >
              Cancel
            </button>
          </form>
        </div>
      )}

      {isPending && <p>Loading tasks…</p>}
      </main>
    </div>
  );
}
