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

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="text-3xl font-bold text-ink mb-4">
        Admin Roadmap
      </h1>
      <p className="text-muted mb-4">Manage the 315-task DevOps roadmap</p>

      <div className="mb-4">
        <h2 className="text-lg font-semibold text-ink mb-3">Add New Task</h2>
        <form className="space-y-3" onSubmit={async (e) => {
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

      <div className="mb-4">
        <h2 className="text-lg font-semibold text-ink mb-3">Search Tasks</h2>
        <div className="input-group">
          <input
            className="input"
            placeholder="Search tasks..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="btn btn-secondary" onClick={() => queryClient.invalidateQueries({ queryKey: ["admin-tasks"] })}>
            Refresh
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="card w-full">
          <thead>
            <tr>
              <th className="text-left">Week</th>
              <th className="text-left">Phase</th>
              <th className="text-left">Title</th>
              <th className="text-left">Week Goal</th>
              <th className="text-left">Resource</th>
              <th className="text-left">Actions</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id} className="border-b">
                <td>{task.week}</td>
                <td>{task.phase}</td>
                <td>{task.title}</td>
                <td>{task.weekGoal}</td>
                <td>
                  <a href={task.resourceUrl ?? undefined} target="_blank" rel="noopener">
                    {task.resourceUrl?.slice(0, 40)}
                    {task.resourceUrl && task.resourceUrl.length > 40 ? "..." : ""}
                  </a>
                </td>
                <td>
                  <button
                    className="btn btn-link text-danger"
                    onClick={() => {
                      if (confirm(`Delete task ${task.title}?`)) {
                        deleteMutation.mutate(task.id);
                      }
                    }}
                  >
                    <Trash size={14} aria-hidden="true" />
                    Delete
                  </button>
                  <button
                    className="btn btn-link text-primary"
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
                    className="btn btn-link"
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
