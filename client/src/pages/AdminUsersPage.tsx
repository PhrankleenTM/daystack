import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Nav } from "../components/Nav";
import { Envelope, UserMinus, UserPlus } from "@phosphor-icons/react";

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
      <main className="animate-fade-up mx-auto max-w-5xl px-4 py-6">
        <h1 className="text-3xl font-bold text-ink mb-4">Users</h1>
        <button
          className="btn btn-secondary mb-4"
          onClick={() => testEmailMutation.mutate()}
          disabled={testEmailMutation.isPending}
        >
          <Envelope size={16} aria-hidden="true" />
          Send test reminder
        </button>
        {message ? <p className="text-primary mb-4">{message}</p> : null}
        {isPending ? (
          <p>Loading users…</p>
        ) : isError ? (
          <p className="text-danger">Admin access required.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="card w-full">
              <thead>
                <tr>
                  <th className="text-left">Name</th>
                  <th className="text-left">Email</th>
                  <th className="text-left">Role</th>
                  <th className="text-left">Status</th>
                  <th className="text-left">Tasks</th>
                  <th className="text-left">Actions</th>
                </tr>
              </thead>
              <tbody>
                {data?.users.map((u) => (
                  <tr key={u.id} className="border-b">
                    <td>{u.name}</td>
                    <td>{u.email}</td>
                    <td>{u.role}</td>
                    <td>{u.banned ? "Banned" : "Active"}</td>
                    <td>{u.taskCount}</td>
                    <td className="flex gap-2">
                      <button
                        className="btn btn-link"
                        onClick={() => updateMutation.mutate({
                          id: u.id,
                          body: { role: u.role === "admin" ? "user" : "admin" },
                        })}
                      >
                        {u.role === "admin" ? "Remove admin" : "Make admin"}
                      </button>
                      <button
                        className="btn btn-link text-danger"
                        onClick={() => updateMutation.mutate({ id: u.id, body: { banned: !u.banned } })}
                      >
                        {u.banned ? "Unban" : "Ban"}
                        {u.banned ? <UserPlus size={14} aria-hidden="true" /> : <UserMinus size={14} aria-hidden="true" />}
                      </button>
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
