import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Nav } from "../components/Nav";
import { Envelope, ShieldCheck, UserMinus, UserPlus } from "@phosphor-icons/react";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string | null;
  banned: boolean | null;
  createdAt: string;
  taskCount: number;
  profile: { timezone: string; reminderHour: number; emailReminders: boolean } | null;
};

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("");
  const { data, isPending, isError } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async (): Promise<{ users: AdminUser[] }> => {
      const res = await fetch("/api/admin/users", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load users");
      return res.json();
    },
    retry: false,
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: { role?: string; banned?: boolean } }) => {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed to update user");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
  });

  const testEmailMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/admin/test-reminder", {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to send test reminder");
      return res.json();
    },
    onSuccess: (result) => setMessage(result.preview ? "Preview printed to server console" : "Test reminder sent"),
  });

  return (
    <div className="min-h-screen bg-paper">
      <Nav />
      <main className="animate-fade-up mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-violet">Admin</p>
            <h1 className="mt-2 text-3xl font-bold text-ink">Users</h1>
            <p className="mt-1 text-muted">Manage accounts, roles, and access.</p>
          </div>
          <button
            className="btn btn-secondary self-start"
            onClick={() => testEmailMutation.mutate()}
            disabled={testEmailMutation.isPending}
          >
            <Envelope size={16} aria-hidden="true" />
            Send test reminder
          </button>
        </div>

        {message ? <p className="mb-4 text-sm font-semibold text-done">{message}</p> : null}
        {isPending ? (
          <div className="card p-8 text-muted">Loading users...</div>
        ) : isError ? (
          <div className="card p-8">
            <p className="font-semibold text-danger">Admin access required.</p>
            <p className="mt-1 text-sm text-muted">Sign in with an admin account to view users.</p>
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-paper text-left">
                <tr className="border-b border-line">
                  <th className="px-4 py-3 font-semibold text-muted">Name</th>
                  <th className="px-4 py-3 font-semibold text-muted">Email</th>
                  <th className="px-4 py-3 font-semibold text-muted">Role</th>
                  <th className="px-4 py-3 font-semibold text-muted">Status</th>
                  <th className="px-4 py-3 font-semibold text-muted">Tasks</th>
                  <th className="px-4 py-3 font-semibold text-muted">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.users.map((u) => (
                  <tr key={u.id} className="border-b border-line align-middle hover:bg-paper/60">
                    <td className="px-4 py-4">
                      <p className="font-semibold text-ink">{u.name || "—"}</p>
                    </td>
                    <td className="px-4 py-4 text-muted">{u.email}</td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border ${
                        u.role === "admin"
                          ? "bg-violet/10 text-violet border-violet/20"
                          : "bg-paper text-muted border-line"
                      }`}>
                        {u.role === "admin" ? <ShieldCheck size={13} weight="fill" aria-hidden="true" /> : null}
                        {u.role ?? "user"}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold border ${
                        u.banned
                          ? "bg-danger/10 text-danger border-danger/20"
                          : "bg-done/10 text-done border-done/20"
                      }`}>
                        {u.banned ? "Banned" : "Active"}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-semibold text-ink">{u.taskCount}</td>
                    <td className="px-4 py-4">
                      <div className="flex flex-wrap gap-2">
                        <button
                          className="btn btn-ghost text-sm"
                          onClick={() => updateMutation.mutate({
                            id: u.id,
                            body: { role: u.role === "admin" ? "user" : "admin" },
                          })}
                        >
                          {u.role === "admin" ? "Remove admin" : "Make admin"}
                        </button>
                        <button
                          className="btn btn-ghost text-sm text-danger"
                          onClick={() => updateMutation.mutate({ id: u.id, body: { banned: !u.banned } })}
                        >
                          {u.banned ? <UserPlus size={14} aria-hidden="true" /> : <UserMinus size={14} aria-hidden="true" />}
                          {u.banned ? "Unban" : "Ban"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
